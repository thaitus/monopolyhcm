import { describe, expect, it } from 'vitest';
import {
  applyAction,
  calculateRent,
  canBuildOnTile,
  canDeferCurrentDebt,
  createGame,
  createRngState,
  getActiveCityEventInfo,
  getEffectiveBuildCost,
  getEffectivePurchasePrice,
  getSellBuildingRefund,
  getUpcomingCityEventInfo,
  rollDice,
  validateAction,
  type GameState,
} from '../src/core';
import { chooseAiAction } from '../src/ai';

function makeGame(
  options: { seed?: number; skillsEnabled?: boolean; eventsEnabled?: boolean; tacticsEnabled?: boolean } = {},
): GameState {
  return createGame({
    seed: options.seed ?? 202655,
    skillsEnabled: options.skillsEnabled ?? false,
    eventsEnabled: options.eventsEnabled ?? false,
    tacticsEnabled: options.tacticsEnabled ?? false,
    players: [
      { name: 'Minh Sài Gòn', skillId: 'player_main' },
      { name: 'Cô Sáu Đất Vàng', skillId: 'co_sau' },
      { name: 'Chú Tư Tính Toán', skillId: 'chu_tu' },
      { name: 'Anh Bảy Liều', skillId: 'anh_bay' },
    ],
  });
}

function advanceRounds(state: GameState, targetRound: number): GameState {
  let s = state;
  let guard = 0;
  while (s.round < targetRound && guard < 100) {
    guard += 1;
    const pid = s.players[s.activePlayerIndex].id;
    s.phase = 'post_roll';
    s.extraRollEarned = false;
    const res = applyAction(s, pid, { type: 'end_turn' });
    expect(res.ok).toBe(true);
    s = res.state;
  }
  return s;
}

function findSeedWithRoll(predicate: (dice: [number, number], isDouble: boolean) => boolean): number {
  for (let seed = 1; seed < 50000; seed += 1) {
    const g = createGame({ seed, players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }] });
    const r = rollDice(g.rng);
    if (predicate(r.dice, r.isDouble)) return seed;
  }
  throw new Error('Không tìm thấy seed phù hợp');
}

