import { describe, expect, it } from 'vitest';
import { applyAction, createGame } from '../src/core';

describe('Đổi đất, tiền và thẻ', () => {
  it('chấp nhận giao dịch sẽ hoán đổi đất, tiền và thẻ thoát kẹt xe chính xác', () => {
    const state = createGame({
      seed: 22,
      players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
    });
    state.properties[1].ownerId = 0; // Củ Chi
    state.properties[3].ownerId = 1; // Nhà Bè
    state.players[0].jailFreeCards = ['chance'];

    const proposed = applyAction(state, 0, {
      type: 'propose_trade',
      offer: {
        fromPlayerId: 0,
        toPlayerId: 1,
        offerCash: 100,
        offerTileIndices: [1],
        offerJailCards: 1,
        requestCash: 0,
        requestTileIndices: [3],
        requestJailCards: 0,
      },
    });
    expect(proposed.ok).toBe(true);
    expect(proposed.state.phase).toBe('trade_response');

    const accepted = applyAction(proposed.state, 1, { type: 'accept_trade' });
    expect(accepted.ok).toBe(true);
    const next = accepted.state;
    expect(next.phase).toBe('pre_roll');
    expect(next.properties[1].ownerId).toBe(1);
    expect(next.properties[3].ownerId).toBe(0);
    expect(next.players[0].cash).toBe(1400);
    expect(next.players[1].cash).toBe(1600);
    expect(next.players[0].jailFreeCards).toEqual([]);
    expect(next.players[1].jailFreeCards).toEqual(['chance']);
  });

  it('không cho phép đổi đất khi trong nhóm màu còn nhà', () => {
    const state = createGame({
      seed: 22,
      players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
    });
    state.properties[1].ownerId = 0;
    state.properties[3].ownerId = 0;
    state.properties[1].houses = 1;

    const proposed = applyAction(state, 0, {
      type: 'propose_trade',
      offer: {
        fromPlayerId: 0,
        toPlayerId: 1,
        offerCash: 0,
        offerTileIndices: [3],
        offerJailCards: 0,
        requestCash: 100,
        requestTileIndices: [],
        requestJailCards: 0,
      },
    });
    expect(proposed.ok).toBe(false);
  });

  it('người đang mắc nợ có thể đổi đất để xoay tiền mặt rồi quay lại pha nợ', () => {
    const state = createGame({
      seed: 22,
      players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
    });
    state.phase = 'debt';
    state.debtResumePhase = 'post_roll';
    state.debtResumePlayerIndex = 0;
    state.pendingDebts = [{ debtorId: 0, creditorId: 2, amount: 200, reason: 'Tiền thuê' }];
    state.players[0].cash = 50;
    state.properties[5].ownerId = 0;

    const proposed = applyAction(state, 0, {
      type: 'propose_trade',
      offer: {
        fromPlayerId: 0,
        toPlayerId: 1,
        offerCash: 0,
        offerTileIndices: [5],
        offerJailCards: 0,
        requestCash: 200,
        requestTileIndices: [],
        requestJailCards: 0,
      },
    });
    expect(proposed.ok).toBe(true);

    const accepted = applyAction(proposed.state, 1, { type: 'accept_trade' });
    expect(accepted.ok).toBe(true);
    expect(accepted.state.phase).toBe('debt');
    expect(accepted.state.players[0].cash).toBe(250);

    const paid = applyAction(accepted.state, 0, { type: 'pay_debt' });
    expect(paid.ok).toBe(true);
    expect(paid.state.phase).toBe('post_roll');
  });
});
