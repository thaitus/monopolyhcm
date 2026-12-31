import { describe, expect, it } from 'vitest';
import { applyAction, createGame } from '../src/core';
import {
  buildAssetSummary,
  buildAuctionViewModel,
  buildBankruptcyPreview,
  buildTradePreview,
  shouldClearModalHost,
  shouldHideTileDrawer,
} from '../src/ui/dialogModels';

function makeBaseState() {
  return createGame({
    seed: 202604,
    players: [
      { name: 'Minh' },
      { name: 'Cô Sáu' },
      { name: 'Chú Tư' },
      { name: 'Anh Bảy' },
    ],
  });
}

describe('Phase 4 dialog view models', () => {
  it('builds auction view model with bid history, participant roles, and group completion preview', () => {
    const state = makeBaseState();
    // Cho Minh sở hữu Củ Chi (#1) và đang đấu giá Nhà Bè (#3) -> hoàn thành nhóm N1
    state.properties[1].ownerId = 0;
    state.activePlayerIndex = 0;
    state.phase = 'buy_decision';
    state.pendingBuyTileIndex = 3;

    const declined = applyAction(state, 0, { type: 'decline_property' });
    expect(declined.ok).toBe(true);
    let next = declined.state;

    // Cô Sáu (id 1) trả giá 35
    const b1 = applyAction(next, 1, { type: 'place_bid', amount: 35 });
    expect(b1.ok).toBe(true);
    next = b1.state;

    // Chú Tư (id 2) bỏ lượt
    const p2 = applyAction(next, 2, { type: 'pass_bid' });
    expect(p2.ok).toBe(true);
    next = p2.state;

    // Anh Bảy (id 3) trả giá 42
    const b3 = applyAction(next, 3, { type: 'place_bid', amount: 42 });
    expect(b3.ok).toBe(true);
    next = b3.state;

    // Nay đến lượt Minh (id 0)
    const vm = buildAuctionViewModel(next, 0, 50);
    expect(vm).not.toBeNull();
    expect(vm!.tileName).toBe('Nhà Bè');
    expect(vm!.highestBid).toBe(42);
    expect(vm!.highestBidderName).toBe('Anh Bảy');
    expect(vm!.minBid).toBe(43);
    expect(vm!.previewBid).toBe(50);
    expect(vm!.priceDiffVsListed).toBe(50 - 60);
    expect(vm!.cashAfterBid).toBe(1500 - 50);
    expect(vm!.canAffordBid).toBe(true);
    expect(vm!.completesGroup).toBe(true);
    expect(vm!.ownedInGroup).toBe(1);
    expect(vm!.totalInGroup).toBe(2);

    const roleById = Object.fromEntries(vm!.participants.map((p) => [p.playerId, p.role]));
    expect(roleById).toEqual({
      0: 'bidding',
      1: 'waiting',
      2: 'passed',
      3: 'leader',
    });

    // Lịch sử chỉ gồm phiên đấu giá này: start, bid 35, pass, bid 42
    expect(vm!.history.map((h) => h.kind)).toEqual(['start', 'bid', 'pass', 'bid']);
    expect(vm!.history[1].amount).toBe(35);
    expect(vm!.history[3].amount).toBe(42);
  });

  it('builds trade preview showing exact gains, losses, cash after trade, and group completion', () => {
    const state = makeBaseState();
    // Minh có Củ Chi (#1, N1, giá 60) và Quận 12 (#8, N2, giá 100)
    state.properties[1].ownerId = 0;
    state.properties[8].ownerId = 0;
    // Cô Sáu có Nhà Bè (#3, N1, giá 60) đã thế chấp (equity = 30)
    state.properties[3].ownerId = 1;
    state.properties[3].mortgaged = true;

    const preview = buildTradePreview(state, {
      fromPlayerId: 0,
      toPlayerId: 1,
      offerCash: 40,
      offerTileIndices: [8],
      offerJailCards: 0,
      requestCash: 0,
      requestTileIndices: [3],
      requestJailCards: 0,
    });

    expect(preview.validation.ok).toBe(true);
    expect(preview.from.netCashDelta).toBe(-40);
    expect(preview.from.cashAfter).toBe(1460);
    expect(preview.from.giveEquityTotal).toBe(140);
    expect(preview.from.receiveEquityTotal).toBe(30);
    expect(preview.from.netWorthDelta).toBe(-110);
    expect(preview.from.completesGroups).toEqual(['N1']);
    expect(preview.to.netCashDelta).toBe(40);
    expect(preview.to.cashAfter).toBe(1540);
  });

  it('blocks trading properties whose color group still has buildings', () => {
    const state = makeBaseState();
    state.properties[1].ownerId = 0;
    state.properties[3].ownerId = 0;
    state.properties[1].houses = 1;
    state.properties[6].ownerId = 1;

    const preview = buildTradePreview(state, {
      fromPlayerId: 0,
      toPlayerId: 1,
      offerCash: 0,
      offerTileIndices: [3],
      offerJailCards: 0,
      requestCash: 0,
      requestTileIndices: [6],
      requestJailCards: 0,
    });

    expect(preview.validation.ok).toBe(false);
    if (!preview.validation.ok) {
      expect(preview.validation.error).toContain('bán hết nhà');
    }
  });

  it('builds asset summary and accurate bankruptcy liquidation preview', () => {
    const state = makeBaseState();
    // Minh sở hữu cả nhóm N1 (Củ Chi #1 có 2 nhà, Nhà Bè #3 có 1 nhà) và Bến xe Miền Đông (#5, thế chấp)
    state.players[0].cash = 50;
    state.properties[1].ownerId = 0;
    state.properties[1].houses = 2;
    state.properties[3].ownerId = 0;
    state.properties[3].houses = 1;
    state.properties[5].ownerId = 0;
    state.properties[5].mortgaged = true;
    state.players[0].jailFreeCards.push('chance');

    const summary = buildAssetSummary(state, 0);
    // Giá xây N1 = 50, bán lại 50% = 25/nhà -> 3 nhà = 75
    // Thế chấp sau khi bán hết nhà: Củ Chi (30) + Nhà Bè (30) = 60
    expect(summary.totalOwned).toBe(3);
    expect(summary.mortgagedCount).toBe(1);
    expect(summary.totalBuildingRefund).toBe(75);
    expect(summary.immediateMortgageTotal).toBe(0);
    expect(summary.maxLiquidatableCash).toBe(135);
    expect(summary.totalUnmortgageCost).toBe(110);

    const debt = {
      debtorId: 0,
      creditorId: 1,
      amount: 180,
      reason: 'Tiền thuê Đồng Khởi',
    };
    const bp = buildBankruptcyPreview(state, 0, debt);
    expect(bp.cashBefore).toBe(50);
    expect(bp.buildingRefund).toBe(75);
    expect(bp.totalCashLost).toBe(125);
    expect(bp.maxCashIfLiquidated).toBe(185);
    expect(bp.canAvoidBankruptcy).toBe(true);
    expect(bp.jailFreeCardCount).toBe(1);
    expect(bp.remainingPlayersAfter).toBe(3);
    expect(bp.isBankCreditor).toBe(false);
    expect(bp.creditorName).toBe('Cô Sáu');
  });

  it('clears lingering modal host DOM even if render signature was already reset', () => {
    expect(shouldClearModalHost('', true)).toBe(true);
    expect(shouldClearModalHost('auction:3', false)).toBe(true);
    expect(shouldClearModalHost('', false)).toBe(false);
  });

  it('hides tile drawer whenever a dialogue, setup, achievements, or blocking modal is open', () => {
    expect(
      shouldHideTileDrawer({
        selectedTileIndex: 14,
        phase: 'pre_roll',
        hasBlockingOverlay: false,
      }),
    ).toBe(false);

    expect(
      shouldHideTileDrawer({
        selectedTileIndex: 14,
        phase: 'pre_roll',
        hasBlockingOverlay: true,
      }),
    ).toBe(true);

    expect(
      shouldHideTileDrawer({
        selectedTileIndex: null,
        phase: 'pre_roll',
        hasBlockingOverlay: false,
      }),
    ).toBe(true);

    expect(
      shouldHideTileDrawer({
        selectedTileIndex: 14,
        phase: 'auction',
        hasBlockingOverlay: false,
      }),
    ).toBe(true);
  });
});
