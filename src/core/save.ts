import {
  AI_DIFFICULTIES,
  AI_PERSONALITY_IDS,
  BOARD_TILES,
  CAMPAIGN_CHAPTER_IDS,
  CITY_EVENT_IDS,
  DEFAULT_CHARACTERS,
  GAME_RULES,
  PROPERTY_GROUPS,
  SKILL_CHARACTER_IDS,
  TACTIC_CARD_IDS,
  TACTIC_RULES,
  type AiDifficulty,
  type AiPersonalityId,
  type CampaignChapterId,
  type CharacterConfig,
  type CharacterSkillId,
  type CityEventId,
  type DeckType,
  type PropertyGroupId,
  type TacticCardId,
} from '../data';
import { cloneMatchTrackingState, type MatchTrackingState } from './achievements';
import { isPurchasableTile } from './board';
import { getDisplayNetWorth } from './campaign';
import { cloneState } from './helpers';
import type { RngState } from './rng';
import type { CampaignOutcome, GameState, TurnPhase } from './types';

export const SAVE_FORMAT_VERSION = 1;
export const SAVE_MAGIC = 'trum-pho-sai-gon-save' as const;

export type CharacterId = CharacterSkillId;

export interface SavedSeatConfig {
  characterId: CharacterId;
  isAi: boolean;
  personality: AiPersonalityId;
  difficulty: AiDifficulty;
}

export interface SeatSetupDraft {
  characterId: CharacterId;
  name: string;
  isAi: boolean;
  difficulty: AiDifficulty;
}

export interface SerializedAiTurnMemory {
  turnKey: string;
  actionsTaken: number;
  tradeProposals: number;
  mortgagedTiles: number[];
  unmortgagedTiles: number[];
  proposedTradeKeys: string[];
}

export interface SaveSlotSummary {
  round: number;
  turn: number;
  humanName: string;
  humanCharacterId: CharacterId;
  humanCash: number;
  humanNetWorth: number;
  aliveCount: number;
  totalPlayers: number;
  phase: TurnPhase;
  campaignChapterId?: CampaignChapterId | null;
}

export interface GameSaveEnvelope {
  magic: typeof SAVE_MAGIC;
  version: number;
  savedAt: string;
  label?: string;
  seed: number;
  seats: SavedSeatConfig[];
  aiRng: RngState;
  aiMemories?: (SerializedAiTurnMemory | null)[];
  speedMultiplier: 1 | 2 | 4;
  skipAnimations: boolean;
  summary: SaveSlotSummary;
  state: GameState;
  matchTracking?: MatchTrackingState;
}

export type SaveParseErrorCode = 'invalid_json' | 'invalid_schema' | 'unsupported_version';

export type ParseSaveResult =
  | { ok: true; save: GameSaveEnvelope }
  | { ok: false; code: SaveParseErrorCode; error: string };

const VALID_PHASES: ReadonlySet<TurnPhase> = new Set<TurnPhase>([
  'pre_roll',
  'step_adjust',
  'rent_decision',
  'tactic_choice',
  'buy_decision',
  'auction',
  'debt',
  'post_roll',
  'trade_response',
  'game_over',
]);

const VALID_CHARACTER_IDS: ReadonlySet<CharacterId> = new Set<CharacterId>(SKILL_CHARACTER_IDS);
const VALID_PERSONALITY_IDS: ReadonlySet<AiPersonalityId> = new Set<AiPersonalityId>(AI_PERSONALITY_IDS);
const VALID_DIFFICULTIES: ReadonlySet<AiDifficulty> = new Set<AiDifficulty>(
  Object.keys(AI_DIFFICULTIES) as AiDifficulty[],
);
const VALID_TACTIC_IDS: ReadonlySet<TacticCardId> = new Set<TacticCardId>(TACTIC_CARD_IDS);
const VALID_EVENT_IDS: ReadonlySet<CityEventId> = new Set<CityEventId>(CITY_EVENT_IDS);
const VALID_GROUP_IDS: ReadonlySet<PropertyGroupId> = new Set<PropertyGroupId>(
  Object.keys(PROPERTY_GROUPS) as PropertyGroupId[],
);
const VALID_CAMPAIGN_CHAPTER_IDS: ReadonlySet<CampaignChapterId> = new Set<CampaignChapterId>(
  CAMPAIGN_CHAPTER_IDS,
);
const VALID_CAMPAIGN_OUTCOMES: ReadonlySet<CampaignOutcome> = new Set<CampaignOutcome>([
  'ongoing',
  'win',
  'lose_bankrupt',
  'lose_timeout',
]);

