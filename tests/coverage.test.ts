import { describe, expect, it } from 'vitest';
import { BOARD_TILES, GAME_RULES, PROPERTY_GROUPS } from '../src/data';
import {
  applyAction,
  createGame,
  getDecisionPlayerId,
  rollDice,
  type GameState,
} from '../src/core';

function findSeedForRoll(
  predicate: (dice: [number, number], isDouble: boolean) => boolean,
): number {
  for (let seed = 1; seed < 100000; seed += 1) {
    const state = createGame({
      seed,
      players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    const roll = rollDice(state.rng);
    if (predicate(roll.dice, roll.isDouble)) return seed;
  }
  throw new Error('Không tìm được seed phù hợp');
}

function makeGameWithTopCard(
  fromPos: number,
  targetSum: number,
  cardId: string,
  deck: 'chance' | 'fate',
): GameState {
  const seed = findSeedForRoll((d, dbl) => !dbl && d[0] + d[1] === targetSum);
  const state = createGame({
    seed,
    players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
  });
  state.players[0].position = fromPos;
  if (deck === 'chance') {
    state.decks.chance = [cardId, ...state.decks.chance.filter((id) => id !== cardId)];
  } else {
    state.decks.fate = [cardId, ...state.decks.fate.filter((id) => id !== cardId)];
  }
  return state;
}

describe('Bổ sung test bao phủ đầy đủ SPEC', () => {
  it('xác minh đầy đủ 40 tên ô, nhóm màu và giá đất/giá nhà N1–N8, bến, tiện ích', () => {
    const expectedNames = [
      'Xuất phát',
      'Củ Chi',
      'Khí vận',
      'Nhà Bè',
      'Phí gửi xe',
      'Bến xe Miền Đông',
      'Hóc Môn',
      'Cơ hội',
      'Quận 12',
      'Bình Tân',
      'Thăm Trạm kẹt xe',
      'Gò Vấp',
      'Điện lực',
      'Tân Bình',
      'Tân Phú',
      'Bến xe Miền Tây',
      'Quận 8',
      'Khí vận',
      'Quận 6',
      'Chợ Lớn',
      'Công viên Tao Đàn',
      'Bình Thạnh',
      'Cơ hội',
      'Phú Nhuận',
      'Quận 10',
      'Ga Sài Gòn',
      'Thảo Điền',
      'Thủ Thiêm',
      'Cấp nước',
      'Phú Mỹ Hưng',
      'Đi vào Trạm kẹt xe',
      'Hồ Con Rùa',
      'Bùi Viện',
      'Khí vận',
      'Chợ Bến Thành',
      'Sân bay Tân Sơn Nhất',
      'Cơ hội',
      'Đồng Khởi',
      'Thuế nhà giàu',
      'Nguyễn Huệ',
    ];
    expect(BOARD_TILES.map((t) => t.name)).toEqual(expectedNames);

    const expectedGroups: Record<string, [number, number]> = {
      N1: [60, 50],
      N2: [100, 50],
      N3: [140, 100],
      N4: [180, 100],
      N5: [220, 150],
      N6: [260, 150],
      N7: [300, 200],
      N8: [380, 200],
    };
    for (const [id, [price, housePrice]] of Object.entries(expectedGroups)) {
      const cfg = PROPERTY_GROUPS[id as keyof typeof PROPERTY_GROUPS];
      expect(cfg.price).toBe(price);
      expect(cfg.housePrice).toBe(housePrice);
    }

    expect(GAME_RULES.stationPrice).toBe(200);
    expect(GAME_RULES.utilityPrice).toBe(150);
  });

  it('mua đất trống theo đúng giá niêm yết và cập nhật chủ sở hữu', () => {
    const seed = findSeedForRoll((d, dbl) => !dbl && d[0] + d[1] === 3);
    const state = createGame({
      seed,
      players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
    });
    const r1 = applyAction(state, 0, { type: 'roll_dice' });
    expect(r1.ok).toBe(true);
    expect(r1.state.phase).toBe('buy_decision');
    expect(r1.state.pendingBuyTileIndex).toBe(3); // Nhà Bè (60 triệu)

    const r2 = applyAction(r1.state, 0, { type: 'buy_property' });
    expect(r2.ok).toBe(true);
    expect(r2.state.phase).toBe('post_roll');
    expect(r2.state.properties[3].ownerId).toBe(0);
    expect(r2.state.players[0].cash).toBe(1440);
  });

  it('dừng tại ô Đi vào Trạm kẹt xe (ô 30) sẽ vào kẹt xe và không nhận 200 triệu', () => {
    const seed = findSeedForRoll((d, dbl) => !dbl && d[0] + d[1] === 3);
    const state = createGame({
      seed,
      players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
    });
    state.players[0].position = 27;

    const r = applyAction(state, 0, { type: 'roll_dice' });
    expect(r.ok).toBe(true);
    expect(r.state.players[0].position).toBe(10);
    expect(r.state.players[0].inJail).toBe(true);
    expect(r.state.players[0].cash).toBe(1500);
    expect(r.state.extraRollEarned).toBe(false);
  });

  it('không cho xây nhà khi còn ô trong nhóm màu đang thế chấp', () => {
    const state = createGame({
      seed: 1,
      players: [{ name: 'An' }, { name: 'Bình' }],
    });
    state.properties[1].ownerId = 0;
    state.properties[3].ownerId = 0;
    state.properties[3].mortgaged = true;

    expect(applyAction(state, 0, { type: 'build_house', tileIndex: 1 }).ok).toBe(false);
  });

  it('bán cao ốc khi ngân hàng đủ 4 nhà sẽ hoàn 50% giá xây và hạ xuống 4 nhà', () => {
    const state = createGame({
      seed: 1,
      players: [{ name: 'An' }, { name: 'Bình' }],
    });
    state.properties[1].ownerId = 0;
    state.properties[3].ownerId = 0;
    state.properties[1].hasHotel = true;
    state.properties[3].hasHotel = true;
    state.bank.hotels = 10;
    state.bank.houses = 4;

    const r = applyAction(state, 0, { type: 'sell_building', tileIndex: 1 });
    expect(r.ok).toBe(true);
    expect(r.state.properties[1].hasHotel).toBe(false);
    expect(r.state.properties[1].houses).toBe(4);
    expect(r.state.bank.hotels).toBe(11);
    expect(r.state.bank.houses).toBe(0);
    expect(r.state.players[0].cash).toBe(1525);
  });

  it('từ chối đề nghị đổi đất không làm thay đổi tiền hay tài sản và quay lại pha trước', () => {
    const state = createGame({
      seed: 1,
      players: [{ name: 'An' }, { name: 'Bình' }],
    });
    state.properties[1].ownerId = 0;
    state.properties[3].ownerId = 1;

    const proposed = applyAction(state, 0, {
      type: 'propose_trade',
      offer: {
        fromPlayerId: 0,
        toPlayerId: 1,
        offerCash: 50,
        offerTileIndices: [1],
        offerJailCards: 0,
        requestCash: 0,
        requestTileIndices: [3],
        requestJailCards: 0,
      },
    });
    expect(proposed.ok).toBe(true);
    expect(getDecisionPlayerId(proposed.state)).toBe(1);

    const rejected = applyAction(proposed.state, 1, { type: 'reject_trade' });
    expect(rejected.ok).toBe(true);
    expect(rejected.state.phase).toBe('pre_roll');
    expect(rejected.state.properties[1].ownerId).toBe(0);
    expect(rejected.state.properties[3].ownerId).toBe(1);
    expect(rejected.state.players[0].cash).toBe(1500);
  });

  it('đổ đôi 3 lần liên tiếp chắc chắn vào Trạm kẹt xe', () => {
    // Tìm seed có đúng 3 lần đôi liên tiếp không rơi vào ô kẹt xe (30) ở 2 lần đầu
    let chosenSeed = -1;
    for (let seed = 1; seed < 50000; seed += 1) {
      const g = createGame({
        seed,
        players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
      });
      const r1 = rollDice(g.rng);
      const r2 = rollDice(r1.rng);
      const r3 = rollDice(r2.rng);
      if (
        r1.isDouble &&
        r2.isDouble &&
        r3.isDouble &&
        r1.total !== 7 && // ô 7 là Cơ hội
        r1.total !== 2 // ô 2 là Khí vận
      ) {
        chosenSeed = seed;
        break;
      }
    }
    expect(chosenSeed).toBeGreaterThan(0);

    let state = createGame({
      seed: chosenSeed,
      players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    state = applyAction(state, 0, { type: 'roll_dice' }).state;
    if (state.phase === 'buy_decision') {
      state = applyAction(state, 0, { type: 'buy_property' }).state;
    }
    state = applyAction(state, 0, { type: 'roll_dice' }).state;
    if (state.phase === 'buy_decision') {
      state = applyAction(state, 0, { type: 'buy_property' }).state;
    }
    expect(state.players[0].consecutiveDoubles).toBe(2);
    expect(state.players[0].inJail).toBe(false);

    const third = applyAction(state, 0, { type: 'roll_dice' });
    expect(third.ok).toBe(true);
    expect(third.state.players[0].inJail).toBe(true);
    expect(third.state.players[0].position).toBe(10);
    expect(third.state.extraRollEarned).toBe(false);
  });

  it('thẻ Cơ hội về Xuất phát cộng 200 triệu; thẻ vào kẹt xe không cộng 200 triệu', () => {
    const goState = makeGameWithTopCard(4, 3, 'chance_01', 'chance');
    const goRes = applyAction(goState, 0, { type: 'roll_dice' });
    expect(goRes.ok).toBe(true);
    expect(goRes.state.players[0].position).toBe(0);
    expect(goRes.state.players[0].cash).toBe(1700);

    const jailState = makeGameWithTopCard(4, 3, 'chance_11', 'chance');
    const jailRes = applyAction(jailState, 0, { type: 'roll_dice' });
    expect(jailRes.ok).toBe(true);
    expect(jailRes.state.players[0].position).toBe(10);
    expect(jailRes.state.players[0].inJail).toBe(true);
    expect(jailRes.state.players[0].cash).toBe(1500);
  });

  it('thẻ Cơ hội tiện ích gần nhất đổ xúc xắc mới và trả × 10 cho chủ sở hữu', () => {
    const state = makeGameWithTopCard(4, 3, 'chance_07', 'chance');
    state.properties[12].ownerId = 1; // Điện lực
    const beforeRng = state.rng;
    const moveRoll = rollDice(beforeRng);
    const utilityRoll = rollDice(moveRoll.rng);

    const res = applyAction(state, 0, { type: 'roll_dice' });
    expect(res.ok).toBe(true);
    expect(res.state.players[0].position).toBe(12);
    const expectedRent = utilityRoll.total * 10;
    expect(res.state.players[0].cash).toBe(1500 - expectedRent);
    expect(res.state.players[1].cash).toBe(1500 + expectedRent);
  });

  it('thẻ Cơ hội trả mỗi người chơi khác 50 triệu', () => {
    const state = makeGameWithTopCard(4, 3, 'chance_15', 'chance');
    const res = applyAction(state, 0, { type: 'roll_dice' });
    expect(res.ok).toBe(true);
    expect(res.state.players[0].cash).toBe(1350);
    expect(res.state.players[1].cash).toBe(1550);
    expect(res.state.players[2].cash).toBe(1550);
    expect(res.state.players[3].cash).toBe(1550);
  });

  it('thu tiền thuê khi dừng trực tiếp vào ô Thuế nhà giàu (ô 38) trừ 100 triệu', () => {
    const seed = findSeedForRoll((d, dbl) => !dbl && d[0] + d[1] === 3);
    const state = createGame({
      seed,
      players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Chi' }, { name: 'Dũng' }],
    });
    state.players[0].position = 35;

    const res = applyAction(state, 0, { type: 'roll_dice' });
    expect(res.ok).toBe(true);
    expect(res.state.players[0].position).toBe(38);
    expect(res.state.players[0].cash).toBe(1400);
  });
});
