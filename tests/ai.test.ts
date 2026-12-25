import { describe, expect, it } from 'vitest';
import {
  AI_DIALOGUES,
  AI_DIFFICULTIES,
  AI_PERSONALITY_IDS,
  AI_PROFILES,
  TILE_LANDING_PROBABILITIES,
  type AiDialogueTrigger,
} from '../src/data';
import {
  applyAction,
  createGame,
  createRngState,
  getDecisionPlayerId,
  validateAction,
} from '../src/core';
import {
  chooseAiAction,
  computeReserveCash,
  detectDialogueTrigger,
  estimateDangerRentAhead,
  evaluateTileValue,
  evaluateTradeNetValue,
  pickAiDialogue,
} from '../src/ai';

describe('AI và 3 tính cách (Giai đoạn 3)', () => {
  it('xác suất dừng 40 ô cộng lại xấp xỉ 1 và ô 30 (đi kẹt xe) bằng 0', () => {
    expect(TILE_LANDING_PROBABILITIES).toHaveLength(40);
    expect(TILE_LANDING_PROBABILITIES[30]).toBe(0);
    expect(TILE_LANDING_PROBABILITIES[10]).toBeGreaterThan(0.05);
    const sum = TILE_LANDING_PROBABILITIES.reduce((a, b) => a + b, 0);
    expect(sum).toBeGreaterThan(0.99);
    expect(sum).toBeLessThan(1.01);
  });

  it('3 tính cách có định giá và quỹ dự phòng khác biệt rõ rệt', () => {
    const state = createGame({
      seed: 123,
      players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    const normal = AI_DIFFICULTIES.normal;

    // Cô Sáu định giá mảnh hoàn tất nhóm màu (Nhà Bè khi đã có Củ Chi) cao hơn Chú Tư
    state.properties[1].ownerId = 0; // Củ Chi (N1)
    const coSauVal = evaluateTileValue(state, 0, 3, AI_PROFILES.co_sau, normal);
    const chuTuVal = evaluateTileValue(state, 0, 3, AI_PROFILES.chu_tu, normal);
    expect(coSauVal.completesOwnMonopoly).toBe(true);
    expect(coSauVal.estimatedValue).toBeGreaterThan(chuTuVal.estimatedValue);

    // Chú Tư ưu tiên bến xe hơn Cô Sáu
    const chuTuStation = evaluateTileValue(state, 0, 5, AI_PROFILES.chu_tu, normal);
    const coSauStation = evaluateTileValue(state, 0, 5, AI_PROFILES.co_sau, normal);
    expect(chuTuStation.estimatedValue).toBeGreaterThan(coSauStation.estimatedValue);

    // Quỹ dự phòng: Chú Tư > Cô Sáu > Anh Bảy
    const rChuTu = computeReserveCash(state, 0, AI_PROFILES.chu_tu, normal);
    const rCoSau = computeReserveCash(state, 0, AI_PROFILES.co_sau, normal);
    const rAnhBay = computeReserveCash(state, 0, AI_PROFILES.anh_bay, normal);
    expect(rChuTu).toBeGreaterThan(rCoSau);
    expect(rCoSau).toBeGreaterThan(rAnhBay);
  });

  it('ước lượng rủi ro tiền thuê nguy hiểm phía trước tăng khi đối thủ có nhà cao', () => {
    const state = createGame({
      seed: 42,
      players: [{ name: 'AI' }, { name: 'Đối thủ' }, { name: 'C' }, { name: 'D' }],
    });
    state.players[0].position = 2;
    state.properties[6].ownerId = 1;
    state.properties[8].ownerId = 1;
    state.properties[9].ownerId = 1;
    const baseDanger = estimateDangerRentAhead(state, 0, 12);

    state.properties[6].houses = 4;
    state.properties[8].houses = 4;
    state.properties[9].houses = 4;
    const highDanger = estimateDangerRentAhead(state, 0, 12);

    expect(highDanger.maxRentAhead).toBeGreaterThan(baseDanger.maxRentAhead);
    expect(highDanger.expectedRentNextRoll).toBeGreaterThan(baseDanger.expectedRentNextRoll);
  });

  it('không gian lận: đổi RNG ván đấu và thứ tự thẻ úp không làm đổi quyết định AI', () => {
    const stateA = createGame({
      seed: 1001,
      players: [{ name: 'AI' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    stateA.phase = 'buy_decision';
    stateA.pendingBuyTileIndex = 19; // Chợ Lớn

    const stateB = createGame({
      seed: 999999,
      players: [{ name: 'AI' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    stateB.phase = 'buy_decision';
    stateB.pendingBuyTileIndex = 19;
    // Xáo ngược cả 2 bộ thẻ úp
    stateB.decks.chance.reverse();
    stateB.decks.fate.reverse();

    const aiRng = createRngState(55555);
    const resA = chooseAiAction(stateA, 0, { personality: 'chu_tu', difficulty: 'hard' }, aiRng);
    const resB = chooseAiAction(stateB, 0, { personality: 'chu_tu', difficulty: 'hard' }, aiRng);

    expect(resA.action).toEqual(resB.action);
  });

  it('mức Khó ở lại Trạm kẹt xe khi cuối ván phía trước có nhóm đất nguy hiểm; mức Dễ không dùng chiến thuật này', () => {
    const state = createGame({
      seed: 77,
      players: [{ name: 'AI' }, { name: 'Boss' }, { name: 'C' }, { name: 'D' }],
    });
    // Đánh dấu phần lớn đất đã có chủ để vào cuối ván
    for (const [idxStr, prop] of Object.entries(state.properties)) {
      prop.ownerId = Number(idxStr) % 2 === 0 ? 1 : 2;
    }
    state.properties[11].ownerId = 1;
    state.properties[13].ownerId = 1;
    state.properties[14].ownerId = 1;
    state.properties[11].hasHotel = true;
    state.properties[13].hasHotel = true;
    state.properties[14].hasHotel = true;

    state.players[0].inJail = true;
    state.players[0].position = 10;
    state.players[0].cash = 1000;
    state.players[0].jailFreeCards = ['chance'];

    const hardRes = chooseAiAction(
      state,
      0,
      { personality: 'chu_tu', difficulty: 'hard' },
      createRngState(10),
    );
    expect(hardRes.action.type).toBe('roll_dice');

    const easyRes = chooseAiAction(
      state,
      0,
      { personality: 'chu_tu', difficulty: 'easy' },
      createRngState(10),
    );
    expect(easyRes.action.type).toBe('use_jail_card');
  });

  it('Anh Bảy Liều sẵn sàng thế chấp đất lẻ để gom tiền xây nhà trên nhóm đã đủ', () => {
    const state = createGame({
      seed: 88,
      players: [{ name: 'Anh Bảy' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    state.phase = 'post_roll';
    state.extraRollEarned = false;
    state.players[0].cash = 70; // không đủ 100 để xây N3
    state.properties[11].ownerId = 0; // N3
    state.properties[13].ownerId = 0; // N3
    state.properties[14].ownerId = 0; // N3
    state.properties[1].ownerId = 0; // Đất lẻ Củ Chi

    const bayRes = chooseAiAction(
      state,
      0,
      { personality: 'anh_bay', difficulty: 'normal' },
      createRngState(1),
    );
    expect(bayRes.action).toEqual({ type: 'mortgage_property', tileIndex: 1 });

    const chuTuRes = chooseAiAction(
      state,
      0,
      { personality: 'chu_tu', difficulty: 'normal' },
      createRngState(1),
    );
    expect(chuTuRes.action.type).toBe('end_turn');
  });

  it('AI xử lý nợ bằng cách thế chấp thay vì phá sản vội vàng', () => {
    const state = createGame({
      seed: 19,
      players: [{ name: 'AI' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    state.phase = 'debt';
    state.pendingDebts = [{ debtorId: 0, creditorId: 1, amount: 150, reason: 'Tiền thuê' }];
    state.players[0].cash = 50;
    state.properties[39].ownerId = 0; // Nguyễn Huệ, thế chấp được 190 triệu

    const res = chooseAiAction(
      state,
      0,
      { personality: 'co_sau', difficulty: 'normal' },
      createRngState(3),
    );
    expect(res.action).toEqual({ type: 'mortgage_property', tileIndex: 39 });
    expect(validateAction(state, 0, res.action).ok).toBe(true);

    const afterMort = applyAction(state, 0, res.action).state;
    const payRes = chooseAiAction(
      afterMort,
      0,
      { personality: 'co_sau', difficulty: 'normal' },
      res.rng,
    );
    expect(payRes.action.type).toBe('pay_debt');
  });

  it('AI định giá giao dịch công bằng: nhận kèo lời và từ chối kèo lỗ nặng', () => {
    const state = createGame({
      seed: 12,
      players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }],
    });
    state.properties[39].ownerId = 1; // Nguyễn Huệ (380 tr)
    state.properties[1].ownerId = 0; // Củ Chi (60 tr)

    const badOffer = {
      fromPlayerId: 0,
      toPlayerId: 1,
      offerCash: 0,
      offerTileIndices: [1],
      offerJailCards: 0,
      requestCash: 0,
      requestTileIndices: [39],
      requestJailCards: 0,
    };
    const badEval = evaluateTradeNetValue(
      state,
      1,
      badOffer,
      AI_PROFILES.chu_tu,
      AI_DIFFICULTIES.hard,
    );
    expect(badEval.netValue).toBeLessThan(0);

    const goodOffer = {
      fromPlayerId: 0,
      toPlayerId: 1,
      offerCash: 550,
      offerTileIndices: [],
      offerJailCards: 0,
      requestCash: 0,
      requestTileIndices: [1],
      requestJailCards: 0,
    };
    state.properties[1].ownerId = 1;
    state.players[0].cash = 1000;
    state.phase = 'trade_response';
    state.pendingTrade = { offer: goodOffer, resumePhase: 'post_roll' };

    const acceptDecision = chooseAiAction(
      state,
      1,
      { personality: 'chu_tu', difficulty: 'hard' },
      createRngState(9),
    );
    expect(acceptDecision.action.type).toBe('accept_trade');
  });

  it('câu thoại miền Nam đủ cho 3 tính cách và chọn tất định theo seed', () => {
    const triggers: AiDialogueTrigger[] = [
      'roll',
      'buy',
      'decline',
      'auction_bid',
      'auction_win',
      'build',
      'mortgage',
      'rent_paid',
      'rent_received',
      'jail_stay',
      'jail_leave',
      'trade_propose',
      'trade_accept',
      'trade_reject',
      'bankrupt',
      'win',
    ];

    for (const personality of AI_PERSONALITY_IDS) {
      for (const trigger of triggers) {
        const pool = AI_DIALOGUES[personality][trigger];
        expect(pool.length, `${personality}:${trigger}`).toBeGreaterThan(0);
        expect(pool[0].text.length).toBeGreaterThan(3);
      }
    }

    const r1 = pickAiDialogue('co_sau', 'buy', createRngState(12345));
    const r2 = pickAiDialogue('co_sau', 'buy', createRngState(12345));
    expect(r1.line).toEqual(r2.line);

    const prevState = createGame({
      seed: 1,
      players: [{ name: 'AI' }, { name: 'B' }],
    });
    const nextState = createGame({
      seed: 1,
      players: [{ name: 'AI' }, { name: 'B' }],
    });
    expect(getDecisionPlayerId(prevState)).toBe(0);
    expect(detectDialogueTrigger({ type: 'buy_property' }, prevState, nextState, 0)).toBe('buy');
  });
});
