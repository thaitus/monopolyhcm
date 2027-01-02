import {
  ACHIEVEMENTS,
  BOARD_TILES,
  CAMPAIGN_CHAPTER_IDS,
  TACTIC_CARD_IDS,
  TOKEN_BASES,
  TOKEN_BASE_IDS,
  TUTORIAL_TIPS,
  type AchievementConfig,
  type AchievementId,
  type CampaignChapterId,
  type TacticCardId,
  type TokenBaseId,
  type TutorialTipId,
} from '../data';
import { ownsFullGroup } from './board';
import { getDisplayNetWorth } from './campaign';
import type { SavedSeatConfig } from './save';
import type { GameAction, GameLogEntry, GameState } from './types';

export const PLAYER_PROGRESS_VERSION = 1;

export interface MatchTrackingState {
  matchId: string;
  humanPlayerId: number;
  eligible: boolean;
  isImportedSave: boolean;
  auctionWins: number;
  jailedCount: number;
  minCash: number;
  usedMortgageOrDefer: boolean;
  maxHotelsOwned: number;
  maxStationsOwned: number;
  builtFirstHouseOnFullGroup: boolean;
  tradedWithAi: boolean;
  boughtProperty: boolean;
  tripleDoublesJailed: boolean;
  skillsUsedCount: number;
  tacticTypesUsed: TacticCardId[];
  finished: boolean;
  won: boolean;
  bankrupt: boolean;
  finalNetWorth: number;
  beatThreeHard: boolean;
}

export interface MatchContribution {
  auctionWins: number;
  skillsUsed: number;
  tacticTypesUsed: TacticCardId[];
}

export interface PlayerBasicStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  bankruptcies: number;
  totalAuctionWins: number;
  totalActiveSkillsUsed: number;
  tacticTypesUsed: TacticCardId[];
  bestNetWorth: number;
  bestAuctionWinsInMatch: number;
  bestHotelsInMatch: number;
  bestStationsInMatch: number;
}

export interface PlayerProgressState {
  version: number;
  unlockedAchievements: Partial<Record<AchievementId, string>>;
  stats: PlayerBasicStats;
  countedMatchIds: string[];
  matchContributions: Record<string, MatchContribution>;
  selectedTokenBase: TokenBaseId;
  unlockedTokenBases: TokenBaseId[];
  tutorialDisabled: boolean;
  dismissedTutorialTips: TutorialTipId[];
}

const VALID_ACHIEVEMENT_IDS: ReadonlySet<AchievementId> = new Set(ACHIEVEMENTS.map((a) => a.id));
const VALID_TOKEN_BASE_IDS: ReadonlySet<TokenBaseId> = new Set(TOKEN_BASE_IDS);
const VALID_TACTIC_IDS: ReadonlySet<TacticCardId> = new Set(TACTIC_CARD_IDS);
const VALID_TUTORIAL_IDS: ReadonlySet<TutorialTipId> = new Set(TUTORIAL_TIPS.map((t) => t.id));
const STATION_TILE_INDICES: readonly number[] = BOARD_TILES.filter((t) => t.kind === 'station').map(
  (t) => t.index,
);

/**
 * Chỉ tính thành tích/thống kê cho ván có đúng 1 người chơi thật và ít nhất 1 AI,
 * không phải file nhập từ ngoài.
 */
export function isMatchEligibleForProgress(
  seats: readonly Pick<SavedSeatConfig, 'isAi'>[],
  isImportedSave: boolean,
): boolean {
  if (isImportedSave) return false;
  let humanCount = 0;
  let aiCount = 0;
  for (const seat of seats) {
    if (seat.isAi) aiCount += 1;
    else humanCount += 1;
  }
  return humanCount === 1 && aiCount >= 1;
}

export function getSingleHumanPlayerId(seats: readonly Pick<SavedSeatConfig, 'isAi'>[]): number {
  const idx = seats.findIndex((s) => !s.isAi);
  return idx >= 0 ? idx : 0;
}

export function createMatchId(seed: number, timestampMs = Date.now(), nonce = 0): string {
  return `m_${seed >>> 0}_${Math.floor(timestampMs).toString(36)}_${Math.floor(nonce).toString(36)}`;
}

