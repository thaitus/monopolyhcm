import { describe, expect, it } from 'vitest';
import { calculateRent, createGame, getMortgageValue, getUnmortgageCost } from '../src/core';

function makeGame() {
  return createGame({
    seed: 100,
    players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
  });
}

describe('Tính tiền thuê và thế chấp', () => {
  it('tính đúng tiền thuê đất lẻ, đủ nhóm nhân đôi, nhà và cao ốc', () => {
    const state = makeGame();
    // Chưa có chủ
    expect(calculateRent(state, 1, 7)).toBe(0);

    // Sở hữu 1 ô N1 (Củ Chi)
    state.properties[1].ownerId = 0;
    expect(calculateRent(state, 1, 7)).toBe(4);

    // Sở hữu đủ N1 (Củ Chi + Nhà Bè) chưa xây -> nhân đôi
    state.properties[3].ownerId = 0;
    expect(calculateRent(state, 1, 7)).toBe(8);

    // Xây 1..4 nhà và cao ốc
    state.properties[1].houses = 1;
    expect(calculateRent(state, 1, 7)).toBe(20);
    state.properties[1].houses = 4;
    expect(calculateRent(state, 1, 7)).toBe(280);
    state.properties[1].houses = 0;
    state.properties[1].hasHotel = true;
    expect(calculateRent(state, 1, 7)).toBe(400);

    // Thế chấp -> tiền thuê = 0
    state.properties[1].mortgaged = true;
    expect(calculateRent(state, 1, 7)).toBe(0);
  });

  it('tính đúng tiền thuê bến/ga/sân bay theo số trạm sở hữu và hệ số thẻ', () => {
    const state = makeGame();
    state.properties[5].ownerId = 1;
    expect(calculateRent(state, 5, 6)).toBe(25);
    expect(calculateRent(state, 5, 6, { stationMultiplier: 2 })).toBe(50);

    state.properties[15].ownerId = 1;
    expect(calculateRent(state, 5, 6)).toBe(50);

    state.properties[25].ownerId = 1;
    expect(calculateRent(state, 5, 6)).toBe(100);

    state.properties[35].ownerId = 1;
    expect(calculateRent(state, 5, 6)).toBe(200);
    expect(calculateRent(state, 5, 6, { stationMultiplier: 2 })).toBe(400);
  });

  it('tính đúng tiền thuê Điện lực và Cấp nước (×4, ×10 khi đủ cả hai)', () => {
    const state = makeGame();
    state.properties[12].ownerId = 2;
    expect(calculateRent(state, 12, 8)).toBe(32);
    expect(calculateRent(state, 12, 8, { utilityMultiplierOverride: 10 })).toBe(80);

    state.properties[28].ownerId = 2;
    expect(calculateRent(state, 12, 9)).toBe(90);
  });

  it('làm tròn giá trị thế chấp và chuộc lại đến 1 triệu', () => {
    // N1 giá 60 -> thế chấp 30, chuộc 33
    expect(getMortgageValue(1)).toBe(30);
    expect(getUnmortgageCost(1)).toBe(33);

    // Điện lực giá 150 -> thế chấp 75, chuộc 75 * 1.1 = 82.5 -> làm tròn 83
    expect(getMortgageValue(12)).toBe(75);
    expect(getUnmortgageCost(12)).toBe(83);
  });
});
