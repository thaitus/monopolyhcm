import { checkAndSetCampaignEnd } from './campaign';
import { updateCityEventsForNewRound } from './events';
import type { GameLogEntry, GameLogType, GameState, PlayerState } from './types';

export function cloneState(state: GameState): GameState {
  const properties: GameState['properties'] = {};
  for (const [key, prop] of Object.entries(state.properties)) {
    properties[Number(key)] = { ...prop };
  }

  return {
    ...state,
    rng: { ...state.rng },
    lastDice: state.lastDice ? [state.lastDice[0], state.lastDice[1]] : null,
    players: state.players.map((p) => ({
      ...p,
      jailFreeCards: p.jailFreeCards.slice(),
      activeBuyDiscount: p.activeBuyDiscount ? { ...p.activeBuyDiscount } : null,
      tacticCards: p.tacticCards.slice(),
      deferredDebt: p.deferredDebt ? { ...p.deferredDebt } : null,
    })),
    properties,
    bank: { ...state.bank },
    decks: {
      chance: state.decks.chance.slice(),
      chanceDiscard: state.decks.chanceDiscard.slice(),
      fate: state.decks.fate.slice(),
      fateDiscard: state.decks.fateDiscard.slice(),
    },
    pendingAuction: state.pendingAuction
      ? {
          ...state.pendingAuction,
          activeBidderIds: state.pendingAuction.activeBidderIds.slice(),
          passedBidderIds: state.pendingAuction.passedBidderIds.slice(),
        }
      : null,
    pendingBankAuctionQueue: state.pendingBankAuctionQueue.slice(),
    pendingDebts: state.pendingDebts.map((d) => ({ ...d })),
    pendingForcedJailMove: state.pendingForcedJailMove
      ? {
          playerId: state.pendingForcedJailMove.playerId,
          dice: [
            state.pendingForcedJailMove.dice[0],
            state.pendingForcedJailMove.dice[1],
          ],
        }
      : null,
    pendingTrade: state.pendingTrade
      ? {
          resumePhase: state.pendingTrade.resumePhase,
          offer: {
            ...state.pendingTrade.offer,
            offerTileIndices: state.pendingTrade.offer.offerTileIndices.slice(),
            requestTileIndices: state.pendingTrade.offer.requestTileIndices.slice(),
          },
        }
      : null,
    activeCityEvent: state.activeCityEvent ? { ...state.activeCityEvent } : null,
    upcomingCityEvent: state.upcomingCityEvent ? { ...state.upcomingCityEvent } : null,
    pendingStepAdjust: state.pendingStepAdjust
      ? {
          ...state.pendingStepAdjust,
          dice: [state.pendingStepAdjust.dice[0], state.pendingStepAdjust.dice[1]],
        }
      : null,
    pendingRentDecision: state.pendingRentDecision ? { ...state.pendingRentDecision } : null,
    pendingTacticOffer: state.pendingTacticOffer
      ? {
          playerId: state.pendingTacticOffer.playerId,
          options: state.pendingTacticOffer.options.slice(),
          wonCardId: state.pendingTacticOffer.wonCardId,
          reelSeed: state.pendingTacticOffer.reelSeed,
          landingOffset: state.pendingTacticOffer.landingOffset,
        }
      : null,
    pendingLandingAfterTactic: state.pendingLandingAfterTactic
      ? { ...state.pendingLandingAfterTactic }
      : null,
    campaign: state.campaign ? { ...state.campaign } : null,
    log: state.log.slice(),
  };
}

export function getActivePlayer(state: GameState): PlayerState {
  return state.players[state.activePlayerIndex];
}

export function getPlayerById(state: GameState, playerId: number): PlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getPlayerIndexById(state: GameState, playerId: number): number {
  return state.players.findIndex((p) => p.id === playerId);
}

export function getAlivePlayers(state: GameState): PlayerState[] {
  return state.players.filter((p) => !p.bankrupt);
}

export function getAuctionCurrentBidderId(state: GameState): number | null {
  const auction = state.pendingAuction;
  if (!auction || auction.activeBidderIds.length === 0) return null;
  const idx = auction.turnCursor % auction.activeBidderIds.length;
  return auction.activeBidderIds[idx];
}

/**
 * Xác định ai đang được phép gửi hành động ở trạng thái hiện tại.
 * - Trong pha đấu giá: người đến lượt trả giá.
 * - Trong pha đổi đất: người nhận lời mời.
 * - Trong pha nợ: người đang nợ đầu hàng đợi.
 * - Các pha còn lại: người đang giữ lượt chính.
 */
export function getDecisionPlayerId(state: GameState): number | null {
  if (state.phase === 'game_over') return null;
  if (state.phase === 'auction') return getAuctionCurrentBidderId(state);
  if (state.phase === 'trade_response') return state.pendingTrade?.offer.toPlayerId ?? null;
  if (state.phase === 'debt') return state.pendingDebts[0]?.debtorId ?? null;
  if (state.phase === 'step_adjust') return state.pendingStepAdjust?.playerId ?? null;
  if (state.phase === 'rent_decision') return state.pendingRentDecision?.payerId ?? null;
  if (state.phase === 'tactic_choice') return state.pendingTacticOffer?.playerId ?? null;
  return getActivePlayer(state)?.id ?? null;
}

export function addLog(
  state: GameState,
  type: GameLogType,
  message: string,
  extra: Partial<Pick<GameLogEntry, 'actorId' | 'tileIndex' | 'amount'>> = {},
): void {
  state.log.push({
    turn: state.turn,
    round: state.round,
    type,
    message,
    ...extra,
  });
}

export function advanceTurnToNextAlivePlayer(state: GameState): void {
  const aliveCount = getAlivePlayers(state).length;
  if (aliveCount <= 1) {
    const winner = getAlivePlayers(state)[0] ?? null;
    state.winnerId = winner?.id ?? null;
    state.phase = 'game_over';
    if (winner) {
      addLog(state, 'game_over', `${winner.name} trở thành Trùm Phố Sài Gòn!`, {
        actorId: winner.id,
      });
    }
    return;
  }

  const outgoing = state.players[state.activePlayerIndex];
  if (outgoing) {
    outgoing.bonusRollQueued = false;
    outgoing.activeBuyDiscount = null;
  }

  const startIndex = state.activePlayerIndex;
  let nextIndex = startIndex;
  let wrappedRound = false;
  do {
    nextIndex = (nextIndex + 1) % state.players.length;
    if (nextIndex <= startIndex) {
      state.round += 1;
      wrappedRound = true;
    }
  } while (state.players[nextIndex].bankrupt);

  if (wrappedRound) {
    if (state.campaign && checkAndSetCampaignEnd(state)) {
      return;
    }
    updateCityEventsForNewRound(state);
  }

  const nextPlayer = state.players[nextIndex];
  if (
    nextPlayer &&
    nextPlayer.buyDiscountExpiresRound !== null &&
    state.round > nextPlayer.buyDiscountExpiresRound
  ) {
    nextPlayer.buyDiscountExpiresRound = null;
    addLog(state, 'skill', `Phiếu giảm giá mua đất của ${nextPlayer.name} đã hết hạn.`, {
      actorId: nextPlayer.id,
    });
  }

  state.activePlayerIndex = nextIndex;
  state.turn += 1;
  state.phase = 'pre_roll';
  state.hasRolled = false;
  state.extraRollEarned = false;
  state.lastDice = null;
}
