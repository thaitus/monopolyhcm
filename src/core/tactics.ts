import { TACTIC_CARDS, TACTIC_CARD_IDS, TACTIC_RULES, type TacticCardId } from '../data';
import { roundMoney } from './money';
import type { GameState, PlayerState } from './types';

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
    return { ok: false, error: 'Hiện không có lượt chọn thẻ mưu kế.' };
  }
  if (state.pendingTacticOffer.playerId !== playerId) {
    return { ok: false, error: 'Không phải lượt chọn thẻ mưu kế của bạn.' };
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
  useHalfRent: boolean,
): { ok: true } | { ok: false; error: string } {
  if (!state.tacticsEnabled || state.phase !== 'rent_decision' || !state.pendingRentDecision) {
    return { ok: false, error: 'Hiện không có khoản tiền thuê chờ quyết định.' };
  }
  if (state.pendingRentDecision.payerId !== playerId) {
    return { ok: false, error: 'Không phải lượt trả thuê của bạn.' };
  }
  if (useHalfRent) {
    const player = state.players.find((p) => p.id === playerId);
    if (!player || !player.tacticCards.includes('half_rent')) {
      return { ok: false, error: `Bạn không có thẻ ${TACTIC_CARDS.half_rent.name}.` };
    }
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
