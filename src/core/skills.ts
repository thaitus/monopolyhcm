import { BOARD_TILES, CHARACTER_SKILLS, GAME_RULES, SKILL_RULES } from '../data';
import { roundMoney } from './money';
import type { GameState, PlayerState } from './types';

export interface EffectivePriceInfo {
  basePrice: number;
  finalPrice: number;
  discount: number;
  source: 'active_skill' | 'voucher' | null;
  label: string | null;
}

export function getSkillCooldownRemaining(state: GameState, player: PlayerState): number {
  if (!state.skillsEnabled || !player.skillId) return 0;
  return Math.max(0, player.skillCooldownReadyRound - state.round);
}

export function isPlayerSkillReady(state: GameState, player: PlayerState): boolean {
  if (!state.skillsEnabled || !player.skillId || player.bankrupt) return false;
  return state.round >= player.skillCooldownReadyRound;
}

export function hasActiveBuyVoucher(state: GameState, player: PlayerState): boolean {
  if (!state.skillsEnabled || player.skillId !== 'player_main') return false;
  return player.buyDiscountExpiresRound !== null && state.round <= player.buyDiscountExpiresRound;
}

export function getEffectivePurchasePrice(
  state: GameState,
  playerId: number,
  tileIndex: number,
): EffectivePriceInfo {
  const tile = BOARD_TILES[tileIndex];
  const basePrice =
    tile && (tile.kind === 'property' || tile.kind === 'station' || tile.kind === 'utility')
      ? tile.price
      : 0;
  const player = state.players.find((p) => p.id === playerId);
  if (!state.skillsEnabled || !player || basePrice <= 0) {
    return { basePrice, finalPrice: basePrice, discount: 0, source: null, label: null };
  }

  // Ưu tiên giảm giá chủ động của Cô Sáu nếu đúng ô đang mua
  if (player.activeBuyDiscount && player.activeBuyDiscount.tileIndex === tileIndex) {
    const raw = roundMoney(basePrice * player.activeBuyDiscount.discountRate);
    const discount = Math.min(player.activeBuyDiscount.maxDiscount, raw, basePrice);
    return {
      basePrice,
      finalPrice: basePrice - discount,
      discount,
      source: 'active_skill',
      label: player.activeBuyDiscount.label,
    };
  }

  // Phiếu giảm giá bị động của Minh (hết hạn cuối vòng `buyDiscountExpiresRound`)
  if (hasActiveBuyVoucher(state, player)) {
    const cfg = CHARACTER_SKILLS.player_main;
    const raw = roundMoney(basePrice * cfg.buyDiscountRate);
    const discount = Math.min(cfg.buyDiscountMax, raw, basePrice);
    return {
      basePrice,
      finalPrice: basePrice - discount,
      discount,
      source: 'voucher',
      label: `${cfg.passiveName} (hết Vòng ${player.buyDiscountExpiresRound})`,
    };
  }

  return { basePrice, finalPrice: basePrice, discount: 0, source: null, label: null };
}

export function getEffectiveBuildCost(
  state: GameState,
  playerId: number,
  tileIndex: number,
): number {
  const tile = BOARD_TILES[tileIndex];
  if (!tile || tile.kind !== 'property') return 0;
  if (!state.skillsEnabled) return tile.housePrice;
  const player = state.players.find((p) => p.id === playerId);
  if (player?.skillId === 'anh_bay') {
    return roundMoney(tile.housePrice * (1 - CHARACTER_SKILLS.anh_bay.buildDiscountRate));
  }
  return tile.housePrice;
}

export function getEffectiveUnmortgageCost(
  state: GameState,
  playerId: number,
  tileIndex: number,
): number {
  const tile = BOARD_TILES[tileIndex];
  if (!tile || (tile.kind !== 'property' && tile.kind !== 'station' && tile.kind !== 'utility')) {
    return 0;
  }
  const mortgageValue = roundMoney(tile.price * GAME_RULES.mortgageRate);
  if (state.skillsEnabled) {
    const player = state.players.find((p) => p.id === playerId);
    if (player?.skillId === 'chu_tu' && CHARACTER_SKILLS.chu_tu.waiveUnmortgageInterest) {
      return mortgageValue;
    }
  }
  return roundMoney(mortgageValue * (1 + GAME_RULES.unmortgageInterestRate));
}