export function createDefaultPlayerProgress(): PlayerProgressState {
  return {
    version: PLAYER_PROGRESS_VERSION,
    unlockedAchievements: {},
    stats: {
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      bankruptcies: 0,
      totalAuctionWins: 0,
      totalActiveSkillsUsed: 0,
      tacticTypesUsed: [],
      bestNetWorth: 0,
      bestAuctionWinsInMatch: 0,
      bestHotelsInMatch: 0,
      bestStationsInMatch: 0,
    },
    countedMatchIds: [],
    matchContributions: {},
    selectedTokenBase: 'none',
    unlockedTokenBases: ['none'],
    tutorialDisabled: false,
    dismissedTutorialTips: [],
  };
}

export function createMatchTrackingState(params: {
  matchId: string;
  seats: readonly Pick<SavedSeatConfig, 'isAi'>[];
  isImportedSave?: boolean;
  initialCash?: number;
}): MatchTrackingState {
  const isImportedSave = Boolean(params.isImportedSave);
  const humanPlayerId = getSingleHumanPlayerId(params.seats);
  const eligible = isMatchEligibleForProgress(params.seats, isImportedSave);
  return {
    matchId: params.matchId,
    humanPlayerId,
    eligible,
    isImportedSave,
    auctionWins: 0,
    jailedCount: 0,
    minCash: params.initialCash ?? 1500,
    usedMortgageOrDefer: false,
    maxHotelsOwned: 0,
    maxStationsOwned: 0,
    builtFirstHouseOnFullGroup: false,
    tradedWithAi: false,
    boughtProperty: false,
    tripleDoublesJailed: false,
    skillsUsedCount: 0,
    tacticTypesUsed: [],
    finished: false,
    won: false,
    bankrupt: false,
    finalNetWorth: 0,
    beatThreeHard: false,
  };
}

export function cloneMatchTrackingState(tracking: MatchTrackingState): MatchTrackingState {
  return {
    ...tracking,
    tacticTypesUsed: [...tracking.tacticTypesUsed],
  };
}

export function clonePlayerProgress(progress: PlayerProgressState): PlayerProgressState {
  const contributions: Record<string, MatchContribution> = {};
  for (const [k, v] of Object.entries(progress.matchContributions)) {
    contributions[k] = {
      auctionWins: v.auctionWins,
      skillsUsed: v.skillsUsed,
      tacticTypesUsed: [...v.tacticTypesUsed],
    };
  }
  return {
    version: progress.version,
    unlockedAchievements: { ...progress.unlockedAchievements },
    stats: {
      ...progress.stats,
      tacticTypesUsed: [...progress.stats.tacticTypesUsed],
    },
    countedMatchIds: [...progress.countedMatchIds],
    matchContributions: contributions,
    selectedTokenBase: progress.selectedTokenBase,
    unlockedTokenBases: [...progress.unlockedTokenBases],
    tutorialDisabled: progress.tutorialDisabled,
    dismissedTutorialTips: [...progress.dismissedTutorialTips],
  };
}

function recomputeCumulativeContributions(progress: PlayerProgressState): void {
  let totalAuctionWins = 0;
  let totalActiveSkillsUsed = 0;
  const tacticSet = new Set<TacticCardId>();

  for (const contrib of Object.values(progress.matchContributions)) {
    totalAuctionWins += contrib.auctionWins;
    totalActiveSkillsUsed += contrib.skillsUsed;
    for (const t of contrib.tacticTypesUsed) {
      if (VALID_TACTIC_IDS.has(t)) tacticSet.add(t);
    }
  }

  progress.stats.totalAuctionWins = totalAuctionWins;
  progress.stats.totalActiveSkillsUsed = totalActiveSkillsUsed;
  progress.stats.tacticTypesUsed = TACTIC_CARD_IDS.filter((id) => tacticSet.has(id));
}

function countOwnedHotels(state: GameState, playerId: number): number {
  let count = 0;
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId === playerId && prop.hasHotel) count += 1;
  }
  return count;
}

function countOwnedStations(state: GameState, playerId: number): number {
  let count = 0;
  for (const tileIndex of STATION_TILE_INDICES) {
    if (state.properties[tileIndex]?.ownerId === playerId) count += 1;
  }
  return count;
}

function addUniqueTactic(list: TacticCardId[], id: TacticCardId): void {
  if (!list.includes(id)) {
    list.push(id);
  }
}

