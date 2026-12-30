import {
  BOARD_TILES,
  CAMPAIGN_CHAPTERS,
  EVENT_RULES,
  GAME_RULES,
  PROPERTY_GROUPS,
  type CampaignChapterConfig,
  type CampaignChapterId,
  type PropertyGroupId,
} from '../data';
import {
  calculateNetWorth,
  countOwnedStations,
  countPlayerBuildings,
  getMortgageValue,
  isPropertyTile,
  isPurchasableTile,
  ownsFullGroup,
} from './board';
import { addLog, getAlivePlayers, getPlayerById } from './helpers';
import { roundMoney } from './money';
import type { CampaignGameState, GameState } from './types';

const ALL_PROPERTY_GROUP_IDS = Object.keys(PROPERTY_GROUPS) as PropertyGroupId[];

export function createCampaignState(
  chapterId: CampaignChapterId,
  humanPlayerId = 0,
): CampaignGameState {
  const cfg = CAMPAIGN_CHAPTERS[chapterId];
  return {
    chapterId: cfg.id,
    humanPlayerId,
    targetNetWorth: cfg.targetNetWorth,
    maxRounds: cfg.maxRounds,
    outcome: 'ongoing',
    endReason: null,
  };
}

export function getCampaignConfig(state: GameState): CampaignChapterConfig | null {
  if (!state.campaign) return null;
  return CAMPAIGN_CHAPTERS[state.campaign.chapterId] ?? null;
}

function formatMillions(amount: number): string {
  return Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Tổng tài sản dùng thống nhất cho thẻ người chơi, thanh mục tiêu,
 * bảng xếp hạng kết thúc ván và tóm tắt file lưu.
 * - Trong Chiến dịch: dùng `calculateCampaignNetWorth` (nhà/cao ốc 100% giá gốc, trừ nợ hoãn).
 * - Trong Chơi tự do: dùng `calculateNetWorth` (nhà/cao ốc 50% giá gốc theo luật bán nhà).
 */
export function getDisplayNetWorth(state: GameState, playerId: number): number {
  return state.campaign
    ? calculateCampaignNetWorth(state, playerId)
    : calculateNetWorth(state, playerId);
}

/**
 * Tổng tài sản theo thiết kế Chiến dịch đã duyệt:
 * Tiền mặt + Giá gốc đất chưa thế chấp + 50% giá gốc đất đang thế chấp
 * + Giá gốc nhà/cao ốc hiện có - Nợ hoãn.
 */
export function calculateCampaignNetWorth(state: GameState, playerId: number): number {
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt) return 0;

  let total = player.cash;
  for (const tile of BOARD_TILES) {
    if (!isPurchasableTile(tile)) continue;
    const prop = state.properties[tile.index];
    if (!prop || prop.ownerId !== playerId) continue;
    total += prop.mortgaged ? getMortgageValue(tile.index) : tile.price;
    if (isPropertyTile(tile)) {
      const buildingCount = prop.hasHotel ? GAME_RULES.maxHousesPerProperty + 1 : prop.houses;
      total += buildingCount * tile.housePrice;
    }
  }
  if (player.deferredDebt) {
    total -= player.deferredDebt.amount;
  }
  return roundMoney(total);
}

export function countOwnedFullGroups(state: GameState, playerId: number): number {
  let count = 0;
  for (const groupId of ALL_PROPERTY_GROUP_IDS) {
    if (ownsFullGroup(state, playerId, groupId)) {
      count += 1;
    }
  }
  return count;
}

export function getEffectivePassGoBonus(state: GameState): number {
  const cfg = getCampaignConfig(state);
  if (!cfg) return GAME_RULES.passGoBonus;
  return roundMoney(GAME_RULES.passGoBonus * cfg.rules.passGoBonusMultiplier);
}

export function getCampaignBuildCostMultiplier(state: GameState, tileIndex: number): number {
  const cfg = getCampaignConfig(state);
  if (!cfg) return 1;
  let mult = cfg.rules.buildCostMultiplier;
  const tile = BOARD_TILES[tileIndex];
  if (tile && tile.kind === 'property') {
    const groupMult = cfg.rules.groupBuildCostMultipliers[tile.group];
    if (groupMult !== undefined) mult *= groupMult;
  }
  return mult;
}

export function getCampaignTaxMultiplier(state: GameState): number {
  const cfg = getCampaignConfig(state);
  if (!cfg) return 1;
  return cfg.rules.taxMultiplier;
}

export function getEffectiveEventIntervalRounds(state: GameState): number {
  const cfg = getCampaignConfig(state);
  return cfg?.rules.eventIntervalRounds ?? EVENT_RULES.intervalRounds;
}

export function getCampaignRentMultiplier(state: GameState, tileIndex: number): number {
  const cfg = getCampaignConfig(state);
  if (!cfg) return 1;
  const tile = BOARD_TILES[tileIndex];
  if (!tile) return 1;

  let mult = cfg.rules.rentMultiplier;
  if (tile.kind === 'property') {
    const groupMult = cfg.rules.groupRentMultipliers[tile.group];
    if (groupMult !== undefined) mult *= groupMult;
  } else if (tile.kind === 'station') {
    mult *= cfg.rules.stationRentMultiplier;
  } else if (tile.kind === 'utility') {
    mult *= cfg.rules.utilityRentMultiplier;
  }
  return mult;
}

