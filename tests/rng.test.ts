import { describe, expect, it } from 'vitest';
import { applyAction, createGame, createRngState, rollDice, shuffleWithRng } from '../src/core';

describe('PRNG có seed', () => {
  it('tạo chuỗi xúc xắc giống hệt nhau với cùng seed', () => {
    let rngA = createRngState(2026);
    let rngB = createRngState(2026);
    for (let i = 0; i < 20; i += 1) {
      const a = rollDice(rngA);
      const b = rollDice(rngB);
      expect(a.dice).toEqual(b.dice);
      expect(a.dice[0]).toBeGreaterThanOrEqual(1);
      expect(a.dice[0]).toBeLessThanOrEqual(6);
      expect(a.dice[1]).toBeGreaterThanOrEqual(1);
      expect(a.dice[1]).toBeLessThanOrEqual(6);
      rngA = a.rng;
      rngB = b.rng;
    }
  });

  it('giữ nguyên trạng thái xúc xắc sau khi tuần tự hóa và tải lại game state', () => {
    const initial = createGame({
      seed: 123456,
      players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
    });

    // Mô phỏng lưu JSON rồi nạp lại
    const snapshot = JSON.parse(JSON.stringify(initial));

    const r1 = applyAction(initial, 0, { type: 'roll_dice' });
    const r2 = applyAction(snapshot, 0, { type: 'roll_dice' });

    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(r1.state.lastDice).toEqual(r2.state.lastDice);
    expect(r1.state.rng).toEqual(r2.state.rng);
    expect(r1.state.players[0].position).toBe(r2.state.players[0].position);
  });

  it('xáo trộn mảng deterministic theo seed và không mutate mảng gốc', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const copy = input.slice();
    const resA = shuffleWithRng(createRngState(42), input);
    const resB = shuffleWithRng(createRngState(42), input);
    expect(resA.items).toEqual(resB.items);
    expect(input).toEqual(copy);
  });
});