function unlockAchievement(
  progress: PlayerProgressState,
  id: AchievementId,
  nowIso: string,
  newlyUnlocked: AchievementId[],
): void {
  if (!progress.unlockedAchievements[id]) {
    progress.unlockedAchievements[id] = nowIso;
    newlyUnlocked.push(id);
  }
}

export function syncCampaignUnlocksIntoProgress(
  progressInput: PlayerProgressState,
  completedChapterIds: readonly CampaignChapterId[],
  nowIso = new Date().toISOString(),
): { progress: PlayerProgressState; newlyUnlockedAchievementIds: AchievementId[] } {
  const progress = clonePlayerProgress(progressInput);
  const newlyUnlocked: AchievementId[] = [];
  const completedSet = new Set(completedChapterIds);

  const unlockedBases = new Set<TokenBaseId>(['none', ...progress.unlockedTokenBases]);
  for (const base of TOKEN_BASES) {
    if (base.unlockChapterId && completedSet.has(base.unlockChapterId)) {
      unlockedBases.add(base.id);
    }
  }
  progress.unlockedTokenBases = TOKEN_BASE_IDS.filter((id) => unlockedBases.has(id));
  if (!unlockedBases.has(progress.selectedTokenBase)) {
    progress.selectedTokenBase = 'none';
  }

  if (completedSet.has('c1_suburbs')) {
    unlockAchievement(progress, 'campaign_c1', nowIso, newlyUnlocked);
  }
  if (CAMPAIGN_CHAPTER_IDS.every((id) => completedSet.has(id))) {
    unlockAchievement(progress, 'saigon_boss', nowIso, newlyUnlocked);
  }

  return { progress, newlyUnlockedAchievementIds: newlyUnlocked };
}

export interface UpdateProgressFromActionParams {
  prevState: GameState;
  nextState: GameState;
  actorId: number;
  action: GameAction;
  newLogs: readonly GameLogEntry[];
  seats: readonly SavedSeatConfig[];
  tracking: MatchTrackingState;
  progress: PlayerProgressState;
  completedChapterIds: readonly CampaignChapterId[];
  nowIso?: string;
}