export function meetsCampaignMilestone(state: GameState, playerId: number): boolean {
  const campaign = state.campaign;
  if (!campaign) return false;
  const cfg = CAMPAIGN_CHAPTERS[campaign.chapterId];
  const netWorth = calculateCampaignNetWorth(state, playerId);
  if (netWorth < campaign.targetNetWorth) return false;

  const req = cfg.winRequirement;
  if (req.minFullGroups !== undefined && countOwnedFullGroups(state, playerId) < req.minFullGroups) {
    return false;
  }
  if (req.requiredGroupOrStations) {
    const hasGroup = ownsFullGroup(state, playerId, req.requiredGroupOrStations.group);
    const hasStations =
      countOwnedStations(state, playerId) >= req.requiredGroupOrStations.minStations;
    if (!hasGroup && !hasStations) return false;
  }
  if (req.minHotels !== undefined && countPlayerBuildings(state, playerId).hotels < req.minHotels) {
    return false;
  }
  return true;
}

function isPlayerRank1(state: GameState, playerId: number): boolean {
  const myWorth = calculateCampaignNetWorth(state, playerId);
  for (const p of getAlivePlayers(state)) {
    if (p.id === playerId) continue;
    if (calculateCampaignNetWorth(state, p.id) > myWorth) {
      return false;
    }
  }
  return true;
}

function finalizeCampaignGame(
  state: GameState,
  outcome: Exclude<CampaignGameState['outcome'], 'ongoing'>,
  winnerId: number | null,
  reason: string,
): void {
  if (!state.campaign) return;
  state.campaign.outcome = outcome;
  state.campaign.endReason = reason;
  state.winnerId = winnerId;
  state.phase = 'game_over';
  state.pendingDebts = [];
  state.pendingAuction = null;
  state.pendingBuyTileIndex = null;
  state.pendingTrade = null;
  state.pendingStepAdjust = null;
  state.pendingRentDecision = null;
  state.pendingTacticOffer = null;
  state.pendingLandingAfterTactic = null;
  state.pendingBankAuctionQueue = [];
  addLog(state, 'game_over', reason, { actorId: state.campaign.humanPlayerId });
}

/**
 * Kiểm tra điều kiện thắng/thua của Chiến dịch (6B):
 * - Thua nếu người chơi bị phá sản (`lose_bankrupt`).
 * - Thắng nếu loại hết đối thủ (`win`).
 * - Với chương có `requireRank1AtTimeout` (C4): khi hết `maxRounds`, thắng nếu đứng Hạng 1 + đạt mốc tài sản; ngược lại thua (`lose_timeout`).
 * - Với các chương còn lại (C1–C3): đạt mốc tài sản + yêu cầu nhóm màu/bến/cao ốc trong `maxRounds` thì thắng ngay; hết `maxRounds` chưa đạt thì thua (`lose_timeout`).
 * - AI chạm mốc tài sản trước KHÔNG tính AI thắng theo mốc.
 */
export function checkAndSetCampaignEnd(state: GameState): boolean {
  const campaign = state.campaign;
  if (!campaign) return false;
  if (campaign.outcome !== 'ongoing') return true;

  const cfg = CAMPAIGN_CHAPTERS[campaign.chapterId];
  const human = getPlayerById(state, campaign.humanPlayerId);
  const humanName = human?.name ?? 'Người chơi';

  if (!human || human.bankrupt) {
    finalizeCampaignGame(
      state,
      'lose_bankrupt',
      null,
      `${humanName} đã phá sản — thất bại ở ${cfg.title}!`,
    );
    return true;
  }

  const alive = getAlivePlayers(state);
  if (alive.length <= 1 && alive[0]?.id === human.id) {
    finalizeCampaignGame(
      state,
      'win',
      human.id,
      `${humanName} hạ gục toàn bộ đối thủ — vượt qua ${cfg.title}!`,
    );
    return true;
  }

  const netWorth = calculateCampaignNetWorth(state, human.id);
  const milestoneMet = meetsCampaignMilestone(state, human.id);

  if (!cfg.winRequirement.requireRank1AtTimeout && milestoneMet) {
    finalizeCampaignGame(
      state,
      'win',
      human.id,
      `${humanName} đạt ${formatMillions(netWorth)} triệu và hoàn thành yêu cầu — vượt qua ${cfg.title}!`,
    );
    return true;
  }

  if (state.round > campaign.maxRounds) {
    if (cfg.winRequirement.requireRank1AtTimeout && milestoneMet && isPlayerRank1(state, human.id)) {
      finalizeCampaignGame(
        state,
        'win',
        human.id,
        `${humanName} đứng Hạng 1 với ${formatMillions(netWorth)} triệu ở mốc ${campaign.maxRounds} vòng — vượt qua ${cfg.title}!`,
      );
      return true;
    }

    finalizeCampaignGame(
      state,
      'lose_timeout',
      null,
      `Hết ${campaign.maxRounds} vòng mà ${humanName} chưa hoàn thành mục tiêu (${formatMillions(netWorth)}/${formatMillions(campaign.targetNetWorth)} triệu) — thất bại ở ${cfg.title}!`,
    );
    return true;
  }

  return false;
}