export function getCharacterConfigById(characterId: CharacterId | string): CharacterConfig {
  return DEFAULT_CHARACTERS.find((c) => c.id === characterId) ?? DEFAULT_CHARACTERS[0];
}

export function characterIdToAiPersonality(characterId: CharacterId): AiPersonalityId {
  if (characterId === 'co_sau') return 'co_sau';
  if (characterId === 'chu_tu') return 'chu_tu';
  if (characterId === 'anh_bay') return 'anh_bay';
  return 'chu_tu';
}

export function createDefaultSeatDrafts(): SeatSetupDraft[] {
  return DEFAULT_CHARACTERS.map((ch, idx) => ({
    characterId: ch.id as CharacterId,
    name: ch.defaultName,
    isAi: idx > 0,
    difficulty: 'normal',
  }));
}

/**
 * Đổi nhân vật cho một ghế mà luôn giữ đủ 4 nhân vật không trùng nhau.
 * Nếu người chơi chưa sửa tay tên ghế (đang để tên mặc định của nhân vật cũ),
 * tự động cập nhật sang tên mặc định của nhân vật mới.
 */
export function swapSeatCharacter(
  drafts: readonly SeatSetupDraft[],
  seatIndex: number,
  nextCharacterId: CharacterId,
): SeatSetupDraft[] {
  if (seatIndex < 0 || seatIndex >= drafts.length) {
    return drafts.map((d) => ({ ...d }));
  }
  if (!VALID_CHARACTER_IDS.has(nextCharacterId)) {
    return drafts.map((d) => ({ ...d }));
  }

  const currentSeat = drafts[seatIndex];
  if (currentSeat.characterId === nextCharacterId) {
    return drafts.map((d) => ({ ...d }));
  }

  const result = drafts.map((d) => ({ ...d }));
  const oldCharacterId = currentSeat.characterId;
  const oldDefaultName = getCharacterConfigById(oldCharacterId).defaultName;
  const nextDefaultName = getCharacterConfigById(nextCharacterId).defaultName;

  const swapIdx = result.findIndex((d, idx) => idx !== seatIndex && d.characterId === nextCharacterId);

  result[seatIndex].characterId = nextCharacterId;
  if (!result[seatIndex].name.trim() || result[seatIndex].name.trim() === oldDefaultName) {
    result[seatIndex].name = nextDefaultName;
  }

  if (swapIdx >= 0) {
    const swapOldDefault = getCharacterConfigById(result[swapIdx].characterId).defaultName;
    result[swapIdx].characterId = oldCharacterId;
    if (!result[swapIdx].name.trim() || result[swapIdx].name.trim() === swapOldDefault) {
      result[swapIdx].name = oldDefaultName;
    }
  }

  return result;
}

export function buildSaveSummary(
  state: GameState,
  seats: readonly SavedSeatConfig[],
): SaveSlotSummary {
  const humanIdx = Math.max(
    0,
    seats.findIndex((s) => !s.isAi),
  );
  const humanPlayer = state.players[humanIdx] ?? state.players[0];
  const humanSeat = seats[humanIdx] ?? seats[0];
  const aliveCount = state.players.filter((p) => !p.bankrupt).length;

  return {
    round: state.round,
    turn: state.turn,
    humanName: humanPlayer?.name ?? 'Người chơi',
    humanCharacterId: humanSeat?.characterId ?? 'player_main',
    humanCash: humanPlayer?.cash ?? 0,
    humanNetWorth: humanPlayer ? getDisplayNetWorth(state, humanPlayer.id) : 0,
    aliveCount,
    totalPlayers: state.players.length,
    phase: state.phase,
    campaignChapterId: state.campaign?.chapterId ?? null,
  };
}

