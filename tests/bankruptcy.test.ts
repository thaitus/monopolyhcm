import { describe, expect, it } from 'vitest';
import { applyAction, createGame } from '../src/core';

describe('Phá sản', () => {
  it('phá sản cho chủ nợ sẽ thanh lý nhà về ngân hàng và chuyển tiền, thẻ, đất cho chủ nợ', () => {
    const state = createGame({
      seed: 33,
      players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
    });
    state.phase = 'debt';
    state.debtResumePhase = 'post_roll';
    state.debtResumePlayerIndex = 0;
    state.pendingDebts = [{ debtorId: 0, creditorId: 1, amount: 1500, reason: 'Tiền thuê Nguyễn Huệ' }];

    state.players[0].cash = 40;
    state.players[0].jailFreeCards = ['fate'];
    state.properties[1].ownerId = 0;
    state.properties[1].houses = 2;
    state.properties[3].ownerId = 0;
    state.properties[3].mortgaged = true;
    state.bank.houses = 30;

    const creditorCashBefore = state.players[1].cash;
    const res = applyAction(state, 0, { type: 'declare_bankruptcy' });
    expect(res.ok).toBe(true);

    const next = res.state;
    expect(next.players[0].bankrupt).toBe(true);
    expect(next.players[0].bankruptTo).toBe(1);
    expect(next.players[0].cash).toBe(0);
    // 2 nhà hoàn về ngân hàng + hoàn 50% (2 * 25 = 50) + tiền mặt 40 = 90
    expect(next.bank.houses).toBe(32);
    expect(next.players[1].cash).toBe(creditorCashBefore + 90);
    expect(next.properties[1].ownerId).toBe(1);
    expect(next.properties[1].houses).toBe(0);
    expect(next.properties[3].ownerId).toBe(1);
    expect(next.properties[3].mortgaged).toBe(true);
    expect(next.players[1].jailFreeCards).toContain('fate');
    expect(next.activePlayerIndex).toBe(1);
    expect(next.phase).toBe('pre_roll');
  });

  it('phá sản trước ngân hàng sẽ đưa toàn bộ đất ra đấu giá tuần tự', () => {
    const state = createGame({
      seed: 44,
      players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
    });
    state.phase = 'debt';
    state.debtResumePhase = 'post_roll';
    state.debtResumePlayerIndex = 0;
    state.pendingDebts = [{ debtorId: 0, creditorId: null, amount: 900, reason: 'Thuế' }];
    state.players[0].cash = 10;
    state.properties[5].ownerId = 0;
    state.properties[5].mortgaged = true;
    state.properties[15].ownerId = 0;

    const res = applyAction(state, 0, { type: 'declare_bankruptcy' });
    expect(res.ok).toBe(true);
    let next = res.state;
    expect(next.players[0].bankrupt).toBe(true);
    expect(next.phase).toBe('auction');
    expect(next.pendingAuction?.tileIndex).toBe(5);
    expect(next.properties[5].ownerId).toBeNull();
    expect(next.properties[5].mortgaged).toBe(false);
    expect(next.pendingBankAuctionQueue).toEqual([15]);

    // Kết thúc đấu giá ô 5 (mọi người bỏ) -> tự mở đấu giá ô 15
    next = applyAction(next, 1, { type: 'pass_bid' }).state;
    next = applyAction(next, 2, { type: 'pass_bid' }).state;
    next = applyAction(next, 3, { type: 'pass_bid' }).state;
    expect(next.phase).toBe('auction');
    expect(next.pendingAuction?.tileIndex).toBe(15);

    // Kết thúc đấu giá ô 15 -> sang lượt người 1
    next = applyAction(next, 1, { type: 'pass_bid' }).state;
    next = applyAction(next, 2, { type: 'pass_bid' }).state;
    next = applyAction(next, 3, { type: 'pass_bid' }).state;
    expect(next.phase).toBe('pre_roll');
    expect(next.activePlayerIndex).toBe(1);
  });

  it('khi chỉ còn 1 người chưa phá sản thì ván đấu kết thúc và xác định người thắng', () => {
    const state = createGame({
      seed: 55,
      players: [{ name: 'An' }, { name: 'Bình' }],
    });
    state.phase = 'debt';
    state.pendingDebts = [{ debtorId: 0, creditorId: 1, amount: 500, reason: 'Tiền thuê' }];

    const res = applyAction(state, 0, { type: 'declare_bankruptcy' });
    expect(res.ok).toBe(true);
    expect(res.state.phase).toBe('game_over');
    expect(res.state.winnerId).toBe(1);
  });
});
