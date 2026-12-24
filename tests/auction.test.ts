import { describe, expect, it } from 'vitest';
import { applyAction, createGame, getDecisionPlayerId } from '../src/core';

function makeAuctionState() {
  const state = createGame({
    seed: 11,
    players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
  });
  state.phase = 'buy_decision';
  state.pendingBuyTileIndex = 1; // Củ Chi (60 triệu)
  const started = applyAction(state, 0, { type: 'decline_property' });
  expect(started.ok).toBe(true);
  return started.state;
}

describe('Đấu giá', () => {
  it('từ chối mua sẽ mở đấu giá cho cả 4 người, kể cả người từ chối', () => {
    const state = makeAuctionState();
    expect(state.phase).toBe('auction');
    expect(state.pendingAuction?.activeBidderIds).toEqual([1, 2, 3, 0]);
    expect(getDecisionPlayerId(state)).toBe(1);
  });

  it('người cuối cùng còn lại đã trả giá sẽ thắng đấu giá và nhận đất', () => {
    let state = makeAuctionState();
    // Người 1 trả 40
    state = applyAction(state, 1, { type: 'place_bid', amount: 40 }).state;
    // Người 2 bỏ
    state = applyAction(state, 2, { type: 'pass_bid' }).state;
    // Người 3 trả 55
    state = applyAction(state, 3, { type: 'place_bid', amount: 55 }).state;
    // Người 0 bỏ
    state = applyAction(state, 0, { type: 'pass_bid' }).state;
    // Người 1 bỏ -> Người 3 thắng 55 triệu
    const finalRes = applyAction(state, 1, { type: 'pass_bid' });
    expect(finalRes.ok).toBe(true);
    state = finalRes.state;

    expect(state.phase).toBe('post_roll');
    expect(state.pendingAuction).toBeNull();
    expect(state.properties[1].ownerId).toBe(3);
    expect(state.players[3].cash).toBe(1445);
  });

  it('tất cả bỏ lượt thì đất vẫn thuộc về ngân hàng', () => {
    let state = makeAuctionState();
    state = applyAction(state, 1, { type: 'pass_bid' }).state;
    state = applyAction(state, 2, { type: 'pass_bid' }).state;
    state = applyAction(state, 3, { type: 'pass_bid' }).state;
    const end = applyAction(state, 0, { type: 'pass_bid' });

    expect(end.ok).toBe(true);
    expect(end.state.phase).toBe('post_roll');
    expect(end.state.properties[1].ownerId).toBeNull();
  });

  it('từ chối mức giá thấp hơn giá cao nhất hiện tại hoặc vượt tiền mặt', () => {
    let state = makeAuctionState();
    state = applyAction(state, 1, { type: 'place_bid', amount: 100 }).state;
    expect(applyAction(state, 2, { type: 'place_bid', amount: 90 }).ok).toBe(false);
    expect(applyAction(state, 2, { type: 'place_bid', amount: 2000 }).ok).toBe(false);
  });
});