export function updateProgressFromAction(params: UpdateProgressFromActionParams): {
  tracking: MatchTrackingState;
  progress: PlayerProgressState;
  newlyUnlockedAchievementIds: AchievementId[];
} {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const tracking = cloneMatchTrackingState(params.tracking);
  const progress = clonePlayerProgress(params.progress);
  const newlyUnlocked: AchievementId[] = [];

  // Re-verify eligibility every time (in case imported or non-1-human match)
  if (!tracking.eligible || !isMatchEligibleForProgress(params.seats, tracking.isImportedSave)) {
    tracking.eligible = false;
    return { tracking, progress, newlyUnlockedAchievementIds: newlyUnlocked };
  }

  const hId = tracking.humanPlayerId;
  const prevHuman = params.prevState.players[hId];
  const nextHuman = params.nextState.players[hId];
  if (!prevHuman || !nextHuman) {
    return { tracking, progress, newlyUnlockedAchievementIds: newlyUnlocked };
  }

  // Min cash check
  if (nextHuman.cash < tracking.minCash) {
    tracking.minCash = nextHuman.cash;
  }

  // Property bought
  if (params.actorId === hId && params.action.type === 'buy_property') {
    tracking.boughtProperty = true;
  }

  // Auction won by human
  if (params.prevState.pendingAuction && !params.nextState.pendingAuction) {
    const auction = params.prevState.pendingAuction;
    const newOwner = params.nextState.properties[auction.tileIndex]?.ownerId;
    const auctionLog = params.newLogs.find(
      (l) => l.type === 'auction' && l.actorId === hId && l.tileIndex === auction.tileIndex,
    );
    if (auctionLog && newOwner === hId) {
      tracking.auctionWins += 1;
    }
  }

  // Trade completed with AI
  if (params.action.type === 'accept_trade' && params.prevState.pendingTrade) {
    const offer = params.prevState.pendingTrade.offer;
    const humanInvolved = offer.fromPlayerId === hId || offer.toPlayerId === hId;
    const otherId = offer.fromPlayerId === hId ? offer.toPlayerId : offer.fromPlayerId;
    if (humanInvolved && params.seats[otherId]?.isAi) {
      tracking.tradedWithAi = true;
    }
  }

  // Mortgage or Defer debt
  if (params.actorId === hId && params.action.type === 'mortgage_property') {
    tracking.usedMortgageOrDefer = true;
  }
  if (params.actorId === hId && params.action.type === 'use_tactic_defer_debt') {
    tracking.usedMortgageOrDefer = true;
    addUniqueTactic(tracking.tacticTypesUsed, 'defer_debt');
  }

  // Other tactic cards
  if (params.actorId === hId && params.action.type === 'use_tactic_half_rent') {
    addUniqueTactic(tracking.tacticTypesUsed, 'half_rent');
  }
  if (params.actorId === hId && params.action.type === 'use_tactic_free_rent') {
    addUniqueTactic(tracking.tacticTypesUsed, 'free_rent');
  }
  if (params.actorId === hId && params.action.type === 'use_tactic_instant_cash') {
    addUniqueTactic(tracking.tacticTypesUsed, 'instant_cash_100');
  }
  if (params.actorId === hId && params.action.type === 'use_tactic_go_to_station') {
    addUniqueTactic(tracking.tacticTypesUsed, 'go_to_station');
  }
  if (params.actorId === hId && params.action.type === 'use_tactic_choose_dice') {
    addUniqueTactic(tracking.tacticTypesUsed, 'choose_dice');
  }
  if (params.actorId === hId && params.action.type === 'use_tactic_free_house') {
    addUniqueTactic(tracking.tacticTypesUsed, 'free_house');
  }
  if (params.actorId === hId && params.action.type === 'use_tactic_free_land') {
    addUniqueTactic(tracking.tacticTypesUsed, 'free_land');
  }
  if (
    params.actorId === hId &&
    params.action.type === 'choose_step_adjust' &&
    params.action.delta !== 0
  ) {
    addUniqueTactic(tracking.tacticTypesUsed, 'step_adjust');
  }

  // Active skill used
  if (params.actorId === hId && params.action.type === 'use_active_skill') {
    tracking.skillsUsedCount += 1;
  }

  // Build house on full group
  if (params.actorId === hId && params.action.type === 'build_house') {
    const tile = BOARD_TILES[params.action.tileIndex];
    if (tile?.kind === 'property' && ownsFullGroup(params.nextState, hId, tile.group)) {
      tracking.builtFirstHouseOnFullGroup = true;
    }
  }

  // Max hotels / stations
  const hotelsNow = countOwnedHotels(params.nextState, hId);
  if (hotelsNow > tracking.maxHotelsOwned) {
    tracking.maxHotelsOwned = hotelsNow;
  }
  const stationsNow = countOwnedStations(params.nextState, hId);
  if (stationsNow > tracking.maxStationsOwned) {
    tracking.maxStationsOwned = stationsNow;
  }

  // Jailed & triple doubles
  if (!prevHuman.inJail && nextHuman.inJail) {
    tracking.jailedCount += 1;
    const tripleLog = params.newLogs.find(
      (l) =>
        l.type === 'jail' &&
        l.actorId === hId &&
        (l.message.includes('3 lần') || l.message.includes('đôi 3')),
    );
    if (tripleLog) {
      tracking.tripleDoublesJailed = true;
    }
  }

  // Bankruptcy
  if (!prevHuman.bankrupt && nextHuman.bankrupt) {
    tracking.bankrupt = true;
  }

  // Update per-match contribution with Math.max so reloading an earlier save never double-counts
  const prevContrib = progress.matchContributions[tracking.matchId];
  const mergedTactics = new Set<TacticCardId>([
    ...(prevContrib?.tacticTypesUsed ?? []),
    ...tracking.tacticTypesUsed,
  ]);
  progress.matchContributions[tracking.matchId] = {
    auctionWins: Math.max(prevContrib?.auctionWins ?? 0, tracking.auctionWins),
    skillsUsed: Math.max(prevContrib?.skillsUsed ?? 0, tracking.skillsUsedCount),
    tacticTypesUsed: TACTIC_CARD_IDS.filter((id) => mergedTactics.has(id)),
  };
  recomputeCumulativeContributions(progress);

  if (tracking.auctionWins > progress.stats.bestAuctionWinsInMatch) {
    progress.stats.bestAuctionWinsInMatch = tracking.auctionWins;
  }
  if (tracking.maxHotelsOwned > progress.stats.bestHotelsInMatch) {
    progress.stats.bestHotelsInMatch = tracking.maxHotelsOwned;
  }
  if (tracking.maxStationsOwned > progress.stats.bestStationsInMatch) {
    progress.stats.bestStationsInMatch = tracking.maxStationsOwned;
  }

  // Match finished check
  if (params.prevState.phase !== 'game_over' && params.nextState.phase === 'game_over') {
    tracking.finished = true;
    tracking.finalNetWorth = getDisplayNetWorth(params.nextState, hId);
    const isCampaign = Boolean(params.nextState.campaign);
    if (isCampaign) {
      tracking.won = params.nextState.campaign?.outcome === 'win';
    } else {
      tracking.won = params.nextState.winnerId === hId;
      const aiSeats = params.seats.filter((s) => s.isAi);
      tracking.beatThreeHard =
        tracking.won && aiSeats.length === 3 && aiSeats.every((s) => s.difficulty === 'hard');
    }

    if (tracking.finalNetWorth > progress.stats.bestNetWorth) {
      progress.stats.bestNetWorth = tracking.finalNetWorth;
    }

    // Only increment gamesPlayed/wins/losses/bankruptcies once per matchId
    if (!progress.countedMatchIds.includes(tracking.matchId)) {
      progress.countedMatchIds.push(tracking.matchId);
      progress.stats.gamesPlayed += 1;
      if (tracking.won) progress.stats.wins += 1;
      else progress.stats.losses += 1;
      if (tracking.bankrupt) progress.stats.bankruptcies += 1;
    }
  }

  // Check all 20 achievements
  if (tracking.builtFirstHouseOnFullGroup) {
    unlockAchievement(progress, 'landlord_warm_hands', nowIso, newlyUnlocked);
  }
  if (tracking.auctionWins >= 3) {
    unlockAchievement(progress, 'auction_king', nowIso, newlyUnlocked);
  }
  if (tracking.tradedWithAi) {
    unlockAchievement(progress, 'smooth_merchant', nowIso, newlyUnlocked);
  }
  if (tracking.finished && tracking.won && tracking.usedMortgageOrDefer) {
    unlockAchievement(progress, 'capital_juggler', nowIso, newlyUnlocked);
  }
  if (tracking.maxHotelsOwned >= 3) {
    unlockAchievement(progress, 'skyscraper_tycoon', nowIso, newlyUnlocked);
  }
  if (progress.stats.gamesPlayed >= 1) {
    unlockAchievement(progress, 'first_game', nowIso, newlyUnlocked);
  }
  if (tracking.boughtProperty) {
    unlockAchievement(progress, 'rookie_buyer', nowIso, newlyUnlocked);
  }
  if (progress.stats.gamesPlayed >= 5) {
    unlockAchievement(progress, 'saigon_resident', nowIso, newlyUnlocked);
  }
  if (progress.stats.totalAuctionWins >= 10) {
    unlockAchievement(progress, 'auction_hunter', nowIso, newlyUnlocked);
  }
  if (progress.stats.totalActiveSkillsUsed >= 15) {
    unlockAchievement(progress, 'skill_master', nowIso, newlyUnlocked);
  }
  if (progress.stats.tacticTypesUsed.length >= 3) {
    unlockAchievement(progress, 'tactic_master', nowIso, newlyUnlocked);
  }
  if (tracking.maxStationsOwned >= 4) {
    unlockAchievement(progress, 'transit_baron', nowIso, newlyUnlocked);
  }
  if (tracking.finished && tracking.finalNetWorth >= 6000) {
    unlockAchievement(progress, 'real_estate_mogul', nowIso, newlyUnlocked);
  }
  if (tracking.finished && tracking.beatThreeHard) {
    unlockAchievement(progress, 'beat_three_hard', nowIso, newlyUnlocked);
  }
  if (tracking.jailedCount >= 3) {
    unlockAchievement(progress, 'traffic_jam_king', nowIso, newlyUnlocked);
  }
  if (tracking.tripleDoublesJailed) {
    unlockAchievement(progress, 'triple_doubles_curse', nowIso, newlyUnlocked);
  }
  if (tracking.bankrupt || progress.stats.bankruptcies >= 1) {
    unlockAchievement(progress, 'bankrupt_first', nowIso, newlyUnlocked);
  }
  if (tracking.finished && tracking.won && tracking.minCash < 50) {
    unlockAchievement(progress, 'comeback_king', nowIso, newlyUnlocked);
  }

  // Also sync campaign achievements & token bases
  const campaignSynced = syncCampaignUnlocksIntoProgress(progress, params.completedChapterIds, nowIso);
  for (const id of campaignSynced.newlyUnlockedAchievementIds) {
    if (!newlyUnlocked.includes(id)) {
      newlyUnlocked.push(id);
    }
  }

  return {
    tracking,
    progress: campaignSynced.progress,
    newlyUnlockedAchievementIds: newlyUnlocked,
  };
}

