import {
  BOARD_TILES,
  TACTIC_CARDS,
  TACTIC_CARDS_BY_RARITY,
  TACTIC_CARD_IDS,
  TACTIC_RARITIES,
  TACTIC_RARITY_ORDER,
  TACTIC_RULES,
  type TacticCardId,
  type TacticRarity,
} from '../data';
import { canBuildOnTile, getTile, isPurchasableTile } from './board';
import { roundMoney } from './money';
import { createRngState, nextInt, type RngState } from './rng';
import type { GameState, PendingTacticOfferState, PlayerState } from './types';

export interface CrateRollResult {
  cardId: TacticCardId;
  rarity: TacticRarity;
  rng: RngState;
}

/**
 * Quay 1 lá thẻ mưu kế theo đúng tỉ lệ hòm CS2 bằng PRNG có seed:
 * Xanh 79,92% | Tím 15,98% | Hồng 3,20% | Đỏ 0,64% | Vàng 0,26% (cùng bậc chia đều).
 */
export function rollTacticCrate(rng: RngState): CrateRollResult {
  const tierRoll = nextInt(rng, 0, TACTIC_RULES.crateTotalWeight - 1);
  let curRng = tierRoll.rng;
  let acc = 0;
  let rarity: TacticRarity = 'blue';
  for (const r of TACTIC_RARITY_ORDER) {
    acc += TACTIC_RARITIES[r].weight;
    if (tierRoll.value < acc) {
      rarity = r;
      break;
    }
  }
  const pool = TACTIC_CARDS_BY_RARITY[rarity];
  let cardId = pool[0];
  if (pool.length > 1) {
    const cardRoll = nextInt(curRng, 0, pool.length - 1);
    curRng = cardRoll.rng;
    cardId = pool[cardRoll.value];
  }
  return { cardId, rarity, rng: curRng };
}

/** Tạo PendingTacticOfferState quyết định kết quả TRƯỚC bằng state.rng. */
export function createPendingCrateOffer(
  rng: RngState,
  playerId: number,
): { offer: PendingTacticOfferState; rng: RngState } {
  const rolled = rollTacticCrate(rng);
  const seedPick = nextInt(rolled.rng, 1, 0x7fffffff);
  const offsetPick = nextInt(seedPick.rng, -36, 36);
  return {
    offer: {
      playerId,
      options: [rolled.cardId],
      wonCardId: rolled.cardId,
      reelSeed: seedPick.value,
      landingOffset: offsetPick.value / 100,
    },
    rng: offsetPick.rng,
  };
}

/** Dựng dải thẻ quay hòm (thuần hiển thị) từ reelSeed, đặt chắc chắn lá trúng ở crateWinIndex. */
export function buildCrateReel(wonCardId: TacticCardId, reelSeed: number): TacticCardId[] {
  let localRng = createRngState(reelSeed);
  const reel: TacticCardId[] = [];
  for (let i = 0; i < TACTIC_RULES.crateReelLength; i += 1) {
    if (i === TACTIC_RULES.crateWinIndex) {
      reel.push(wonCardId);
    } else {
      const r = rollTacticCrate(localRng);
      localRng = r.rng;
      reel.push(r.cardId);
    }
  }
  return reel;
}

export function hasTacticCard(
  state: GameState,
  player: PlayerState,
  cardId: TacticCardId,
): boolean {
  if (!state.tacticsEnabled || player.bankrupt) return false;
  return player.tacticCards.includes(cardId);
}

export function consumeTacticCard(player: PlayerState, cardId: TacticCardId): boolean {
  const idx = player.tacticCards.indexOf(cardId);
  if (idx < 0) return false;
  player.tacticCards.splice(idx, 1);
  return true;
}

export function hasActiveDeferredDebt(state: GameState, player: PlayerState): boolean {
  return state.tacticsEnabled && player.deferredDebt !== null;
}

