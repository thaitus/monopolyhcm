import { BOARD_TILES, GAME_RULES } from '../data';
import { getSellBuildingRefund, isPropertyTile, isPurchasableTile } from './board';
import { startAuction } from './auction';
import { checkAndSetCampaignEnd } from './campaign';
import { returnJailFreeCardToDiscard } from './cards';
import {
  addLog,
  advanceTurnToNextAlivePlayer,
  getAlivePlayers,
  getPlayerById,
} from './helpers';
import type { DebtItem, GameState, TurnPhase } from './types';

function enterDebtPhase(state: GameState, resumePhase: Exclude<TurnPhase, 'debt' | 'game_over'>): void {
  if (state.phase !== 'debt') {
    state.debtResumePhase = resumePhase;
    state.debtResumePlayerIndex = state.activePlayerIndex;
  }
  state.phase = 'debt';
}

/**
 * Thu tiền của `payerId`. Nếu đủ tiền mặt thì trừ ngay.
 * Nếu không đủ tiền mặt thì đẩy vào hàng đợi nợ và chuyển sang pha `debt`.
 */
export function chargePlayer(
  state: GameState,
  payerId: number,
  amount: number,
  creditorId: number | null,
  reason: string,
  resumePhase: Exclude<TurnPhase, 'debt' | 'game_over'>,
): boolean {
  if (amount <= 0) return true;

  const payer = getPlayerById(state, payerId);
  if (!payer || payer.bankrupt) return true;

  if (payer.cash >= amount && state.phase !== 'debt') {
    payer.cash -= amount;
    if (creditorId !== null) {
      const creditor = getPlayerById(state, creditorId);
      if (creditor && !creditor.bankrupt) {
        creditor.cash += amount;
      }
    }
    return true;
  }

  state.pendingDebts.push({
    debtorId: payerId,
    creditorId,
    amount,
    reason,
  });
  enterDebtPhase(state, resumePhase);
  addLog(
    state,
    'debt',
    `${payer.name} thiếu tiền trả ${amount} triệu (${reason}). Cần bán nhà, thế chấp, đổi đất hoặc phá sản.`,
    { actorId: payerId, amount },
  );
  return false;
}

/**
 * Xếp hàng nhiều khoản nợ (ví dụ thẻ bài trả/thu từ tất cả người chơi).
 * Nếu tất cả đều đủ tiền mặt thì thanh toán ngay, không vào pha `debt`.
 */
export function chargeMultiple(
  state: GameState,
  items: DebtItem[],
  resumePhase: Exclude<TurnPhase, 'debt' | 'game_over'>,
): boolean {
  const unpaid: DebtItem[] = [];
  for (const item of items) {
    if (item.amount <= 0) continue;
    const payer = getPlayerById(state, item.debtorId);
    if (!payer || payer.bankrupt) continue;

    if (payer.cash >= item.amount) {
      payer.cash -= item.amount;
      if (item.creditorId !== null) {
        const creditor = getPlayerById(state, item.creditorId);
        if (creditor && !creditor.bankrupt) {
          creditor.cash += item.amount;
        }
      }
    } else {
      unpaid.push(item);
    }
  }

  if (unpaid.length > 0) {
    state.pendingDebts.push(...unpaid);
    enterDebtPhase(state, resumePhase);
    const first = unpaid[0];
    const debtor = getPlayerById(state, first.debtorId)!;
    addLog(
      state,
      'debt',
      `${debtor.name} thiếu tiền trả ${first.amount} triệu (${first.reason}).`,
      { actorId: debtor.id, amount: first.amount },
    );
    return false;
  }

  return true;
}

export function checkAndSetGameOver(state: GameState): boolean {
  if (state.campaign) {
    return checkAndSetCampaignEnd(state);
  }
  const alive = getAlivePlayers(state);
  if (alive.length <= 1) {
    state.winnerId = alive[0]?.id ?? null;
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
    if (alive[0]) {
      addLog(state, 'game_over', `${alive[0].name} chiến thắng ván đấu!`, {
        actorId: alive[0].id,
      });
    }
    return true;
  }
  return false;
}