export function getAchievementProgress(
  config: AchievementConfig,
  progress: PlayerProgressState,
  completedChapterIds: readonly CampaignChapterId[],
  currentTracking?: MatchTrackingState | null,
): { current: number; max: number } | null {
  if (!config.progressMax) return null;
  const max = config.progressMax;
  let raw = 0;
  switch (config.id) {
    case 'auction_king':
      raw = Math.max(progress.stats.bestAuctionWinsInMatch, currentTracking?.auctionWins ?? 0);
      break;
    case 'skyscraper_tycoon':
      raw = Math.max(progress.stats.bestHotelsInMatch, currentTracking?.maxHotelsOwned ?? 0);
      break;
    case 'saigon_boss':
      raw = completedChapterIds.filter((id) => CAMPAIGN_CHAPTER_IDS.includes(id)).length;
      break;
    case 'saigon_resident':
      raw = progress.stats.gamesPlayed;
      break;
    case 'auction_hunter':
      raw = progress.stats.totalAuctionWins;
      break;
    case 'skill_master':
      raw = progress.stats.totalActiveSkillsUsed;
      break;
    case 'tactic_master':
      raw = progress.stats.tacticTypesUsed.length;
      break;
    case 'transit_baron':
      raw = Math.max(progress.stats.bestStationsInMatch, currentTracking?.maxStationsOwned ?? 0);
      break;
    default:
      raw = 0;
  }
  return { current: Math.min(max, Math.max(0, raw)), max };
}