export function getEffectiveTaxAmount(
  state: GameState,
  playerId: number,
  baseAmount: number,
): number {
  if (!state.skillsEnabled) return baseAmount;
  const player = state.players.find((p) => p.id === playerId);
  if (player?.skillId === 'chu_tu') {
    return roundMoney(baseAmount * (1 - CHARACTER_SKILLS.chu_tu.taxDiscountRate));
  }
  return baseAmount;
}

export function countOwnedStationsAndUtilities(state: GameState, playerId: number): number {
  let count = 0;
  for (const tile of BOARD_TILES) {
    if (tile.kind !== 'station' && tile.kind !== 'utility') continue;
    if (state.properties[tile.index]?.ownerId === playerId) count += 1;
  }
  return count;
}

export function getChuTuActiveSkillCash(state: GameState, playerId: number): number {
  const cfg = CHARACTER_SKILLS.chu_tu;
  const ownedCount = countOwnedStationsAndUtilities(state, playerId);
  const raw = ownedCount * cfg.perStationUtilityCash;
  return Math.max(cfg.minCash, Math.min(cfg.maxCash, raw));
}

export function validateUseActiveSkill(
  state: GameState,
  playerId: number,
): { ok: true } | { ok: false; error: string } {
  if (!state.skillsEnabled) {
    return { ok: false, error: 'Chế độ kỹ năng nhân vật đang tắt.' };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) {
    return { ok: false, error: 'Người chơi không hợp lệ.' };
  }
  if (!player.skillId) {
    return { ok: false, error: 'Nhân vật này chưa có kỹ năng.' };
  }
  const remaining = getSkillCooldownRemaining(state, player);
  if (remaining > 0) {
    return { ok: false, error: `Kỹ năng đang hồi (còn ${remaining} vòng).` };
  }

  switch (player.skillId) {
    case 'player_main': {
      if (state.phase !== 'pre_roll') {
        return { ok: false, error: 'Chỉ dùng Bắt xe buýt nhanh trước khi đổ xúc xắc.' };
      }
      if (player.inJail) {
        return { ok: false, error: 'Đang ở Trạm kẹt xe, không thể bắt xe buýt nhanh.' };
      }
      return { ok: true };
    }
    case 'co_sau': {
      if (state.phase !== 'buy_decision' || state.pendingBuyTileIndex === null) {
        return { ok: false, error: 'Chỉ dùng Chốt deal giá hời khi đang quyết định mua đất trống.' };
      }
      if (player.activeBuyDiscount?.tileIndex === state.pendingBuyTileIndex) {
        return { ok: false, error: 'Bạn đã kích hoạt giảm giá cho ô đất này rồi.' };
      }
      return { ok: true };
    }
    case 'chu_tu': {
      if (state.phase !== 'pre_roll' && state.phase !== 'post_roll') {
        return { ok: false, error: 'Chỉ dùng Kiểm toán thu hồi trong lượt của bạn.' };
      }
      return { ok: true };
    }
    case 'anh_bay': {
      if (state.phase === 'pre_roll') {
        if (player.inJail || !player.bonusRollQueued) return { ok: true };
        return { ok: false, error: 'Bạn đã kích hoạt thêm lượt đổ xúc xắc cho lượt này rồi.' };
      }
      if (state.phase === 'post_roll') {
        if (!state.extraRollEarned && !player.bonusRollQueued) return { ok: true };
        return { ok: false, error: 'Bạn đã có sẵn một lượt đổ xúc xắc thêm.' };
      }
      return { ok: false, error: 'Chỉ dùng Tất tay một phen trước hoặc sau khi đổ xúc xắc.' };
    }
  }
}

export function startSkillCooldown(state: GameState, player: PlayerState): void {
  player.skillCooldownReadyRound = state.round + SKILL_RULES.cooldownRounds;
}