export function applyPayDebt(state: GameState, playerId: number): {
  ok: true;
  paidDebt: DebtItem;
  allDebtsCleared: boolean;
} | {
  ok: false;
  error: string;
} {
  if (state.phase !== 'debt' || state.pendingDebts.length === 0) {
    return { ok: false, error: 'Hiện không có khoản nợ nào cần trả.' };
  }
  const debt = state.pendingDebts[0];
  if (debt.debtorId !== playerId) {
    return { ok: false, error: 'Không phải lượt trả nợ của bạn.' };
  }
  const debtor = getPlayerById(state, playerId);
  if (!debtor || debtor.cash < debt.amount) {
    return { ok: false, error: `Bạn cần ${debt.amount} triệu tiền mặt để trả nợ.` };
  }

  debtor.cash -= debt.amount;
  if (debt.creditorId !== null) {
    const creditor = getPlayerById(state, debt.creditorId);
    if (creditor && !creditor.bankrupt) {
      creditor.cash += debt.amount;
    }
  }
  state.pendingDebts.shift();

  addLog(state, 'debt', `${debtor.name} đã trả xong khoản nợ ${debt.amount} triệu (${debt.reason}).`, {
    actorId: playerId,
    amount: debt.amount,
  });

  if (state.pendingDebts.length > 0) {
    return { ok: true, paidDebt: debt, allDebtsCleared: false };
  }

  const resumePhase = state.debtResumePhase ?? 'post_roll';
  const resumeIndex = state.debtResumePlayerIndex ?? state.activePlayerIndex;
  state.debtResumePhase = null;
  state.debtResumePlayerIndex = null;
  state.activePlayerIndex = resumeIndex;
  state.phase = resumePhase;

  return { ok: true, paidDebt: debt, allDebtsCleared: true };
}

function liquidatePlayerBuildings(state: GameState, playerId: number): number {
  const player = getPlayerById(state, playerId)!;
  let totalRefund = 0;

  for (const tile of BOARD_TILES) {
    if (!isPropertyTile(tile)) continue;
    const prop = state.properties[tile.index];
    if (!prop || prop.ownerId !== playerId) continue;

    if (prop.hasHotel) {
      state.bank.hotels += 1;
      const units = GAME_RULES.maxHousesPerProperty + 1;
      totalRefund += getSellBuildingRefund(tile.index) * units;
      prop.hasHotel = false;
      prop.houses = 0;
    } else if (prop.houses > 0) {
      state.bank.houses += prop.houses;
      totalRefund += getSellBuildingRefund(tile.index) * prop.houses;
      prop.houses = 0;
    }
  }

  player.cash += totalRefund;
  return totalRefund;
}

export function applyDeclareBankruptcy(state: GameState, playerId: number): {
  ok: true;
} | {
  ok: false;
  error: string;
} {
  if (state.phase !== 'debt' || state.pendingDebts.length === 0) {
    return { ok: false, error: 'Chỉ có thể tuyên bố phá sản khi đang không trả nổi nợ.' };
  }
  const debt = state.pendingDebts[0];
  if (debt.debtorId !== playerId) {
    return { ok: false, error: 'Không phải lượt xử lý nợ của bạn.' };
  }

  const debtor = getPlayerById(state, playerId)!;
  const creditor = debt.creditorId !== null ? getPlayerById(state, debt.creditorId) ?? null : null;
  const wasActivePlayer = state.players[state.activePlayerIndex].id === debtor.id;

  // Thanh lý toàn bộ nhà/cao ốc thành tiền mặt và hoàn trả về ngân hàng
  liquidatePlayerBuildings(state, debtor.id);

  // Loại bỏ các khoản nợ liên quan đến người phá sản
  state.pendingDebts = state.pendingDebts.filter(
    (d) => d.debtorId !== debtor.id && d.creditorId !== debtor.id,
  );
  // Chuyển các khoản nợ hoãn đang nợ người phá sản về ngân hàng (null)
  for (const p of state.players) {
    if (p.deferredDebt && p.deferredDebt.creditorId === debtor.id) {
      p.deferredDebt.creditorId = null;
    }
  }
  debtor.deferredDebt = null;
  debtor.tacticCards = [];
  if (state.pendingTacticOffer?.playerId === debtor.id) {
    state.pendingTacticOffer = null;
    state.pendingLandingAfterTactic = null;
  }
  if (state.pendingStepAdjust?.playerId === debtor.id) {
    state.pendingStepAdjust = null;
  }
  if (state.pendingRentDecision?.payerId === debtor.id) {
    state.pendingRentDecision = null;
  }

  // Nếu người phá sản đang chờ di chuyển cưỡng chế sau khi trả tiền kẹt xe thì hủy
  if (state.pendingForcedJailMove?.playerId === debtor.id) {
    state.pendingForcedJailMove = null;
  }

  debtor.bankrupt = true;
  debtor.bankruptTo = creditor?.id ?? null;

  if (creditor && !creditor.bankrupt) {
    const cashTransferred = Math.max(0, debtor.cash);
    creditor.cash += cashTransferred;
    debtor.cash = 0;

    creditor.jailFreeCards.push(...debtor.jailFreeCards);
    debtor.jailFreeCards = [];

    for (const tile of BOARD_TILES) {
      if (!isPurchasableTile(tile)) continue;
      const prop = state.properties[tile.index];
      if (prop && prop.ownerId === debtor.id) {
        prop.ownerId = creditor.id;
      }
    }

    addLog(
      state,
      'bankruptcy',
      `${debtor.name} phá sản! Toàn bộ tài sản được chuyển cho ${creditor.name}.`,
      { actorId: debtor.id, amount: cashTransferred },
    );
  } else {
    // Phá sản với ngân hàng: trả thẻ thoát kẹt xe về chồng bỏ và đưa đất vào hàng đợi đấu giá
    for (const deck of debtor.jailFreeCards) {
      returnJailFreeCardToDiscard(state, deck);
    }
    debtor.jailFreeCards = [];
    debtor.cash = 0;

    const auctionTiles: number[] = [];
    for (const tile of BOARD_TILES) {
      if (!isPurchasableTile(tile)) continue;
      const prop = state.properties[tile.index];
      if (prop && prop.ownerId === debtor.id) {
        prop.ownerId = null;
        prop.mortgaged = false;
        prop.houses = 0;
        prop.hasHotel = false;
        auctionTiles.push(tile.index);
      }
    }
    state.pendingBankAuctionQueue.push(...auctionTiles);

    addLog(
      state,
      'bankruptcy',
      `${debtor.name} phá sản trước ngân hàng! ${auctionTiles.length} tài sản sẽ được đem đấu giá.`,
      { actorId: debtor.id },
    );
  }

  if (checkAndSetGameOver(state)) {
    return { ok: true };
  }

  if (state.pendingBankAuctionQueue.length > 0) {
    const firstTile = state.pendingBankAuctionQueue.shift()!;
    startAuction(state, firstTile, {
      isBankruptcyAuction: true,
      resumePhase: 'post_roll',
    });
    return { ok: true };
  }

  if (state.pendingDebts.length > 0) {
    state.phase = 'debt';
    return { ok: true };
  }

  const resumePhase = state.debtResumePhase ?? 'post_roll';
  const resumeIndex = state.debtResumePlayerIndex ?? state.activePlayerIndex;
  state.debtResumePhase = null;
  state.debtResumePlayerIndex = null;

  if (wasActivePlayer) {
    advanceTurnAndResolveDeferredDebts(state);
  } else {
    state.activePlayerIndex = resumeIndex;
    state.phase = resumePhase;
  }

  return { ok: true };
}