export function canDeferCurrentDebt(state: GameState, playerId: number): boolean {
  if (!state.tacticsEnabled || state.phase !== 'debt' || state.pendingDebts.length === 0) {
    return false;
  }
  const debt = state.pendingDebts[0];
  if (debt.debtorId !== playerId || debt.fromDeferral) return false;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) return false;
  if (player.deferredDebt !== null) return false;
  return player.tacticCards.includes('defer_debt');
}

export function getHalfRentAmount(fullRent: number): number {
  return roundMoney(fullRent * TACTIC_RULES.halfRentMultiplier);
}

export function validatePickTacticCard(
  state: GameState,
  playerId: number,
  cardId: TacticCardId | null,
  replaceIndex?: number,
): { ok: true } | { ok: false; error: string } {
  if (!state.tacticsEnabled || state.phase !== 'tactic_choice' || !state.pendingTacticOffer) {
    return { ok: false, error: 'Hiện không có hòm thẻ mưu kế chờ nhận.' };
  }
  if (state.pendingTacticOffer.playerId !== playerId) {
    return { ok: false, error: 'Không phải lượt nhận thẻ mưu kế của bạn.' };
  }
  if (cardId === null) {
    return { ok: true };
  }
  if (!TACTIC_CARD_IDS.includes(cardId) || !state.pendingTacticOffer.options.includes(cardId)) {
    return { ok: false, error: 'Thẻ mưu kế được chọn không hợp lệ.' };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Người chơi không hợp lệ.' };
  if (player.tacticCards.length >= TACTIC_RULES.maxCards) {
    if (
      replaceIndex === undefined ||
      !Number.isInteger(replaceIndex) ||
      replaceIndex < 0 ||
      replaceIndex >= player.tacticCards.length
    ) {
      return {
        ok: false,
        error: `Bạn đã giữ tối đa ${TACTIC_RULES.maxCards} thẻ mưu kế. Hãy chọn 1 thẻ cũ để đổi hoặc bỏ qua.`,
      };
    }
  }
  return { ok: true };
}

export function validateChooseStepAdjust(
  state: GameState,
  playerId: number,
  delta: -1 | 0 | 1,
): { ok: true } | { ok: false; error: string } {
  if (!state.tacticsEnabled || state.phase !== 'step_adjust' || !state.pendingStepAdjust) {
    return { ok: false, error: 'Hiện không thể chỉnh bước di chuyển.' };
  }
  if (state.pendingStepAdjust.playerId !== playerId) {
    return { ok: false, error: 'Không phải lượt chỉnh bước của bạn.' };
  }
  if (delta !== -1 && delta !== 0 && delta !== 1) {
    return { ok: false, error: 'Chỉ được chỉnh -1, 0 hoặc +1 bước.' };
  }
  if (delta !== 0) {
    const player = state.players.find((p) => p.id === playerId);
    if (!player || !player.tacticCards.includes('step_adjust')) {
      return { ok: false, error: `Bạn không có thẻ ${TACTIC_CARDS.step_adjust.name}.` };
    }
  }
  return { ok: true };
}

export function validateRentDecision(
  state: GameState,
  playerId: number,
  mode: 'full' | 'half' | 'free',
): { ok: true } | { ok: false; error: string } {
  if (!state.tacticsEnabled || state.phase !== 'rent_decision' || !state.pendingRentDecision) {
    return { ok: false, error: 'Hiện không có khoản tiền thuê chờ quyết định.' };
  }
  if (state.pendingRentDecision.payerId !== playerId) {
    return { ok: false, error: 'Không phải lượt trả thuê của bạn.' };
  }
  if (mode === 'half') {
    const player = state.players.find((p) => p.id === playerId);
    if (!player || !player.tacticCards.includes('half_rent')) {
      return { ok: false, error: `Bạn không có thẻ ${TACTIC_CARDS.half_rent.name}.` };
    }
  }
  if (mode === 'free') {
    const player = state.players.find((p) => p.id === playerId);
    if (!player || !player.tacticCards.includes('free_rent')) {
      return { ok: false, error: `Bạn không có thẻ ${TACTIC_CARDS.free_rent.name}.` };
    }
  }
  return { ok: true };
}

export function validateUseTacticInstantCash(
  state: GameState,
  playerId: number,
): { ok: true } | { ok: false; error: string } {
  if (!state.tacticsEnabled) return { ok: false, error: 'Chế độ thẻ mưu kế đang tắt.' };
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) return { ok: false, error: 'Người chơi không hợp lệ.' };
  if (!player.tacticCards.includes('instant_cash_100')) {
    return { ok: false, error: `Bạn không có thẻ ${TACTIC_CARDS.instant_cash_100.name}.` };
  }
  if (state.phase === 'debt') {
    if (state.pendingDebts[0]?.debtorId !== playerId) {
      return { ok: false, error: 'Không phải lượt xử lý nợ của bạn.' };
    }
    return { ok: true };
  }
  if (
    (state.phase !== 'pre_roll' && state.phase !== 'post_roll') ||
    state.players[state.activePlayerIndex]?.id !== playerId
  ) {
    return { ok: false, error: 'Chỉ dùng thẻ này trong lượt của bạn hoặc khi xử lý nợ.' };
  }
  return { ok: true };
}

