import { BOARD_TILES } from '../data';
import { getTile, groupHasBuildings, isPropertyTile, isPurchasableTile } from './board';
import { addLog, getPlayerById } from './helpers';
import type { GameState, TradeOffer, TurnPhase } from './types';

function validateSideTiles(
  state: GameState,
  ownerId: number,
  tileIndices: number[],
): { ok: true } | { ok: false; error: string } {
  const seen = new Set<number>();
  for (const tileIndex of tileIndices) {
    if (seen.has(tileIndex)) {
      return { ok: false, error: 'Không được đưa trùng một ô đất vào giao dịch.' };
    }
    seen.add(tileIndex);

    const tile = BOARD_TILES[tileIndex];
    if (!tile || !isPurchasableTile(tile)) {
      return { ok: false, error: 'Ô đất trong giao dịch không hợp lệ.' };
    }
    const prop = state.properties[tileIndex];
    if (!prop || prop.ownerId !== ownerId) {
      return { ok: false, error: `${getTile(tileIndex).name} không thuộc quyền sở hữu bên đề nghị.` };
    }
    if (isPropertyTile(tile) && groupHasBuildings(state, tile.group)) {
      return {
        ok: false,
        error: `Phải bán hết nhà trong nhóm ${tile.group} trước khi đổi ${tile.name}.`,
      };
    }
  }
  return { ok: true };
}

export function validateTradeOffer(
  state: GameState,
  actorPlayerId: number,
  offer: TradeOffer,
): { ok: true } | { ok: false; error: string } {
  if (offer.fromPlayerId !== actorPlayerId) {
    return { ok: false, error: 'Không thể gửi đề nghị đổi đất thay người khác.' };
  }
  if (offer.fromPlayerId === offer.toPlayerId) {
    return { ok: false, error: 'Không thể tự giao dịch với chính mình.' };
  }

  const from = getPlayerById(state, offer.fromPlayerId);
  const to = getPlayerById(state, offer.toPlayerId);
  if (!from || from.bankrupt || !to || to.bankrupt) {
    return { ok: false, error: 'Đối tác giao dịch không hợp lệ hoặc đã phá sản.' };
  }

  if (
    !Number.isInteger(offer.offerCash) ||
    offer.offerCash < 0 ||
    !Number.isInteger(offer.requestCash) ||
    offer.requestCash < 0
  ) {
    return { ok: false, error: 'Số tiền giao dịch phải là số nguyên không âm.' };
  }
  if (offer.offerCash > from.cash) {
    return { ok: false, error: `Bạn không đủ ${offer.offerCash} triệu để giao dịch.` };
  }
  if (offer.requestCash > to.cash) {
    return { ok: false, error: `${to.name} không đủ ${offer.requestCash} triệu để giao dịch.` };
  }

  if (
    !Number.isInteger(offer.offerJailCards) ||
    offer.offerJailCards < 0 ||
    offer.offerJailCards > from.jailFreeCards.length
  ) {
    return { ok: false, error: 'Số thẻ thoát kẹt xe bạn đưa ra không hợp lệ.' };
  }
  if (
    !Number.isInteger(offer.requestJailCards) ||
    offer.requestJailCards < 0 ||
    offer.requestJailCards > to.jailFreeCards.length
  ) {
    return { ok: false, error: `Số thẻ thoát kẹt xe yêu cầu từ ${to.name} không hợp lệ.` };
  }

  const isEmpty =
    offer.offerCash === 0 &&
    offer.offerTileIndices.length === 0 &&
    offer.offerJailCards === 0 &&
    offer.requestCash === 0 &&
    offer.requestTileIndices.length === 0 &&
    offer.requestJailCards === 0;
  if (isEmpty) {
    return { ok: false, error: 'Giao dịch trống, không có tài sản hoặc tiền.' };
  }

  const fromTilesCheck = validateSideTiles(state, from.id, offer.offerTileIndices);
  if (!fromTilesCheck.ok) return fromTilesCheck;

  const toTilesCheck = validateSideTiles(state, to.id, offer.requestTileIndices);
  if (!toTilesCheck.ok) return toTilesCheck;

  return { ok: true };
}

export function applyProposeTrade(state: GameState, offer: TradeOffer): void {
  const from = getPlayerById(state, offer.fromPlayerId)!;
  const to = getPlayerById(state, offer.toPlayerId)!;

  state.pendingTrade = {
    offer: structuredClone(offer),
    resumePhase: state.phase as Exclude<TurnPhase, 'trade_response' | 'game_over'>,
  };
  state.phase = 'trade_response';

  addLog(state, 'trade', `${from.name} gửi đề nghị đổi đất cho ${to.name}.`, {
    actorId: from.id,
  });
}

export function applyAcceptTrade(state: GameState, actorPlayerId: number): {
  ok: true;
} | {
  ok: false;
  error: string;
} {
  const pending = state.pendingTrade;
  if (state.phase !== 'trade_response' || !pending) {
    return { ok: false, error: 'Hiện không có đề nghị giao dịch nào.' };
  }
  if (pending.offer.toPlayerId !== actorPlayerId) {
    return { ok: false, error: 'Bạn không phải người nhận đề nghị này.' };
  }

  const recheck = validateTradeOffer(state, pending.offer.fromPlayerId, pending.offer);
  if (!recheck.ok) {
    state.pendingTrade = null;
    state.phase = pending.resumePhase;
    return recheck;
  }

  const { offer } = pending;
  const from = getPlayerById(state, offer.fromPlayerId)!;
  const to = getPlayerById(state, offer.toPlayerId)!;

  from.cash -= offer.offerCash;
  to.cash += offer.offerCash;

  to.cash -= offer.requestCash;
  from.cash += offer.requestCash;

  for (const tileIndex of offer.offerTileIndices) {
    state.properties[tileIndex].ownerId = to.id;
  }
  for (const tileIndex of offer.requestTileIndices) {
    state.properties[tileIndex].ownerId = from.id;
  }

  const fromSentCards = from.jailFreeCards.splice(0, offer.offerJailCards);
  const toSentCards = to.jailFreeCards.splice(0, offer.requestJailCards);
  to.jailFreeCards.push(...fromSentCards);
  from.jailFreeCards.push(...toSentCards);

  state.pendingTrade = null;
  state.phase = pending.resumePhase;

  addLog(state, 'trade', `${to.name} đã đồng ý đổi đất với ${from.name}.`, {
    actorId: to.id,
  });

  return { ok: true };
}

export function applyRejectTrade(state: GameState, actorPlayerId: number): {
  ok: true;
} | {
  ok: false;
  error: string;
} {
  const pending = state.pendingTrade;
  if (state.phase !== 'trade_response' || !pending) {
    return { ok: false, error: 'Hiện không có đề nghị giao dịch nào.' };
  }
  if (pending.offer.toPlayerId !== actorPlayerId) {
    return { ok: false, error: 'Bạn không phải người nhận đề nghị này.' };
  }

  const from = getPlayerById(state, pending.offer.fromPlayerId)!;
  const to = getPlayerById(state, pending.offer.toPlayerId)!;

  state.pendingTrade = null;
  state.phase = pending.resumePhase;

  addLog(state, 'trade', `${to.name} đã từ chối đề nghị đổi đất của ${from.name}.`, {
    actorId: to.id,
  });

  return { ok: true };
}