/**
 * Chuyển lượt sang người chơi kế tiếp còn sống và kiểm tra xem người đó có khoản nợ hoãn nào đến hạn không.
 * Quy tắc đã chốt (Đợt 5B): hết hạn 2 vòng mà không trả được thì phá sản.
 */
/**
 * Kiểm tra xem người chơi hiện tại (đã ở `pre_roll`) có khoản nợ hoãn đến hạn không.
 * Nếu có: đủ tiền mặt thì trả ngay, không đủ tiền mặt thì phá sản theo quy tắc Đợt 5B.
 */
export function resolveActivePlayerDeferredDebtAfterAuction(state: GameState): void {
  let safety = 0;
  while (state.phase === 'pre_roll' && safety < state.players.length + 2) {
    safety += 1;
    const active = state.players[state.activePlayerIndex];
    if (!active || active.bankrupt || !state.tacticsEnabled || !active.deferredDebt) {
      break;
    }
    if (state.round < active.deferredDebt.dueRound) {
      break;
    }

    const dd = active.deferredDebt;
    active.deferredDebt = null;
    const creditor =
      dd.creditorId !== null
        ? state.players.find((p) => p.id === dd.creditorId && !p.bankrupt) ?? null
        : null;

    if (active.cash >= dd.amount) {
      active.cash -= dd.amount;
      if (creditor) {
        creditor.cash += dd.amount;
      }
      addLog(
        state,
        'tactic',
        `${active.name} đến hạn và đã trả xong khoản nợ hoãn ${dd.amount} triệu (${dd.reason})${creditor ? ` cho ${creditor.name}` : ' cho ngân hàng'}.`,
        { actorId: active.id, amount: dd.amount },
      );
      break;
    }

    addLog(
      state,
      'tactic',
      `${active.name} quá hạn nợ hoãn ${dd.amount} triệu (chỉ có ${active.cash} triệu) nên phải tuyên bố phá sản!`,
      { actorId: active.id, amount: dd.amount },
    );
    state.pendingDebts.push({
      debtorId: active.id,
      creditorId: creditor ? creditor.id : null,
      amount: dd.amount,
      reason: `${dd.reason} (quá hạn nợ hoãn)`,
      fromDeferral: true,
    });
    state.debtResumePhase = 'pre_roll';
    state.debtResumePlayerIndex = state.activePlayerIndex;
    state.phase = 'debt';
    applyDeclareBankruptcy(state, active.id);
    break;
  }
}

export function advanceTurnAndResolveDeferredDebts(state: GameState): void {
  advanceTurnToNextAlivePlayer(state);
  resolveActivePlayerDeferredDebtAfterAuction(state);
}
