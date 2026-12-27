import { GAME_RULES } from '../data';
import { getTile } from './board';
import {
  addLog,
  advanceTurnToNextAlivePlayer,
  getAlivePlayers,
  getAuctionCurrentBidderId,
  getPlayerById,
} from './helpers';
import type { AuctionState, GameState, TurnPhase } from './types';

function buildBidderOrder(state: GameState, startAfterPlayerIndex: number): number[] {
  const order: number[] = [];
  const count = state.players.length;
  for (let offset = 1; offset <= count; offset += 1) {
    const player = state.players[(startAfterPlayerIndex + offset) % count];
    if (!player.bankrupt) {
      order.push(player.id);
    }
  }
  return order;
}

export function startAuction(
  state: GameState,
  tileIndex: number,
  options: {
    isBankruptcyAuction: boolean;
    resumePhase: Exclude<TurnPhase, 'auction' | 'game_over'>;
    startAfterPlayerIndex?: number;
  },
): void {
  const alive = getAlivePlayers(state);
  if (alive.length === 0) return;

  const tile = getTile(tileIndex);
  const startIndex = options.startAfterPlayerIndex ?? state.activePlayerIndex;
  const activeBidderIds = buildBidderOrder(state, startIndex);

  const auction: AuctionState = {
    tileIndex,
    highestBid: 0,
    highestBidderId: null,
    activeBidderIds,
    turnCursor: 0,
    passedBidderIds: [],
    isBankruptcyAuction: options.isBankruptcyAuction,
    resumePhase: options.resumePhase,
  };

  state.pendingAuction = auction;
  state.pendingBuyTileIndex = null;
  state.phase = 'auction';

  addLog(state, 'auction', `Bắt đầu đấu giá ${tile.name} cho ${activeBidderIds.length} người.`, {
    tileIndex,
  });
}

function finalizeAuction(state: GameState): void {
  const auction = state.pendingAuction;
  if (!auction) return;

  const tile = getTile(auction.tileIndex);
  const prop = state.properties[auction.tileIndex];

  if (auction.highestBidderId !== null && auction.highestBid > 0) {
    const winner = getPlayerById(state, auction.highestBidderId);
    if (winner && prop) {
      winner.cash -= auction.highestBid;
      prop.ownerId = winner.id;
      prop.mortgaged = false;
      prop.houses = 0;
      prop.hasHotel = false;
      addLog(
        state,
        'auction',
        `${winner.name} thắng đấu giá ${tile.name} với giá ${auction.highestBid} triệu.`,
        { actorId: winner.id, tileIndex: auction.tileIndex, amount: auction.highestBid },
      );
    }
  } else {
    addLog(state, 'auction', `Không ai trả giá, ${tile.name} tiếp tục thuộc về ngân hàng.`, {
      tileIndex: auction.tileIndex,
    });
  }

  state.pendingAuction = null;

  if (auction.isBankruptcyAuction) {
    if (state.pendingBankAuctionQueue.length > 0) {
      const nextTile = state.pendingBankAuctionQueue.shift()!;
      startAuction(state, nextTile, {
        isBankruptcyAuction: true,
        resumePhase: auction.resumePhase,
      });
      return;
    }
    advanceTurnToNextAlivePlayer(state);
    return;
  }

  state.phase = auction.resumePhase;
}

export function validatePlaceBid(
  state: GameState,
  playerId: number,
  amount: number,
): { ok: true } | { ok: false; error: string } {
  const auction = state.pendingAuction;
  if (state.phase !== 'auction' || !auction) {
    return { ok: false, error: 'Hiện không có phiên đấu giá nào.' };
  }
  const currentBidderId = getAuctionCurrentBidderId(state);
  if (currentBidderId !== playerId) {
    return { ok: false, error: 'Chưa đến lượt trả giá của bạn.' };
  }
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt) {
    return { ok: false, error: 'Người chơi không hợp lệ.' };
  }
  if (state.tacticsEnabled && player.deferredDebt !== null) {
    return {
      ok: false,
      error: `Đang có khoản nợ hoãn ${player.deferredDebt.amount} tr (hạn Vòng ${player.deferredDebt.dueRound}), không được mua đất.`,
    };
  }
  if (!Number.isInteger(amount) || amount <= 0) {
    return { ok: false, error: 'Giá đấu phải là số nguyên dương (đơn vị: triệu).' };
  }
  const minBid = auction.highestBid + GAME_RULES.auctionMinIncrement;
  if (amount < minBid) {
    return { ok: false, error: `Giá đấu tối thiểu là ${minBid} triệu.` };
  }
  if (amount > player.cash) {
    return { ok: false, error: `Bạn chỉ có ${player.cash} triệu tiền mặt để trả giá.` };
  }
  return { ok: true };
}

export function applyPlaceBid(state: GameState, playerId: number, amount: number): void {
  const auction = state.pendingAuction!;
  const player = getPlayerById(state, playerId)!;
  const tile = getTile(auction.tileIndex);

  auction.highestBid = amount;
  auction.highestBidderId = playerId;

  addLog(state, 'auction', `${player.name} trả giá ${amount} triệu cho ${tile.name}.`, {
    actorId: playerId,
    tileIndex: auction.tileIndex,
    amount,
  });

  if (auction.activeBidderIds.length === 1) {
    finalizeAuction(state);
    return;
  }

  auction.turnCursor = (auction.turnCursor + 1) % auction.activeBidderIds.length;
}

export function validatePassBid(
  state: GameState,
  playerId: number,
): { ok: true } | { ok: false; error: string } {
  const auction = state.pendingAuction;
  if (state.phase !== 'auction' || !auction) {
    return { ok: false, error: 'Hiện không có phiên đấu giá nào.' };
  }
  const currentBidderId = getAuctionCurrentBidderId(state);
  if (currentBidderId !== playerId) {
    return { ok: false, error: 'Chưa đến lượt đấu giá của bạn.' };
  }
  return { ok: true };
}

export function applyPassBid(state: GameState, playerId: number): void {
  const auction = state.pendingAuction!;
  const player = getPlayerById(state, playerId)!;
  const tile = getTile(auction.tileIndex);

  const removeIdx = auction.activeBidderIds.indexOf(playerId);
  if (removeIdx >= 0) {
    auction.activeBidderIds.splice(removeIdx, 1);
    auction.passedBidderIds.push(playerId);
    if (removeIdx < auction.turnCursor) {
      auction.turnCursor -= 1;
    }
  }

  addLog(state, 'auction', `${player.name} bỏ lượt đấu giá ${tile.name}.`, {
    actorId: playerId,
    tileIndex: auction.tileIndex,
  });

  if (auction.activeBidderIds.length === 0) {
    finalizeAuction(state);
    return;
  }

  if (auction.activeBidderIds.length === 1 && auction.highestBidderId !== null) {
    finalizeAuction(state);
    return;
  }

  auction.turnCursor = auction.turnCursor % auction.activeBidderIds.length;
}
