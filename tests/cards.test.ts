import { describe, expect, it } from 'vitest';
import { applyAction, createGame, rollDice, type GameState } from '../src/core';

function findSeedForRoll(targetSum: number): number {
  for (let seed = 1; seed < 10000; seed += 1) {
    const state = createGame({
      seed,
      players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    const roll = rollDice(state.rng);
    if (roll.total === targetSum && !roll.isDouble) {
      return seed;
    }
  }
  throw new Error(`Không tìm được seed cho tổng ${targetSum}`);
}

function makeLandOnTileState(fromPos: number, tileSum: number, topCardId: string, deck: 'chance' | 'fate'): GameState {
  const seed = findSeedForRoll(tileSum);
  const state = createGame({
    seed,
    players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
  });
  state.players[0].position = fromPos;
  if (deck === 'chance') {
    state.decks.chance = [topCardId, ...state.decks.chance.filter((id) => id !== topCardId)];
  } else {
    state.decks.fate = [topCardId, ...state.decks.fate.filter((id) => id !== topCardId)];
  }
  return state;
}

describe('Hiệu ứng thẻ Cơ hội & Khí vận', () => {
  it('thẻ Cơ hội thoát kẹt xe được giữ lại (không đưa vào chồng bỏ)', () => {
    // 4 + 3 = 7 (Cơ hội)
    const state = makeLandOnTileState(4, 3, 'chance_12', 'chance');
    const res = applyAction(state, 0, { type: 'roll_dice' });
    expect(res.ok).toBe(true);
    expect(res.state.players[0].jailFreeCards).toContain('chance');
    expect(res.state.decks.chanceDiscard).not.toContain('chance_12');
  });

  it('thẻ Cơ hội lùi 3 bước (từ ô 7 -> ô 4 Phí gửi xe 200 triệu)', () => {
    const state = makeLandOnTileState(4, 3, 'chance_08', 'chance');
    const res = applyAction(state, 0, { type: 'roll_dice' });
    expect(res.ok).toBe(true);
    expect(res.state.players[0].position).toBe(4);
    expect(res.state.players[0].cash).toBe(1300);
  });

  it('thẻ Cơ hội đến bến gần nhất và trả gấp đôi tiền thuê khi có chủ', () => {
    const state = makeLandOnTileState(4, 3, 'chance_05', 'chance');
    state.properties[15].ownerId = 1; // Bến xe Miền Tây (1 bến -> thuê 25 × 2 = 50)
    const res = applyAction(state, 0, { type: 'roll_dice' });
    expect(res.ok).toBe(true);
    expect(res.state.players[0].position).toBe(15);
    expect(res.state.players[0].cash).toBe(1450);
    expect(res.state.players[1].cash).toBe(1550);
  });

  it('thẻ Cơ hội sửa chữa nhà cửa tính đúng nhà & cao ốc', () => {
    const state = makeLandOnTileState(4, 3, 'chance_13', 'chance');
    state.properties[1].ownerId = 0;
    state.properties[1].houses = 2;
    state.properties[3].ownerId = 0;
    state.properties[3].hasHotel = true;
    // 2 * 25 + 1 * 100 = 150
    const res = applyAction(state, 0, { type: 'roll_dice' });
    expect(res.ok).toBe(true);
    expect(res.state.players[0].cash).toBe(1350);
  });

  it('thẻ Khí vận thu 10 triệu từ mỗi người tạo hàng đợi nợ khi có đối thủ hết tiền', () => {
    // 14 + 3 = 17 (Khí vận)
    const state = makeLandOnTileState(14, 3, 'fate_09', 'fate');
    state.players[1].cash = 5; // không đủ 10 triệu
    state.players[2].cash = 100;
    state.players[3].cash = 100;
    state.properties[5].ownerId = 1;

    const r1 = applyAction(state, 0, { type: 'roll_dice' });
    expect(r1.ok).toBe(true);
    expect(r1.state.phase).toBe('debt');
    expect(r1.state.pendingDebts[0].debtorId).toBe(1);
    expect(r1.state.pendingDebts[0].creditorId).toBe(0);
    // Người 2 và 3 đã trả ngay 10 triệu mỗi người
    expect(r1.state.players[0].cash).toBe(1520);

    // Người 1 thế chấp để trả nợ cho người 0
    const r2 = applyAction(r1.state, 1, { type: 'mortgage_property', tileIndex: 5 });
    expect(r2.ok).toBe(true);
    const r3 = applyAction(r2.state, 1, { type: 'pay_debt' });
    expect(r3.ok).toBe(true);
    expect(r3.state.players[0].cash).toBe(1530);
    expect(r3.state.phase).toBe('post_roll');
    expect(r3.state.activePlayerIndex).toBe(0);
  });

  it('tự động xáo lại chồng bài bỏ khi chồng rút hết bài', () => {
    // 0 + 3? No, fate tile is at 2 -> use 14 + 3 = 17
    const state = makeLandOnTileState(14, 3, 'fate_02', 'fate');
    state.decks.fate = [];
    state.decks.fateDiscard = ['fate_02', 'fate_03'];

    const res = applyAction(state, 0, { type: 'roll_dice' });
    expect(res.ok).toBe(true);
    expect(res.state.lastDrawnCardId).toMatch(/^fate_0[23]$/);
    expect(res.state.decks.fate.length + res.state.decks.fateDiscard.length).toBe(2);
  });
});