export function parsePlayerProgress(raw: string | null | undefined): PlayerProgressState {
  if (!raw || raw.trim() === '') return createDefaultPlayerProgress();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return createDefaultPlayerProgress();
    }
    const obj = parsed as Record<string, unknown>;
    if (obj.version !== PLAYER_PROGRESS_VERSION) {
      return createDefaultPlayerProgress();
    }

    const base = createDefaultPlayerProgress();

    if (obj.unlockedAchievements && typeof obj.unlockedAchievements === 'object') {
      for (const [k, v] of Object.entries(obj.unlockedAchievements as Record<string, unknown>)) {
        if (VALID_ACHIEVEMENT_IDS.has(k as AchievementId) && typeof v === 'string') {
          base.unlockedAchievements[k as AchievementId] = v;
        }
      }
    }

    if (Array.isArray(obj.countedMatchIds)) {
      base.countedMatchIds = obj.countedMatchIds.filter((x): x is string => typeof x === 'string');
    }

    if (obj.matchContributions && typeof obj.matchContributions === 'object') {
      for (const [matchId, rawContrib] of Object.entries(
        obj.matchContributions as Record<string, unknown>,
      )) {
        if (typeof rawContrib !== 'object' || rawContrib === null) continue;
        const c = rawContrib as Record<string, unknown>;
        const auctionWins =
          typeof c.auctionWins === 'number' && Number.isFinite(c.auctionWins) && c.auctionWins >= 0
            ? Math.floor(c.auctionWins)
            : 0;
        const skillsUsed =
          typeof c.skillsUsed === 'number' && Number.isFinite(c.skillsUsed) && c.skillsUsed >= 0
            ? Math.floor(c.skillsUsed)
            : 0;
        const tacticTypesUsed = Array.isArray(c.tacticTypesUsed)
          ? c.tacticTypesUsed.filter(
              (t): t is TacticCardId => typeof t === 'string' && VALID_TACTIC_IDS.has(t as TacticCardId),
            )
          : [];
        base.matchContributions[matchId] = {
          auctionWins,
          skillsUsed,
          tacticTypesUsed: Array.from(new Set(tacticTypesUsed)),
        };
      }
    }

    if (obj.stats && typeof obj.stats === 'object') {
      const s = obj.stats as Record<string, unknown>;
      const nonNeg = (v: unknown) =>
        typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
      base.stats.gamesPlayed = nonNeg(s.gamesPlayed);
      base.stats.wins = nonNeg(s.wins);
      base.stats.losses = nonNeg(s.losses);
      base.stats.bankruptcies = nonNeg(s.bankruptcies);
      base.stats.bestNetWorth = nonNeg(s.bestNetWorth);
      base.stats.bestAuctionWinsInMatch = nonNeg(s.bestAuctionWinsInMatch);
      base.stats.bestHotelsInMatch = nonNeg(s.bestHotelsInMatch);
      base.stats.bestStationsInMatch = nonNeg(s.bestStationsInMatch);
    }
    recomputeCumulativeContributions(base);

    const unlockedBaseSet = new Set<TokenBaseId>(['none']);
    if (Array.isArray(obj.unlockedTokenBases)) {
      for (const b of obj.unlockedTokenBases) {
        if (typeof b === 'string' && VALID_TOKEN_BASE_IDS.has(b as TokenBaseId)) {
          unlockedBaseSet.add(b as TokenBaseId);
        }
      }
    }
    base.unlockedTokenBases = TOKEN_BASE_IDS.filter((id) => unlockedBaseSet.has(id));

    if (
      typeof obj.selectedTokenBase === 'string' &&
      VALID_TOKEN_BASE_IDS.has(obj.selectedTokenBase as TokenBaseId) &&
      unlockedBaseSet.has(obj.selectedTokenBase as TokenBaseId)
    ) {
      base.selectedTokenBase = obj.selectedTokenBase as TokenBaseId;
    }

    base.tutorialDisabled = Boolean(obj.tutorialDisabled);
    if (Array.isArray(obj.dismissedTutorialTips)) {
      base.dismissedTutorialTips = Array.from(
        new Set(
          obj.dismissedTutorialTips.filter(
            (t): t is TutorialTipId =>
              typeof t === 'string' && VALID_TUTORIAL_IDS.has(t as TutorialTipId),
          ),
        ),
      );
    }

    return base;
  } catch {
    return createDefaultPlayerProgress();
  }
}

