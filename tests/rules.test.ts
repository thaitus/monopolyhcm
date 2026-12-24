import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createGame,
  createRngState,
  rollDice,
  type GameState,
} from '../src/core';

function findSeedForNextRoll(predicate: (dice: [number, number], isDouble: boolean) => boolean, start = 1): number {
  for (let seed = start; seed < start + 10000; seed += 1) {
    const state = createGame({
      seed,
      players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    const roll = rollDice(state.rng);
    if (predicate(roll.dice, roll.isDouble)) {
      return seed;
    }
  }
  throw new Error('Không tìm được seed phù hợp');
}

function findSeedWithConsecutiveDoubles(count: number): number {
  for (let seed = 1; seed < 100000; seed += 1) {
    const state = createGame({
      seed,
      players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    let rng = state.rng;
    let ok = true;
    for (let i = 0; i < count; i += 1) {
      const r = rollDice(rng);
      if (!r.isDouble) {
        ok = false;
        break;
      }
      rng = r.rng;
    }
    if (ok) return seed;
  }
  throw new Error('Không tìm được seed có chuỗi đổ đôi');
}

function makeGame(seed = 777): GameState {
  return createGame({
    seed,
    players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
  });
}

describe('Luật cốt lõi', () => {
  it('mỗi người bắt đầu 1.500 triệu và đi qua Xuất phát nhận 200 triệu', () => {
    const seed = findSeedForNextRoll((d) => d[0] + d[1] >= 5 && d[0] !== d[1]);
    const state = makeGame(seed);
    expect(state.players.every((p) => p.cash === 1500)).toBe(true);

    // Đặt người 0 ở ô 38 để chắc chắn đi qua Xuất phát khi đổ >= 5
    state.players[0].position = 38;
    const res = applyAction(state, 0, { type: 'roll_dice' });
    expect(res.ok).toBe(true);
    expect(res.state.players[0].cash).toBe(1700);
    expect(res.state.players[0].position).toBeLessThan(38);
  });

  it('đổ đôi được đi tiếp, đổ đôi 3 lần liên tiếp vào Trạm kẹt xe', () => {
    const seed = findSeedWithConsecutiveDoubles(3);
    let state = makeGame(seed);

    // Lần đôi 1
    let r = applyAction(state, 0, { type: 'roll_dice' });
    expect(r.ok).toBe(true);
    state = r.state;
    expect(state.extraRollEarned).toBe(true);
    expect(state.players[0].consecutiveDoubles).toBe(1);
    if (state.phase === 'buy_decision') {
      r = applyAction(state, 0, { type: 'buy_property' });
      expect(r.ok).toBe(true);
      state = r.state;
    }
    if (state.phase === 'post_roll' && state.extraRollEarned) {
      expect(applyAction(state, 0, { type: 'end_turn' }).ok).toBe(false);
      // Lần đôi 2
      r = applyAction(state, 0, { type: 'roll_dice' });
      expect(r.ok).toBe(true);
      state = r.state;
      // Nếu không vô tình rơi vào ô kẹt xe từ thẻ/bàn cờ
      if (!state.players[0].inJail) {
        if (state.phase === 'buy_decision') {
          state = applyAction(state, 0, { type: 'buy_property' }).state;
        }
        // Lần đôi 3 -> vào Trạm kẹt xe
        r = applyAction(state, 0, { type: 'roll_dice' });
        expect(r.ok).toBe(true);
        state = r.state;
        expect(state.players[0].inJail).toBe(true);
        expect(state.players[0].position).toBe(10);
        expect(state.extraRollEarned).toBe(false);
      }
    }
  });

  it('xây đều theo nhóm, giới hạn 4 nhà rồi cao ốc và giới hạn ngân hàng 32 nhà / 12 cao ốc', () => {
    let state = makeGame();
    state.players[0].cash = 5000;
    state.properties[1].ownerId = 0; // Củ Chi (N1)
    state.properties[3].ownerId = 0; // Nhà Bè (N1)

    // Chưa đủ nhóm N2 không được xây
    state.properties[6].ownerId = 0;
    expect(applyAction(state, 0, { type: 'build_house', tileIndex: 6 }).ok).toBe(false);

    // Xây đều trên N1
    let r = applyAction(state, 0, { type: 'build_house', tileIndex: 1 });
    expect(r.ok).toBe(true);
    state = r.state;
    expect(state.bank.houses).toBe(31);

    // Không được xây tiếp ô 1 khi ô 3 chưa bằng ô 1
    expect(applyAction(state, 0, { type: 'build_house', tileIndex: 1 }).ok).toBe(false);

    // Xây lên 4 nhà mỗi ô
    for (let i = 0; i < 4; i += 1) {
      if (state.properties[3].houses < i + 1) {
        state = applyAction(state, 0, { type: 'build_house', tileIndex: 3 }).state;
      }
      if (state.properties[1].houses < i + 1) {
        state = applyAction(state, 0, { type: 'build_house', tileIndex: 1 }).state;
      }
    }
    expect(state.properties[1].houses).toBe(4);
    expect(state.properties[3].houses).toBe(4);
    expect(state.bank.houses).toBe(24);

    // Nâng lên cao ốc hoàn trả 4 nhà về ngân hàng
    r = applyAction(state, 0, { type: 'build_house', tileIndex: 1 });
    expect(r.ok).toBe(true);
    state = r.state;
    expect(state.properties[1].hasHotel).toBe(true);
    expect(state.properties[1].houses).toBe(0);
    expect(state.bank.houses).toBe(28);
    expect(state.bank.hotels).toBe(11);

    // Kiểm tra giới hạn khi ngân hàng hết nhà
    state.bank.houses = 0;
    expect(applyAction(state, 0, { type: 'sell_building', tileIndex: 1 }).ok).toBe(false);
    // Hết cao ốc thì không nâng cấp ô 3 được
    state.bank.hotels = 0;
    expect(applyAction(state, 0, { type: 'build_house', tileIndex: 3 }).ok).toBe(false);
  });

  it('bán nhà nhận 50% và không được thế chấp khi nhóm còn nhà', () => {
    let state = makeGame();
    state.properties[1].ownerId = 0;
    state.properties[3].ownerId = 0;
    state.properties[1].houses = 1;
    state.properties[3].houses = 1;

    // Còn nhà thì không được thế chấp
    expect(applyAction(state, 0, { type: 'mortgage_property', tileIndex: 1 }).ok).toBe(false);

    // Bán 1 nhà ở N1 (giá xây 50 -> nhận 25)
    const cashBefore = state.players[0].cash;
    const sell1 = applyAction(state, 0, { type: 'sell_building', tileIndex: 1 });
    expect(sell1.ok).toBe(true);
    expect(sell1.state.players[0].cash).toBe(cashBefore + 25);

    // Phải bán đều: còn ô 3 có 1 nhà, bán tiếp ô 3 rồi mới thế chấp được
    const sell2 = applyAction(sell1.state, 0, { type: 'sell_building', tileIndex: 3 });
    expect(sell2.ok).toBe(true);

    const mort = applyAction(sell2.state, 0, { type: 'mortgage_property', tileIndex: 1 });
    expect(mort.ok).toBe(true);
    expect(mort.state.properties[1].mortgaged).toBe(true);
    expect(mort.state.players[0].cash).toBe(cashBefore + 50 + 30);

    // Chuộc lại ô 1 (30 + 10% = 33)
    const unmort = applyAction(mort.state, 0, { type: 'unmortgage_property', tileIndex: 1 });
    expect(unmort.ok).toBe(true);
    expect(unmort.state.properties[1].mortgaged).toBe(false);
    expect(unmort.state.players[0].cash).toBe(cashBefore + 50 + 30 - 33);
  });

  it('ra khỏi Trạm kẹt xe bằng đổ đôi: được đi nhưng KHÔNG được đổ thêm', () => {
    const seed = findSeedForNextRoll((_, isDouble) => isDouble);
    const state = makeGame(seed);
    state.players[0].position = 10;
    state.players[0].inJail = true;
    state.players[0].jailTurns = 0;

    const r = applyAction(state, 0, { type: 'roll_dice' });
    expect(r.ok).toBe(true);
    expect(r.state.players[0].inJail).toBe(false);
    expect(r.state.players[0].position).toBeGreaterThan(10);
    expect(r.state.extraRollEarned).toBe(false);
  });

  it('ở Trạm kẹt xe đến lượt thứ 3 không đổ đôi thì bắt buộc trả 50 triệu', () => {
    const seed = findSeedForNextRoll((d, isDouble) => !isDouble && d[0] + d[1] === 5);
    const state = makeGame(seed);
    state.players[0].position = 10;
    state.players[0].inJail = true;
    state.players[0].jailTurns = 2;
    state.players[0].cash = 200;

    const r = applyAction(state, 0, { type: 'roll_dice' });
    expect(r.ok).toBe(true);
    expect(r.state.players[0].inJail).toBe(false);
    expect(r.state.players[0].position).toBe(15);
    expect(r.state.players[0].cash).toBe(150);
  });

  it('trường hợp kẹt xe lượt 3 không đủ 50 triệu thì vào nợ, trả xong tự di chuyển', () => {
    const seed = findSeedForNextRoll((d, isDouble) => !isDouble && d[0] + d[1] === 3);
    const state = makeGame(seed);
    state.players[0].position = 10;
    state.players[0].inJail = true;
    state.players[0].jailTurns = 2;
    state.players[0].cash = 10;
    state.properties[5].ownerId = 0; // Thế chấp được 100 triệu

    const r1 = applyAction(state, 0, { type: 'roll_dice' });
    expect(r1.ok).toBe(true);
    expect(r1.state.phase).toBe('debt');
    expect(r1.state.players[0].inJail).toBe(true);
    expect(r1.state.players[0].position).toBe(10);

    const r2 = applyAction(r1.state, 0, { type: 'mortgage_property', tileIndex: 5 });
    expect(r2.ok).toBe(true);
    expect(r2.state.players[0].cash).toBe(110);

    const r3 = applyAction(r2.state, 0, { type: 'pay_debt' });
    expect(r3.ok).toBe(true);
    expect(r3.state.players[0].inJail).toBe(false);
    expect(r3.state.players[0].cash).toBe(60);
    expect(r3.state.players[0].position).toBe(13);
  });

  it('ra Trạm kẹt xe bằng trả 50 triệu hoặc dùng thẻ miễn phí', () => {
    let state = makeGame();
    state.players[0].position = 10;
    state.players[0].inJail = true;
    state.players[0].jailFreeCards = ['chance'];

    const used = applyAction(state, 0, { type: 'use_jail_card', deck: 'chance' });
    expect(used.ok).toBe(true);
    expect(used.state.players[0].inJail).toBe(false);
    expect(used.state.players[0].jailFreeCards).toHaveLength(0);
    expect(used.state.decks.chanceDiscard).toContain('chance_12');
    expect(used.state.phase).toBe('pre_roll');

    // Trường hợp trả 50 triệu
    state = makeGame();
    state.players[0].position = 10;
    state.players[0].inJail = true;
    const paid = applyAction(state, 0, { type: 'pay_jail_bail' });
    expect(paid.ok).toBe(true);
    expect(paid.state.players[0].inJail).toBe(false);
    expect(paid.state.players[0].cash).toBe(1450);
    expect(paid.state.phase).toBe('pre_roll');
  });

  it('không mutate GameState cũ khi gọi applyAction', () => {
    const rngCheck = createRngState(5);
    expect(rngCheck.seed).toBe(5);

    const original = makeGame(55);
    const cashCopy = original.players[0].cash;
    const posCopy = original.players[0].position;

    const result = applyAction(original, 0, { type: 'roll_dice' });
    expect(result.ok).toBe(true);
    expect(original.players[0].cash).toBe(cashCopy);
    expect(original.players[0].position).toBe(posCopy);
    expect(original.log.length).toBe(1);
    expect(result.state.log.length).toBeGreaterThan(1);
  });
});