export function validateUseTacticGoToStation(
  state: GameState,
  playerId: number,
  tileIndex: number,
): { ok: true } | { ok: false; error: string } {
  if (!state.tacticsEnabled) return { ok: false, error: 'Chế độ thẻ mưu kế đang tắt.' };
  if (
    (state.phase !== 'pre_roll' && state.phase !== 'post_roll') ||
    state.players[state.activePlayerIndex]?.id !== playerId
  ) {
    return { ok: false, error: 'Chỉ dùng thẻ này trước hoặc sau khi đổ xúc xắc.' };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) return { ok: false, error: 'Người chơi không hợp lệ.' };
  if (player.inJail) return { ok: false, error: 'Đang ở Trạm kẹt xe, không thể dùng thẻ này.' };
  if (!player.tacticCards.includes('go_to_station')) {
    return { ok: false, error: `Bạn không có thẻ ${TACTIC_CARDS.go_to_station.name}.` };
  }
  const tile = BOARD_TILES[tileIndex];
  if (!tile || tile.kind !== 'station') {
    return { ok: false, error: 'Ô đích phải là Bến xe, Ga Sài Gòn hoặc Sân bay Tân Sơn Nhất.' };
  }
  if (tileIndex === player.position) {
    return { ok: false, error: 'Bạn đang đứng sẵn ở bến này.' };
  }
  return { ok: true };
}

export function validateUseTacticChooseDice(
  state: GameState,
  playerId: number,
  total: number,
): { ok: true } | { ok: false; error: string } {
  if (!state.tacticsEnabled) return { ok: false, error: 'Chế độ thẻ mưu kế đang tắt.' };
  const canRollNow =
    state.phase === 'pre_roll' || (state.phase === 'post_roll' && state.extraRollEarned);
  if (!canRollNow || state.players[state.activePlayerIndex]?.id !== playerId) {
    return { ok: false, error: 'Chỉ dùng thẻ Tự chọn tổng xúc xắc trước khi đổ.' };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) return { ok: false, error: 'Người chơi không hợp lệ.' };
  if (player.inJail) return { ok: false, error: 'Đang ở Trạm kẹt xe, hãy thoát kẹt trước.' };
  if (!player.tacticCards.includes('choose_dice')) {
    return { ok: false, error: `Bạn không có thẻ ${TACTIC_CARDS.choose_dice.name}.` };
  }
  if (!Number.isInteger(total) || total < 2 || total > 12) {
    return { ok: false, error: 'Tổng xúc xắc phải là số nguyên từ 2 đến 12.' };
  }
  return { ok: true };
}

