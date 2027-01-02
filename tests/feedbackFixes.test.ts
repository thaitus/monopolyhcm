import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createGame,
  createRngState,
  rollDice,
  type GameState,
} from '../src/core';
import { evaluateAiTradeFeedback, pickAiDialogue } from '../src/ai';
import {
  computeAuctionBidValidation,
  getShortTileName,
  shouldAutoCloseCardOnTurnChange,
} from '../src/ui/dialogModels';
import { BOARD_TILES } from '../src/data';

describe('Kiểm thử đợt sửa lỗi theo docs/FEEDBACK.md', () => {
  it('mục 1: computeAuctionBidValidation kiểm tra tại chỗ cho ô nhập giá đấu (không cần re-render innerHTML)', () => {
    // Giá hợp lệ
    expect(computeAuctionBidValidation(10, 100, 500, 120)).toEqual({
      bid: 120,
      valid: true,
      priceDiff: 20,
      cashAfter: 380,
      errorText: null,
    });
    // Thấp hơn tối thiểu
    const low = computeAuctionBidValidation(50, 100, 500, 40);
    expect(low.valid).toBe(false);
    expect(low.errorText).toContain('tối thiểu là 50 tr');
    // Vượt tiền mặt
    const high = computeAuctionBidValidation(50, 100, 200, 250);
    expect(high.valid).toBe(false);
    expect(high.errorText).toContain('vượt quá tiền mặt');
    // Không đủ mức tối thiểu
    const broke = computeAuctionBidValidation(50, 100, 20, 20);
    expect(broke.valid).toBe(false);
    expect(broke.errorText).toContain('không đủ mức tối thiểu');
  });

  it('mục 3: qua Xuất phát phải chọn thẻ mưu kế TRƯỚC khi xử lý ô dừng (có thể dùng ngay thẻ vừa chọn)', () => {
    // Tìm seed sao cho đổ ra tổng 7 (không đôi) và hòm CS2 qua Xuất phát ra thẻ 'half_rent'
    let seed = 1;
    let rolledState: GameState | null = null;
    for (let s = 1; s < 50000; s += 1) {
      const candidate = createGame({
        seed: s,
        tacticsEnabled: true,
        players: [
          { name: 'Minh', skillId: 'player_main' },
          { name: 'Cô Sáu', skillId: 'co_sau' },
          { name: 'Chú Tư', skillId: 'chu_tu' },
          { name: 'Anh Bảy', skillId: 'anh_bay' },
        ],
      });
      const r = rollDice(candidate.rng);
      if (r.isDouble || r.dice[0] + r.dice[1] !== 7) continue;
      candidate.players[0].position = 38;
      candidate.properties[5].ownerId = 1;
      candidate.properties[15].ownerId = 1; // 2 trạm -> thuê 50 tr
      const res = applyAction(candidate, 0, { type: 'roll_dice' });
      if (res.ok && res.state.phase === 'tactic_choice' && res.state.pendingTacticOffer?.wonCardId === 'half_rent') {
        seed = s;
        rolledState = res.state;
        break;
      }
    }
    expect(rolledState).not.toBeNull();
    expect(seed).toBeGreaterThan(0);
    let state: GameState = rolledState!;

    // PHẢI vào tactic_choice TRƯỚC khi trừ tiền thuê ở #5 Bến xe Miền Đông!
    expect(state.phase).toBe('tactic_choice');
    expect(state.players[0].position).toBe(5);
    expect(state.players[0].cash).toBe(1700); // Đã nhận +200 qua Xuất phát, CHƯA bị trừ thuê!
    expect(state.players[1].cash).toBe(1500);

    // Nhận ngay thẻ Giảm nửa tiền thuê từ hòm -> ngay lập tức xử lý ô #5 và vào rent_decision!
    const picked = applyAction(state, 0, { type: 'pick_tactic_card', cardId: 'half_rent' });
    expect(picked.ok).toBe(true);
    state = picked.state;
    expect(state.phase).toBe('rent_decision');
    expect(state.pendingRentDecision?.fullRent).toBe(50);
    expect(state.pendingRentDecision?.halfRent).toBe(25);

    // Dùng luôn thẻ vừa nhận khi qua Xuất phát!
    const paidHalf = applyAction(state, 0, { type: 'use_tactic_half_rent' });
    expect(paidHalf.ok).toBe(true);
    expect(paidHalf.state.players[0].cash).toBe(1675);
    expect(paidHalf.state.players[1].cash).toBe(1525);
  });

  it('mục 5: evaluateAiTradeFeedback trả rõ mức "gần được" hoặc "còn xa"', () => {
    const state = createGame({
      seed: 1,
      players: [
        { name: 'Minh' },
        { name: 'Cô Sáu' },
      ],
    });
    state.properties[5].ownerId = 1; // Bến xe Miền Đông (200 tr)

    // Đề nghị rất thấp (20 tr lấy ô 200 tr) -> "far"
    const farFb = evaluateAiTradeFeedback(
      state,
      1,
      {
        fromPlayerId: 0,
        toPlayerId: 1,
        offerCash: 20,
        offerTileIndices: [],
        offerJailCards: 0,
        requestCash: 0,
        requestTileIndices: [5],
        requestJailCards: 0,
      },
      { personality: 'co_sau', difficulty: 'normal' },
    );
    expect(farFb.accepted).toBe(false);
    expect(farFb.closeness).toBe('far');
    expect(farFb.hint).toContain('Còn xa');
    expect(farFb.hint).not.toMatch(/\d/);

    // Đề nghị gần sát ngưỡng định giá -> "close" hoặc "accepted" (không được lộ con số tiền còn thiếu!)
    const closeFb = evaluateAiTradeFeedback(
      state,
      1,
      {
        fromPlayerId: 0,
        toPlayerId: 1,
        offerCash: 165,
        offerTileIndices: [],
        offerJailCards: 0,
        requestCash: 0,
        requestTileIndices: [5],
        requestJailCards: 0,
      },
      { personality: 'co_sau', difficulty: 'normal' },
    );
    expect(['close', 'accepted']).toContain(closeFb.closeness);
    if (!closeFb.accepted) {
      expect(closeFb.hint).not.toMatch(/\d/);
    }
  });

  it('mục 5b: đề nghị 20 tr lấy Quận 12 (giá 100 tr) phải báo "còn xa" ở cả mức Thường và Khó', () => {
    const state = createGame({
      seed: 1,
      players: [
        { name: 'Minh' },
        { name: 'Cô Sáu' },
      ],
    });
    state.properties[8].ownerId = 1; // Quận 12 (100 tr)

    const offer = {
      fromPlayerId: 0,
      toPlayerId: 1,
      offerCash: 20,
      offerTileIndices: [],
      offerJailCards: 0,
      requestCash: 0,
      requestTileIndices: [8],
      requestJailCards: 0,
    };

    for (const difficulty of ['normal', 'hard'] as const) {
      const fb = evaluateAiTradeFeedback(state, 1, offer, {
        personality: 'co_sau',
        difficulty,
      });
      expect(fb.accepted).toBe(false);
      expect(fb.closeness).toBe('far');
      expect(fb.hint).toContain('Còn xa');
      expect(fb.hint).not.toMatch(/\d/);
    }
  });

  it('mục 5c: chỉ báo "gần được" khi đề nghị đạt >= 85% ngưỡng AI đồng ý, dưới 85% là "còn xa"', () => {
    const state = createGame({
      seed: 1,
      players: [
        { name: 'Minh' },
        { name: 'Cô Sáu' },
      ],
    });
    state.properties[8].ownerId = 1; // Quận 12 (100 tr)
    state.players[0].cash = 1400; // Minh không dẫn đầu để kiểm tra đúng ngưỡng giá trị ở cả Thường & Khó
    state.players[1].cash = 1500;

    const makeOffer = (offerCash: number) => ({
      fromPlayerId: 0,
      toPlayerId: 1,
      offerCash,
      offerTileIndices: [],
      offerJailCards: 0,
      requestCash: 0,
      requestTileIndices: [8],
      requestJailCards: 0,
    });

    for (const difficulty of ['normal', 'hard'] as const) {
      let acceptCash = -1;
      for (let cash = 1; cash <= 400; cash += 1) {
        if (
          evaluateAiTradeFeedback(state, 1, makeOffer(cash), {
            personality: 'co_sau',
            difficulty,
          }).accepted
        ) {
          acceptCash = cash;
          break;
        }
      }
      expect(acceptCash).toBeGreaterThan(20);

      // Dưới 85% ngưỡng đồng ý -> "far"
      const belowCash = Math.floor(acceptCash * 0.85) - 2;
      const belowFb = evaluateAiTradeFeedback(state, 1, makeOffer(belowCash), {
        personality: 'co_sau',
        difficulty,
      });
      expect(belowFb.accepted).toBe(false);
      expect(belowFb.closeness).toBe('far');
      expect(belowFb.hint).not.toMatch(/\d/);

      // Đạt ít nhất 85% ngưỡng đồng ý (và vẫn chưa đủ để đồng ý) -> "close"
      const closeCash = Math.min(acceptCash - 1, Math.ceil(acceptCash * 0.85) + 1);
      const closeFb = evaluateAiTradeFeedback(state, 1, makeOffer(closeCash), {
        personality: 'co_sau',
        difficulty,
      });
      expect(closeFb.accepted).toBe(false);
      expect(closeFb.closeness).toBe('close');
      expect(closeFb.hint).not.toMatch(/\d/);
    }
  });

  it('mục 5d: AI không chịu bán vì sợ đối thủ đủ nhóm thì không gợi ý thêm tiền', () => {
    const state = createGame({
      seed: 1,
      players: [
        { name: 'Minh' },
        { name: 'Cô Sáu' },
      ],
    });
    // Minh đang giữ Củ Chi (#1), muốn mua nốt Nhà Bè (#3) để đủ nhóm màu N1
    state.properties[1].ownerId = 0;
    state.properties[3].ownerId = 1;
    state.players[0].cash = 1400;
    state.players[1].cash = 1500;

    // Kiểm tra cả đề nghị thấp (còn xa) và đề nghị cao sát ngưỡng (gần được)
    for (const difficulty of ['normal', 'hard'] as const) {
      let acceptCash = 300;
      for (let cash = 1; cash <= 600; cash += 1) {
        const res = evaluateAiTradeFeedback(
          state,
          1,
          {
            fromPlayerId: 0,
            toPlayerId: 1,
            offerCash: cash,
            offerTileIndices: [],
            offerJailCards: 0,
            requestCash: 0,
            requestTileIndices: [3],
            requestJailCards: 0,
          },
          { personality: 'co_sau', difficulty },
        );
        if (res.accepted) {
          acceptCash = cash;
          break;
        }
      }

      const samples = [20, Math.max(20, acceptCash - 1)];
      for (const cash of samples) {
        const fb = evaluateAiTradeFeedback(
          state,
          1,
          {
            fromPlayerId: 0,
            toPlayerId: 1,
            offerCash: cash,
            offerTileIndices: [],
            offerJailCards: 0,
            requestCash: 0,
            requestTileIndices: [3],
            requestJailCards: 0,
          },
          { personality: 'co_sau', difficulty },
        );
        expect(fb.accepted).toBe(false);
        expect(fb.hint).toContain('đủ nhóm màu');
        expect(fb.hint).not.toMatch(/tiền|nhích|tăng/i);
        expect(fb.hint).not.toMatch(/\d/);
      }
    }
  });

  it('mục 6: getShortTileName trả tên ngắn gọn, không rỗng cho toàn bộ 28 ô mua được', () => {
    const purchasables = BOARD_TILES.filter(
      (t) => t.kind === 'property' || t.kind === 'station' || t.kind === 'utility',
    );
    expect(purchasables).toHaveLength(28);
    for (const t of purchasables) {
      const short = getShortTileName(t.index);
      expect(short.length).toBeGreaterThan(0);
      expect(short.length).toBeLessThanOrEqual(11);
    }
  });

  it('mục 7b: thẻ Cơ hội/Khí vận tự đóng khi sang lượt mới mà không rút thẻ mới', () => {
    expect(shouldAutoCloseCardOnTurnChange(3, 4, false)).toBe(true);
    expect(shouldAutoCloseCardOnTurnChange(3, 4, true)).toBe(false);
    expect(shouldAutoCloseCardOnTurnChange(3, 3, false)).toBe(false);
  });

  it('mục 9: Minh Sài Gòn nói thoại phá sản của Minh, không bao giờ nói thoại Cô Sáu', () => {
    const minhLine = pickAiDialogue('co_sau', 'bankrupt', createRngState(7), 'player_main');
    expect(minhLine.line.text).toContain('Minh');
    expect(minhLine.line.text).not.toContain('Cô Sáu');

    const coSauLine = pickAiDialogue('co_sau', 'bankrupt', createRngState(7), 'co_sau');
    expect(coSauLine.line.text).toContain('Cô Sáu');
  });
});