describe('Đợt 5B: Sự kiện thành phố và Thẻ mưu kế', () => {
  it('tắt sự kiện và thẻ mưu kế thì game chạy y như khi chưa có (không đổi RNG hay pha)', () => {
    const base = createGame({
      seed: 123456,
      players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    const offExplicit = makeGame({ seed: 123456, eventsEnabled: false, tacticsEnabled: false });

    expect(offExplicit.rng).toEqual(base.rng);
    expect(offExplicit.eventsEnabled).toBe(false);
    expect(offExplicit.tacticsEnabled).toBe(false);

    // Chạy qua 10 vòng: không bao giờ phát sinh sự kiện hay tiêu thụ thêm RNG
    const sBase = advanceRounds(base, 11);
    const sOff = advanceRounds(offExplicit, 11);
    expect(sOff.rng).toEqual(sBase.rng);
    expect(sOff.activeCityEvent).toBeNull();
    expect(sOff.upcomingCityEvent).toBeNull();
    expect(sOff.log.some((l) => l.type === 'event')).toBe(false);

    // Khi qua Xuất phát mà tắt thẻ mưu kế -> không vào tactic_choice
    let passGo = makeGame({ seed: findSeedWithRoll((d, dbl) => !dbl && d[0] + d[1] === 5), tacticsEnabled: false });
    passGo.players[0].position = 37;
    passGo.decks.fate = ['fate_01', ...passGo.decks.fate.filter((id) => id !== 'fate_01')];
    const rolled = applyAction(passGo, 0, { type: 'roll_dice' });
    expect(rolled.ok).toBe(true);
    expect(rolled.state.log.some((l) => l.type === 'move' && l.amount === 200)).toBe(true);
    expect(rolled.state.pendingTacticOffer).toBeNull();
    expect(rolled.state.phase).not.toBe('tactic_choice');
  });

  it('sự kiện thành phố báo trước 1 vòng, chạy đúng 2 vòng, không chồng nhau và lặp lại theo seed', () => {
    const s1 = advanceRounds(makeGame({ seed: 4242, eventsEnabled: true }), 4);
    const s2 = advanceRounds(makeGame({ seed: 4242, eventsEnabled: true }), 4);

    // Vòng 4: báo trước cho Vòng 5
    expect(getActiveCityEventInfo(s1)).toBeNull();
    const up1 = getUpcomingCityEventInfo(s1);
    const up2 = getUpcomingCityEventInfo(s2);
    expect(up1).not.toBeNull();
    expect(up1).toEqual(up2);
    expect(up1!.startRound).toBe(5);
    expect(up1!.endRound).toBe(6);

    // Vòng 5: bắt đầu, còn 2 vòng
    const r5 = advanceRounds(s1, 5);
    expect(getUpcomingCityEventInfo(r5)).toBeNull();
    const act5 = getActiveCityEventInfo(r5);
    expect(act5).not.toBeNull();
    expect(act5!.eventId).toBe(up1!.eventId);
    expect(act5!.remainingRounds).toBe(2);

    // Vòng 6: vẫn đang chạy, còn 1 vòng
    const r6 = advanceRounds(r5, 6);
    const act6 = getActiveCityEventInfo(r6);
    expect(act6?.eventId).toBe(up1!.eventId);
    expect(act6?.remainingRounds).toBe(1);

    // Vòng 7: kết thúc, chưa có sự kiện mới
    const r7 = advanceRounds(r6, 7);
    expect(getActiveCityEventInfo(r7)).toBeNull();
    expect(getUpcomingCityEventInfo(r7)).toBeNull();

    // Vòng 9: báo trước sự kiện thứ 2 (bắt đầu Vòng 10)
    const r9 = advanceRounds(r7, 9);
    expect(getActiveCityEventInfo(r9)).toBeNull();
    const up9 = getUpcomingCityEventInfo(r9);
    expect(up9).not.toBeNull();
    expect(up9!.startRound).toBe(10);
    expect(up9!.endRound).toBe(11);
    expect(up9!.eventId).not.toBe(up1!.eventId);
  });

  it('áp dụng chính xác hiệu ứng của từng loại sự kiện thành phố', () => {
    const state = makeGame({ eventsEnabled: true });
    state.properties[1].ownerId = 1; // N1 Củ Chi (rent 4, đủ nhóm 8)
    state.properties[3].ownerId = 1; // N1 Nhà Bè
    state.properties[5].ownerId = 1; // Bến xe Miền Đông (25)
    state.properties[21].ownerId = 1; // N5 Bình Thạnh (20)
    state.properties[37].ownerId = 1; // N8 Đồng Khởi (45)

    // 1. Ngập đường nhóm N1: giảm 50% tiền thuê
    state.activeCityEvent = { eventId: 'flood', targetGroup: 'N1', startRound: 1, endRound: 2 };
    expect(calculateRent(state, 1, 7, { payerId: 0 })).toBe(4); // 8 * 0.5
    expect(calculateRent(state, 37, 7, { payerId: 0 })).toBe(45); // Không ảnh hưởng N8

    // 2. Sốt đất: giá xây +30%, bán nhà vẫn 50% giá gốc
    state.activeCityEvent = { eventId: 'land_fever', targetGroup: null, startRound: 1, endRound: 2 };
    expect(getEffectiveBuildCost(state, 0, 1)).toBe(65); // 50 * 1.3
    expect(getSellBuildingRefund(1)).toBe(25); // 50 * 0.5

    // 3. Mở tuyến Metro: thuê bến/ga/sân bay ×2
    state.activeCityEvent = { eventId: 'metro_open', targetGroup: null, startRound: 1, endRound: 2 };
    expect(calculateRent(state, 5, 7, { payerId: 0 })).toBe(50);

    // 4. Lễ hội đường hoa: N7/N8 +50% thuê
    state.activeCityEvent = { eventId: 'flower_festival', targetGroup: null, startRound: 1, endRound: 2 };
    expect(calculateRent(state, 37, 7, { payerId: 0 })).toBe(68); // round(45 * 1.5) = 68

    // 5. Cao điểm du lịch: N5/N6 +35% thuê
    state.activeCityEvent = { eventId: 'tourism_boom', targetGroup: null, startRound: 1, endRound: 2 };
    expect(calculateRent(state, 21, 7, { payerId: 0 })).toBe(27); // round(20 * 1.35) = 27

    // 6. Khuyến mãi phố đêm: giảm 15% mua đất trống (tối đa 50 tr)
    state.activeCityEvent = { eventId: 'night_market', targetGroup: null, startRound: 1, endRound: 2 };
    expect(getEffectivePurchasePrice(state, 0, 5).finalPrice).toBe(170); // 200 - 30
    expect(getEffectivePurchasePrice(state, 0, 39).discount).toBe(50); // 380 * 0.15 = 57 -> trần 50
  });

  it('thẻ mưu kế: qua Xuất phát mở hòm kiểu CS2 (1 lá trúng định trước bằng RNG), tối đa 3 thẻ (phải đổi hoặc bỏ qua khi đầy)', () => {
    const seed = findSeedWithRoll((d, dbl) => !dbl && d[0] + d[1] === 5);
    let state = makeGame({ seed, tacticsEnabled: true });
    state.players[0].position = 37; // +5 -> #2 Khí vận (qua Xuất phát)
    state.decks.fate = ['fate_02', ...state.decks.fate.filter((id) => id !== 'fate_02')];
    const rolled = applyAction(state, 0, { type: 'roll_dice' });
    expect(rolled.ok).toBe(true);
    state = rolled.state;
    expect(state.phase).toBe('tactic_choice');
    const wonCard = state.pendingTacticOffer?.wonCardId;
    expect(wonCard).toBeDefined();
    expect(state.pendingTacticOffer?.options).toEqual([wonCard]);

    const picked = applyAction(state, 0, { type: 'pick_tactic_card', cardId: wonCard! });
    expect(picked.ok).toBe(true);
    expect(picked.state.players[0].tacticCards).toEqual([wonCard]);
    expect(picked.state.phase).toBe('post_roll');

    // Khi đầy 3 thẻ: không có replaceIndex phải bị chặn, có replaceIndex thì đổi đúng thẻ
    state = picked.state;
    state.players[0].tacticCards = ['half_rent', 'step_adjust', 'defer_debt'];
    state.pendingTacticOffer = { playerId: 0, options: ['free_rent'], wonCardId: 'free_rent' };
    state.phase = 'tactic_choice';
    expect(applyAction(state, 0, { type: 'pick_tactic_card', cardId: 'free_rent' }).ok).toBe(false);

    const replaced = applyAction(state, 0, {
      type: 'pick_tactic_card',
      cardId: 'free_rent',
      replaceIndex: 2,
    });
    expect(replaced.ok).toBe(true);
    expect(replaced.state.players[0].tacticCards).toEqual(['half_rent', 'step_adjust', 'free_rent']);
  });

  it('thẻ ±1 bước: dừng sau khi đổ xúc xắc, trước khi quân cờ di chuyển', () => {
    const seed = findSeedWithRoll((d, dbl) => !dbl && d[0] + d[1] === 5);
    let state = makeGame({ seed, tacticsEnabled: true });
    state.players[0].tacticCards = ['step_adjust'];
    state.players[0].position = 0;

    const rolled = applyAction(state, 0, { type: 'roll_dice' });
    expect(rolled.ok).toBe(true);
    state = rolled.state;
    expect(state.phase).toBe('step_adjust');
    // Quân cờ CHƯA di chuyển!
    expect(state.players[0].position).toBe(0);

    // Chỉnh +1 bước -> đi 6 bước đến #6 Hóc Môn và tiêu thụ thẻ
    const moved = applyAction(state, 0, { type: 'choose_step_adjust', delta: 1 });
    expect(moved.ok).toBe(true);
    expect(moved.state.players[0].position).toBe(6);
    expect(moved.state.players[0].tacticCards).toEqual([]);
    expect(moved.state.phase).toBe('buy_decision');

    // Chọn 0 bước thì giữ nguyên thẻ
    let state2 = makeGame({ seed, tacticsEnabled: true });
    state2.players[0].tacticCards = ['step_adjust'];
    state2 = applyAction(state2, 0, { type: 'roll_dice' }).state;
    const kept = applyAction(state2, 0, { type: 'choose_step_adjust', delta: 0 });
    expect(kept.ok).toBe(true);
    expect(kept.state.players[0].position).toBe(5);
    expect(kept.state.players[0].tacticCards).toEqual(['step_adjust']);
  });

  it('thẻ giảm nửa tiền thuê: giảm 50% khi dùng, giữ thẻ khi trả đủ', () => {
    const seed = findSeedWithRoll((d, dbl) => !dbl && d[0] + d[1] === 3);
    let state = makeGame({ seed, tacticsEnabled: true });
    state.properties[37].ownerId = 1;
    state.properties[39].ownerId = 1;
    state.properties[37].houses = 2; // 550 tr
    state.players[0].position = 34;
    state.players[0].tacticCards = ['half_rent'];

    const rolled = applyAction(state, 0, { type: 'roll_dice' });
    expect(rolled.ok).toBe(true);
    state = rolled.state;
    expect(state.phase).toBe('rent_decision');
    expect(state.pendingRentDecision?.fullRent).toBe(550);
    expect(state.pendingRentDecision?.halfRent).toBe(275);

    const used = applyAction(state, 0, { type: 'use_tactic_half_rent' });
    expect(used.ok).toBe(true);
    expect(used.state.players[0].cash).toBe(1500 - 275);
    expect(used.state.players[1].cash).toBe(1500 + 275);
    expect(used.state.players[0].tacticCards).toEqual([]);
  });

  it('thẻ hoãn nợ 2 vòng: khóa mua đất & xây nhà, chỉ 1 khoản, hết hạn không trả được thì phá sản', () => {
    let state = makeGame({ tacticsEnabled: true });
    state.round = 3;
    state.players[0].tacticCards = ['defer_debt', 'defer_debt'];
    state.players[0].cash = 50;
    state.properties[1].ownerId = 0;
    state.properties[3].ownerId = 0;
    state.pendingDebts = [{ debtorId: 0, creditorId: 1, amount: 200, reason: 'Thuê thử' }];
    state.phase = 'debt';
    state.debtResumePhase = 'post_roll';
    state.debtResumePlayerIndex = 0;

    expect(canDeferCurrentDebt(state, 0)).toBe(true);
    const deferred = applyAction(state, 0, { type: 'use_tactic_defer_debt' });
    expect(deferred.ok).toBe(true);
    state = deferred.state;
    expect(state.players[0].deferredDebt).toEqual({
      amount: 200,
      creditorId: 1,
      reason: 'Thuê thử',
      dueRound: 5, // 3 + 2
    });
    expect(state.players[0].tacticCards).toEqual(['defer_debt']);

    // Không được hoãn khoản thứ 2 khi đang có khoản nợ hoãn
    state.pendingDebts = [{ debtorId: 0, creditorId: 1, amount: 100, reason: 'Nợ 2' }];
    state.phase = 'debt';
    expect(canDeferCurrentDebt(state, 0)).toBe(false);
    state.pendingDebts = [];

    // Đang có nợ hoãn: khóa xây nhà, khóa mua đất, khóa đấu giá
    state.phase = 'pre_roll';
    expect(canBuildOnTile(state, 0, 1).ok).toBe(false);
    state.phase = 'buy_decision';
    state.pendingBuyTileIndex = 5;
    expect(validateAction(state, 0, { type: 'buy_property' }).ok).toBe(false);

    // Chuyển đến hết vòng 4 -> sang vòng 5 lượt của người chơi 0 với chỉ 50 tr -> PHÁ SẢN!
    state.round = 4;
    state.activePlayerIndex = 3;
    state.phase = 'post_roll';
    const expired = applyAction(state, 3, { type: 'end_turn' });
    expect(expired.ok).toBe(true);
    expect(expired.state.round).toBe(5);
    expect(expired.state.players[0].bankrupt).toBe(true);
    expect(expired.state.players[0].bankruptTo).toBe(1);
    expect(expired.state.properties[1].ownerId).toBe(1);
    expect(expired.state.properties[3].ownerId).toBe(1);
  });

  it('AI mức Khó biết dùng thẻ mưu kế đúng lúc (chọn giảm nửa thuê khi thuê lớn)', () => {
    const state = makeGame({ tacticsEnabled: true });
    state.players[0].tacticCards = ['half_rent'];
    state.phase = 'rent_decision';
    state.pendingRentDecision = {
      payerId: 0,
      ownerId: 1,
      tileIndex: 37,
      fullRent: 550,
      halfRent: 275,
      reason: 'Tiền thuê Đồng Khởi',
    };
    const dBig = chooseAiAction(
      state,
      0,
      { personality: 'chu_tu', difficulty: 'hard' },
      createRngState(101),
    );
    expect(dBig.action.type).toBe('use_tactic_half_rent');

    // Tiền thuê nhỏ 20 tr -> AI Khó giữ thẻ lại!
    state.pendingRentDecision.fullRent = 20;
    state.pendingRentDecision.halfRent = 10;
    const dSmall = chooseAiAction(
      state,
      0,
      { personality: 'chu_tu', difficulty: 'hard' },
      createRngState(101),
    );
    expect(dSmall.action.type).toBe('pay_rent_full');
  });
});