export interface CreateGameSaveParams {
  state: GameState;
  seats: readonly SavedSeatConfig[];
  aiRng: RngState;
  aiMemories?: readonly (SerializedAiTurnMemory | null)[];
  seed?: number;
  speedMultiplier?: 1 | 2 | 4;
  skipAnimations?: boolean;
  label?: string;
  savedAt?: string;
  matchTracking?: MatchTrackingState;
}

export function createGameSaveEnvelope(params: CreateGameSaveParams): GameSaveEnvelope {
  const clonedState = cloneState(params.state);
  const clonedSeats: SavedSeatConfig[] = params.seats.map((s) => ({
    characterId: s.characterId,
    isAi: Boolean(s.isAi),
    personality: s.personality,
    difficulty: s.difficulty,
  }));

  return {
    magic: SAVE_MAGIC,
    version: SAVE_FORMAT_VERSION,
    savedAt: params.savedAt ?? new Date().toISOString(),
    label: params.label,
    seed: params.seed ?? clonedState.rng.seed,
    seats: clonedSeats,
    aiRng: {
      seed: params.aiRng.seed >>> 0,
      state: params.aiRng.state >>> 0,
    },
    aiMemories: params.aiMemories
      ? params.aiMemories.map((m) =>
          m
            ? {
                turnKey: m.turnKey,
                actionsTaken: m.actionsTaken,
                tradeProposals: m.tradeProposals,
                mortgagedTiles: [...m.mortgagedTiles],
                unmortgagedTiles: [...m.unmortgagedTiles],
                proposedTradeKeys: [...m.proposedTradeKeys],
              }
            : null,
        )
      : undefined,
    speedMultiplier: params.speedMultiplier ?? 1,
    skipAnimations: Boolean(params.skipAnimations),
    summary: buildSaveSummary(clonedState, clonedSeats),
    state: clonedState,
    matchTracking: params.matchTracking ? cloneMatchTrackingState(params.matchTracking) : undefined,
  };
}