export function getNextTutorialTipToShow(
  state: GameState,
  humanPlayerId: number,
  progress: PlayerProgressState,
): TutorialTipId | null {
  if (progress.tutorialDisabled || state.phase === 'game_over') return null;
  const dismissed = new Set(progress.dismissedTutorialTips);
  const human = state.players[humanPlayerId];
  if (!human || human.bankrupt) return null;

  // 1. Đổ xúc xắc
  if (
    !dismissed.has('roll_dice') &&
    state.activePlayerIndex === humanPlayerId &&
    state.phase === 'pre_roll' &&
    !state.hasRolled
  ) {
    return 'roll_dice';
  }

  // 2. Mua đất & Đấu giá
  if (
    !dismissed.has('buy_and_auction') &&
    state.activePlayerIndex === humanPlayerId &&
    state.phase === 'buy_decision'
  ) {
    return 'buy_and_auction';
  }

  // 3. Nhóm màu & Xây nhà
  if (!dismissed.has('group_and_build')) {
    const hasAnyFullGroup = BOARD_TILES.some(
      (t) => t.kind === 'property' && ownsFullGroup(state, humanPlayerId, t.group),
    );
    if (hasAnyFullGroup) return 'group_and_build';
  }

  // 4. Thế chấp & Đổi đất
  if (
    !dismissed.has('mortgage_and_trade') &&
    ((state.phase === 'debt' && state.pendingDebts[0]?.debtorId === humanPlayerId) ||
      human.cash < 200)
  ) {
    return 'mortgage_and_trade';
  }

  // 5. Tính năng Sài Gòn
  if (!dismissed.has('saigon_features')) {
    const hasEvent = Boolean(state.activeCityEvent || state.upcomingCityEvent);
    const hasTactic = state.tacticsEnabled && human.tacticCards.length > 0;
    const skillReady =
      state.skillsEnabled && human.skillId !== null && state.round >= human.skillCooldownReadyRound;
    if (hasEvent || hasTactic || skillReady) {
      return 'saigon_features';
    }
  }

  return null;
}