export function validateUseTacticFreeHouse(
  state: GameState,
  playerId: number,
  tileIndex: number,
): { ok: true } | { ok: false; error: string } {
  if (!state.tacticsEnabled) return { ok: false, error: 'Chế độ thẻ mưu kế đang tắt.' };
  if (
    (state.phase !== 'pre_roll' && state.phase !== 'post_roll') ||
    state.players[state.activePlayerIndex]?.id !== playerId
  ) {
    return { ok: false, error: 'Chỉ dùng thẻ Xây nhà miễn phí trong lượt của bạn.' };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) return { ok: false, error: 'Người chơi không hợp lệ.' };
  if (!player.tacticCards.includes('free_house')) {
    return { ok: false, error: `Bạn không có thẻ ${TACTIC_CARDS.free_house.name}.` };
  }
  if (hasActiveDeferredDebt(state, player)) {
    return { ok: false, error: 'Đang có khoản nợ hoãn, chưa được xây nhà.' };
  }
  // Kiểm tra đầy đủ luật xây đều & kho ngân hàng (không cần kiểm tiền mặt)
  return canBuildOnTile(state, playerId, tileIndex);
}

export function validateUseTacticFreeLand(
  state: GameState,
  playerId: number,
  tileIndex: number,
): { ok: true } | { ok: false; error: string } {
  if (!state.tacticsEnabled) return { ok: false, error: 'Chế độ thẻ mưu kế đang tắt.' };
  if (
    (state.phase !== 'pre_roll' && state.phase !== 'post_roll') ||
    state.players[state.activePlayerIndex]?.id !== playerId
  ) {
    return { ok: false, error: 'Chỉ dùng thẻ Lấy đất trống miễn phí trong lượt của bạn.' };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) return { ok: false, error: 'Người chơi không hợp lệ.' };
  if (!player.tacticCards.includes('free_land')) {
    return { ok: false, error: `Bạn không có thẻ ${TACTIC_CARDS.free_land.name}.` };
  }
  if (hasActiveDeferredDebt(state, player)) {
    return { ok: false, error: 'Đang có khoản nợ hoãn, chưa được nhận thêm đất.' };
  }
  const tile = getTile(tileIndex);
  if (!tile || !isPurchasableTile(tile)) {
    return { ok: false, error: 'Ô này không phải bất động sản có thể sở hữu.' };
  }
  const prop = state.properties[tileIndex];
  if (!prop || prop.ownerId !== null) {
    return { ok: false, error: 'Ô này đã có chủ sở hữu.' };
  }
  return { ok: true };
}

export function validatePayDeferredDebt(
  state: GameState,
  playerId: number,
): { ok: true } | { ok: false; error: string } {
  if (!state.tacticsEnabled) {
    return { ok: false, error: 'Chế độ thẻ mưu kế đang tắt.' };
  }
  if (state.phase !== 'pre_roll' && state.phase !== 'post_roll') {
    return { ok: false, error: 'Chỉ trả nợ hoãn trước hoặc sau khi đổ xúc xắc.' };
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) {
    return { ok: false, error: 'Người chơi không hợp lệ.' };
  }
  if (!player.deferredDebt) {
    return { ok: false, error: 'Bạn hiện không có khoản nợ hoãn nào.' };
  }
  if (player.cash < player.deferredDebt.amount) {
    return {
      ok: false,
      error: `Cần ${player.deferredDebt.amount} triệu để trả khoản nợ hoãn này.`,
    };
  }
  return { ok: true };
}

export function maybeEnterTacticChoicePhase(state: GameState): void {
  if (!state.tacticsEnabled || state.phase !== 'post_roll' || !state.pendingTacticOffer) {
    return;
  }
  const active = state.players[state.activePlayerIndex];
  if (!active || active.bankrupt || active.id !== state.pendingTacticOffer.playerId) {
    return;
  }
  state.phase = 'tactic_choice';
}