export function serializeGameSave(save: GameSaveEnvelope, pretty = false): string {
  return JSON.stringify(save, null, pretty ? 2 : undefined);
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isIntInRange(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= min && val <= max;
}

function isUint32(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 0xffffffff;
}

function isValidRngState(val: unknown): val is RngState {
  if (!isRecord(val)) return false;
  return isUint32(val.seed) && isUint32(val.state);
}

function isStringArray(val: unknown): val is string[] {
  return Array.isArray(val) && val.every((item) => typeof item === 'string');
}

function validateSavedSeats(rawSeats: unknown, expectedLength: number): SavedSeatConfig[] | null {
  if (!Array.isArray(rawSeats) || rawSeats.length !== expectedLength) return null;
  const result: SavedSeatConfig[] = [];
  for (const item of rawSeats) {
    if (!isRecord(item)) return null;
    if (typeof item.characterId !== 'string' || !VALID_CHARACTER_IDS.has(item.characterId as CharacterId)) {
      return null;
    }
    if (typeof item.isAi !== 'boolean') return null;
    if (
      typeof item.personality !== 'string' ||
      !VALID_PERSONALITY_IDS.has(item.personality as AiPersonalityId)
    ) {
      return null;
    }
    if (
      typeof item.difficulty !== 'string' ||
      !VALID_DIFFICULTIES.has(item.difficulty as AiDifficulty)
    ) {
      return null;
    }
    result.push({
      characterId: item.characterId as CharacterId,
      isAi: item.isAi,
      personality: item.personality as AiPersonalityId,
      difficulty: item.difficulty as AiDifficulty,
    });
  }
  return result;
}

function validateAiMemories(
  rawMemories: unknown,
  playerCount: number,
): (SerializedAiTurnMemory | null)[] | undefined | null {
  if (rawMemories === undefined) return undefined;
  if (!Array.isArray(rawMemories) || rawMemories.length > playerCount) return null;
  const out: (SerializedAiTurnMemory | null)[] = [];
  for (const item of rawMemories) {
    if (item === null || item === undefined) {
      out.push(null);
      continue;
    }
    if (!isRecord(item)) return null;
    if (
      typeof item.turnKey !== 'string' ||
      !isIntInRange(item.actionsTaken, 0, 10000) ||
      !isIntInRange(item.tradeProposals, 0, 10000) ||
      !Array.isArray(item.mortgagedTiles) ||
      !item.mortgagedTiles.every((x) => isIntInRange(x, 0, GAME_RULES.boardSize - 1)) ||
      !Array.isArray(item.unmortgagedTiles) ||
      !item.unmortgagedTiles.every((x) => isIntInRange(x, 0, GAME_RULES.boardSize - 1)) ||
      !isStringArray(item.proposedTradeKeys)
    ) {
      return null;
    }
    out.push({
      turnKey: item.turnKey,
      actionsTaken: item.actionsTaken,
      tradeProposals: item.tradeProposals,
      mortgagedTiles: [...item.mortgagedTiles],
      unmortgagedTiles: [...item.unmortgagedTiles],
      proposedTradeKeys: [...item.proposedTradeKeys],
    });
  }
  return out;
}

function validateGameState(raw: unknown): { ok: true; state: GameState } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: 'Dữ liệu bàn cờ trong file lưu bị thiếu hoặc sai cấu trúc.' };
  }
  if (!isValidRngState(raw.rng)) {
    return { ok: false, error: 'Trạng thái PRNG của bàn cờ bị hỏng.' };
  }
  if (!isIntInRange(raw.round, 1, 100000) || !isIntInRange(raw.turn, 1, 1000000)) {
    return { ok: false, error: 'Số vòng hoặc số lượt trong file lưu không hợp lệ.' };
  }
  if (!Array.isArray(raw.players)) {
    return { ok: false, error: 'Danh sách người chơi trong file lưu bị hỏng.' };
  }
  const n = raw.players.length;
  if (n < GAME_RULES.minPlayers || n > GAME_RULES.maxPlayers) {
    return { ok: false, error: `Số lượng người chơi (${n}) nằm ngoài phạm vi cho phép.` };
  }
  if (!isIntInRange(raw.activePlayerIndex, 0, n - 1)) {
    return { ok: false, error: 'Chỉ số người chơi đang tới lượt không hợp lệ.' };
  }
  if (typeof raw.phase !== 'string' || !VALID_PHASES.has(raw.phase as TurnPhase)) {
    return { ok: false, error: 'Pha lượt chơi trong file lưu không hợp lệ.' };
  }
  if (typeof raw.hasRolled !== 'boolean' || typeof raw.extraRollEarned !== 'boolean') {
    return { ok: false, error: 'Cờ trạng thái đổ xúc xắc trong file lưu bị hỏng.' };
  }
  if (
    raw.lastDice !== null &&
    (!Array.isArray(raw.lastDice) ||
      raw.lastDice.length !== 2 ||
      !isIntInRange(raw.lastDice[0], 1, 6) ||
      !isIntInRange(raw.lastDice[1], 1, 6))
  ) {
    return { ok: false, error: 'Giá trị xúc xắc gần nhất không hợp lệ.' };
  }

  for (let i = 0; i < n; i += 1) {
    const p = raw.players[i];
    if (!isRecord(p)) {
      return { ok: false, error: `Dữ liệu người chơi #${i + 1} bị hỏng.` };
    }
    if (
      p.id !== i ||
      typeof p.name !== 'string' ||
      p.name.trim().length === 0 ||
      typeof p.cash !== 'number' ||
      !Number.isFinite(p.cash) ||
      !isIntInRange(p.position, 0, GAME_RULES.boardSize - 1) ||
      typeof p.inJail !== 'boolean' ||
      !isIntInRange(p.jailTurns, 0, GAME_RULES.maxJailTurns + 2) ||
      !isIntInRange(p.consecutiveDoubles, 0, GAME_RULES.consecutiveDoublesToJail + 2) ||
      !Array.isArray(p.jailFreeCards) ||
      !p.jailFreeCards.every((d): d is DeckType => d === 'chance' || d === 'fate') ||
      typeof p.bankrupt !== 'boolean' ||
      (p.bankruptTo !== null && !isIntInRange(p.bankruptTo, 0, n - 1)) ||
      (p.skillId !== null &&
        (typeof p.skillId !== 'string' || !VALID_CHARACTER_IDS.has(p.skillId as CharacterId))) ||
      !isIntInRange(p.skillCooldownReadyRound, 0, 1000000) ||
      (p.buyDiscountExpiresRound !== null && !isIntInRange(p.buyDiscountExpiresRound, 0, 1000000)) ||
      typeof p.bonusRollQueued !== 'boolean' ||
      !Array.isArray(p.tacticCards) ||
      p.tacticCards.length > TACTIC_RULES.maxCards ||
      !p.tacticCards.every((c) => typeof c === 'string' && VALID_TACTIC_IDS.has(c as TacticCardId))
    ) {
      return { ok: false, error: `Thông tin chi tiết của người chơi #${i + 1} không hợp lệ.` };
    }

    if (p.activeBuyDiscount !== null) {
      if (
        !isRecord(p.activeBuyDiscount) ||
        !isIntInRange(p.activeBuyDiscount.tileIndex, 0, GAME_RULES.boardSize - 1) ||
        typeof p.activeBuyDiscount.discountRate !== 'number' ||
        typeof p.activeBuyDiscount.maxDiscount !== 'number' ||
        typeof p.activeBuyDiscount.label !== 'string'
      ) {
        return { ok: false, error: `Dữ liệu phiếu giảm giá của người chơi #${i + 1} bị hỏng.` };
      }
    }

    if (p.deferredDebt !== null) {
      if (
        !isRecord(p.deferredDebt) ||
        typeof p.deferredDebt.amount !== 'number' ||
        !Number.isFinite(p.deferredDebt.amount) ||
        p.deferredDebt.amount <= 0 ||
        (p.deferredDebt.creditorId !== null && !isIntInRange(p.deferredDebt.creditorId, 0, n - 1)) ||
        typeof p.deferredDebt.reason !== 'string' ||
        !isIntInRange(p.deferredDebt.dueRound, 1, 1000000)
      ) {
        return { ok: false, error: `Dữ liệu nợ hoãn của người chơi #${i + 1} bị hỏng.` };
      }
    }
  }

  if (!isRecord(raw.properties)) {
    return { ok: false, error: 'Bảng quyền sở hữu bất động sản bị thiếu.' };
  }
  for (const tile of BOARD_TILES) {
    if (!isPurchasableTile(tile)) continue;
    const prop = raw.properties[String(tile.index)] ?? raw.properties[tile.index];
    if (
      !isRecord(prop) ||
      (prop.ownerId !== null && !isIntInRange(prop.ownerId, 0, n - 1)) ||
      !isIntInRange(prop.houses, 0, GAME_RULES.maxHousesPerProperty) ||
      typeof prop.hasHotel !== 'boolean' ||
      typeof prop.mortgaged !== 'boolean'
    ) {
      return { ok: false, error: `Dữ liệu ô bất động sản #${tile.index} (${tile.name}) bị hỏng.` };
    }
  }

  if (
    !isRecord(raw.bank) ||
    !isIntInRange(raw.bank.houses, 0, GAME_RULES.bankHouses) ||
    !isIntInRange(raw.bank.hotels, 0, GAME_RULES.bankHotels)
  ) {
    return { ok: false, error: 'Số lượng nhà/cao ốc ngân hàng trong file lưu không hợp lệ.' };
  }

  if (
    !isRecord(raw.decks) ||
    !isStringArray(raw.decks.chance) ||
    !isStringArray(raw.decks.chanceDiscard) ||
    !isStringArray(raw.decks.fate) ||
    !isStringArray(raw.decks.fateDiscard)
  ) {
    return { ok: false, error: 'Chồng bài Cơ hội / Khí vận trong file lưu bị hỏng.' };
  }

  if (
    typeof raw.skillsEnabled !== 'boolean' ||
    typeof raw.eventsEnabled !== 'boolean' ||
    typeof raw.tacticsEnabled !== 'boolean'
  ) {
    return { ok: false, error: 'Cấu hình tính năng ván đấu trong file lưu không hợp lệ.' };
  }

  for (const evField of ['activeCityEvent', 'upcomingCityEvent'] as const) {
    const ev = raw[evField];
    if (ev !== null) {
      if (
        !isRecord(ev) ||
        typeof ev.eventId !== 'string' ||
        !VALID_EVENT_IDS.has(ev.eventId as CityEventId) ||
        (ev.targetGroup !== null &&
          (typeof ev.targetGroup !== 'string' || !VALID_GROUP_IDS.has(ev.targetGroup as PropertyGroupId))) ||
        !isIntInRange(ev.startRound, 1, 1000000) ||
        !isIntInRange(ev.endRound, 1, 1000000)
      ) {
        return { ok: false, error: 'Dữ liệu Sự kiện thành phố trong file lưu bị hỏng.' };
      }
    }
  }

  if (
    raw.lastCityEventId !== null &&
    (typeof raw.lastCityEventId !== 'string' || !VALID_EVENT_IDS.has(raw.lastCityEventId as CityEventId))
  ) {
    return { ok: false, error: 'Mã sự kiện thành phố gần nhất không hợp lệ.' };
  }

  if (!Array.isArray(raw.pendingBankAuctionQueue) || !Array.isArray(raw.pendingDebts) || !Array.isArray(raw.log)) {
    return { ok: false, error: 'Hàng đợi đấu giá / nợ / nhật ký trong file lưu bị hỏng.' };
  }

  if (raw.winnerId !== null && !isIntInRange(raw.winnerId, 0, n - 1)) {
    return { ok: false, error: 'Thông tin người thắng trong file lưu không hợp lệ.' };
  }

  if (raw.campaign !== undefined && raw.campaign !== null) {
    const camp = raw.campaign;
    if (
      !isRecord(camp) ||
      typeof camp.chapterId !== 'string' ||
      !VALID_CAMPAIGN_CHAPTER_IDS.has(camp.chapterId as CampaignChapterId) ||
      !isIntInRange(camp.humanPlayerId, 0, n - 1) ||
      typeof camp.targetNetWorth !== 'number' ||
      !Number.isFinite(camp.targetNetWorth) ||
      camp.targetNetWorth <= 0 ||
      !isIntInRange(camp.maxRounds, 1, 100000) ||
      typeof camp.outcome !== 'string' ||
      !VALID_CAMPAIGN_OUTCOMES.has(camp.outcome as CampaignOutcome) ||
      (camp.endReason !== null && typeof camp.endReason !== 'string')
    ) {
      return { ok: false, error: 'Dữ liệu tiến trình Chiến dịch trong file lưu không hợp lệ.' };
    }
  }

  // Kiểm tra tính nhất quán giữa phase và dữ liệu pending tương ứng
  const phase = raw.phase as TurnPhase;
  if (phase === 'buy_decision' && !isIntInRange(raw.pendingBuyTileIndex, 0, GAME_RULES.boardSize - 1)) {
    return { ok: false, error: 'Pha mua đất thiếu thông tin ô đất đang chờ mua.' };
  }
  if (phase === 'auction' && !isRecord(raw.pendingAuction)) {
    return { ok: false, error: 'Pha đấu giá thiếu dữ liệu phiên đấu giá.' };
  }
  if (phase === 'debt' && raw.pendingDebts.length === 0) {
    return { ok: false, error: 'Pha xử lý nợ không có khoản nợ nào hợp lệ.' };
  }
  if (phase === 'trade_response' && !isRecord(raw.pendingTrade)) {
    return { ok: false, error: 'Pha phản hồi đổi đất thiếu đề nghị giao dịch.' };
  }
  if (phase === 'step_adjust' && !isRecord(raw.pendingStepAdjust)) {
    return { ok: false, error: 'Pha chỉnh bước thiếu thông tin xúc xắc.' };
  }
  if (phase === 'rent_decision' && !isRecord(raw.pendingRentDecision)) {
    return { ok: false, error: 'Pha quyết định tiền thuê thiếu dữ liệu khoản thuê.' };
  }
  if (phase === 'tactic_choice' && !isRecord(raw.pendingTacticOffer)) {
    return { ok: false, error: 'Pha chọn thẻ mưu kế thiếu danh sách 3 thẻ.' };
  }

  return { ok: true, state: cloneState(raw as unknown as GameState) };
}

export function validateGameSaveObject(raw: unknown): ParseSaveResult {
  if (!isRecord(raw)) {
    return {
      ok: false,
      code: 'invalid_schema',
      error: 'Dữ liệu lưu không đúng cấu trúc đối tượng.',
    };
  }

  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version)) {
    return {
      ok: false,
      code: 'invalid_schema',
      error: 'File lưu thiếu số phiên bản hợp lệ.',
    };
  }

  if (raw.version < SAVE_FORMAT_VERSION) {
    return {
      ok: false,
      code: 'unsupported_version',
      error: `File lưu thuộc phiên bản cũ (v${raw.version}), không tương thích với bản hiện tại (v${SAVE_FORMAT_VERSION}).`,
    };
  }

  if (raw.version > SAVE_FORMAT_VERSION) {
    return {
      ok: false,
      code: 'unsupported_version',
      error: `File lưu thuộc phiên bản mới hơn (v${raw.version}), không thể đọc bằng bản hiện tại (v${SAVE_FORMAT_VERSION}).`,
    };
  }

  if (raw.magic !== SAVE_MAGIC) {
    return {
      ok: false,
      code: 'invalid_schema',
      error: 'Không phải file lưu hợp lệ của Trùm Phố Sài Gòn.',
    };
  }

  const stateCheck = validateGameState(raw.state);
  if (!stateCheck.ok) {
    return {
      ok: false,
      code: 'invalid_schema',
      error: stateCheck.error,
    };
  }

  const seats = validateSavedSeats(raw.seats, stateCheck.state.players.length);
  if (!seats) {
    return {
      ok: false,
      code: 'invalid_schema',
      error: 'Cấu hình ghế nhân vật / AI trong file lưu bị hỏng.',
    };
  }

  if (!isValidRngState(raw.aiRng)) {
    return {
      ok: false,
      code: 'invalid_schema',
      error: 'Trạng thái PRNG của AI trong file lưu bị hỏng.',
    };
  }

  const aiMemories = validateAiMemories(raw.aiMemories, stateCheck.state.players.length);
  if (aiMemories === null) {
    return {
      ok: false,
      code: 'invalid_schema',
      error: 'Bộ nhớ lượt AI trong file lưu không hợp lệ.',
    };
  }

  const speed =
    raw.speedMultiplier === 1 || raw.speedMultiplier === 2 || raw.speedMultiplier === 4
      ? raw.speedMultiplier
      : 1;
  const skipAnimations = typeof raw.skipAnimations === 'boolean' ? raw.skipAnimations : false;
  const savedAt = typeof raw.savedAt === 'string' && raw.savedAt.length > 0 ? raw.savedAt : new Date(0).toISOString();
  const seed =
    typeof raw.seed === 'number' && Number.isFinite(raw.seed)
      ? Math.floor(Math.abs(raw.seed))
      : stateCheck.state.rng.seed;
  const label = typeof raw.label === 'string' ? raw.label : undefined;

  const matchTracking =
    isRecord(raw.matchTracking) && typeof raw.matchTracking.matchId === 'string'
      ? {
          matchId: raw.matchTracking.matchId,
          humanPlayerId:
            typeof raw.matchTracking.humanPlayerId === 'number' &&
            Number.isInteger(raw.matchTracking.humanPlayerId)
              ? raw.matchTracking.humanPlayerId
              : 0,
          eligible: Boolean(raw.matchTracking.eligible),
          isImportedSave: Boolean(raw.matchTracking.isImportedSave),
          auctionWins:
            typeof raw.matchTracking.auctionWins === 'number' && raw.matchTracking.auctionWins >= 0
              ? Math.floor(raw.matchTracking.auctionWins)
              : 0,
          jailedCount:
            typeof raw.matchTracking.jailedCount === 'number' && raw.matchTracking.jailedCount >= 0
              ? Math.floor(raw.matchTracking.jailedCount)
              : 0,
          minCash:
            typeof raw.matchTracking.minCash === 'number' && Number.isFinite(raw.matchTracking.minCash)
              ? raw.matchTracking.minCash
              : 1500,
          usedMortgageOrDefer: Boolean(raw.matchTracking.usedMortgageOrDefer),
          maxHotelsOwned:
            typeof raw.matchTracking.maxHotelsOwned === 'number' && raw.matchTracking.maxHotelsOwned >= 0
              ? Math.floor(raw.matchTracking.maxHotelsOwned)
              : 0,
          maxStationsOwned:
            typeof raw.matchTracking.maxStationsOwned === 'number' && raw.matchTracking.maxStationsOwned >= 0
              ? Math.floor(raw.matchTracking.maxStationsOwned)
              : 0,
          builtFirstHouseOnFullGroup: Boolean(raw.matchTracking.builtFirstHouseOnFullGroup),
          tradedWithAi: Boolean(raw.matchTracking.tradedWithAi),
          boughtProperty: Boolean(raw.matchTracking.boughtProperty),
          tripleDoublesJailed: Boolean(raw.matchTracking.tripleDoublesJailed),
          skillsUsedCount:
            typeof raw.matchTracking.skillsUsedCount === 'number' && raw.matchTracking.skillsUsedCount >= 0
              ? Math.floor(raw.matchTracking.skillsUsedCount)
              : 0,
          tacticTypesUsed: Array.isArray(raw.matchTracking.tacticTypesUsed)
            ? raw.matchTracking.tacticTypesUsed.filter(
                (t): t is TacticCardId => typeof t === 'string' && VALID_TACTIC_IDS.has(t as TacticCardId),
              )
            : [],
          finished: Boolean(raw.matchTracking.finished),
          won: Boolean(raw.matchTracking.won),
          bankrupt: Boolean(raw.matchTracking.bankrupt),
          finalNetWorth:
            typeof raw.matchTracking.finalNetWorth === 'number' &&
            Number.isFinite(raw.matchTracking.finalNetWorth)
              ? raw.matchTracking.finalNetWorth
              : 0,
          beatThreeHard: Boolean(raw.matchTracking.beatThreeHard),
        }
      : undefined;

  const envelope = createGameSaveEnvelope({
    state: stateCheck.state,
    seats,
    aiRng: raw.aiRng,
    aiMemories,
    seed,
    speedMultiplier: speed,
    skipAnimations,
    label,
    savedAt,
    matchTracking,
  });

  return { ok: true, save: envelope };
}

export function parseGameSave(rawJson: string): ParseSaveResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return {
      ok: false,
      code: 'invalid_json',
      error: 'File lưu rỗng hoặc không đọc được nội dung.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      code: 'invalid_json',
      error: 'File lưu bị hỏng (lỗi cú pháp JSON).',
    };
  }

  return validateGameSaveObject(parsed);
}
