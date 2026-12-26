import { describe, expect, it } from 'vitest';
import {
  applyAction,
  calculateRent,
  createGame,
  createRngState,
  getEffectiveBuildCost,
  getEffectivePurchasePrice,
  getEffectiveTaxAmount,
  getEffectiveUnmortgageCost,
  getSkillCooldownRemaining,
} from '../src/core';
import { chooseAiAction } from '../src/ai';

function createSkillGame(skillsEnabled = true) {
  return createGame({
    seed: 202605,
    skillsEnabled,
    players: [
      { name: 'Minh Sài Gòn', skillId: 'player_main' },
      { name: 'Cô Sáu Đất Vàng', skillId: 'co_sau' },
      { name: 'Chú Tư Tính Toán', skillId: 'chu_tu' },
      { name: 'Anh Bảy Liều', skillId: 'anh_bay' },
    ],
  });
}

describe('Phase 5A: Character skills', () => {
  it('behaves identically to base rules when skillsEnabled is false', () => {
    const state = createSkillGame(false);
    expect(state.skillsEnabled).toBe(false);
    expect(state.players.every((p) => p.skillId === null)).toBe(true);

    const res = applyAction(state, 0, { type: 'use_active_skill' });
    expect(res.ok).toBe(false);

    // Chú Tư không được giảm thuế hay miễn lãi chuộc khi tắt kỹ năng
    expect(getEffectiveTaxAmount(state, 2, 200)).toBe(200);
    expect(getEffectiveUnmortgageCost(state, 2, 5)).toBe(110);
    // Anh Bảy không được giảm giá xây
    expect(getEffectiveBuildCost(state, 3, 1)).toBe(50);
  });

  it('Minh passive voucher applies 15% (max 45 tr) and expires after 1 round; active bus jumps to nearest station', () => {
    let state = createSkillGame(true);
    state.players[0].position = 36;
    state.activePlayerIndex = 0;
    state.phase = 'pre_roll';

    // Dùng Bắt xe buýt nhanh từ #36 -> qua Xuất phát đến #5 Bến xe Miền Đông (cộng 200 tr + phiếu giảm giá)
    const bus = applyAction(state, 0, { type: 'use_active_skill' });
    expect(bus.ok).toBe(true);
    state = bus.state;
    expect(state.players[0].position).toBe(5);
    expect(state.players[0].cash).toBe(1700);
    expect(state.players[0].buyDiscountExpiresRound).toBe(state.round + 1);
    expect(getSkillCooldownRemaining(state, state.players[0])).toBe(8);

    // Mua Bến xe Miền Đông (200 tr -> giảm 15% = 30 tr -> còn 170 tr)
    const priceInfo = getEffectivePurchasePrice(state, 0, 5);
    expect(priceInfo.discount).toBe(30);
    expect(priceInfo.finalPrice).toBe(170);

    const bought = applyAction(state, 0, { type: 'buy_property' });
    expect(bought.ok).toBe(true);
    state = bought.state;
    expect(state.players[0].cash).toBe(1530);
    expect(state.players[0].buyDiscountExpiresRound).toBeNull();

    // Test hết hạn phiếu giảm giá khi sang vòng sau `buyDiscountExpiresRound`
    state.players[0].buyDiscountExpiresRound = 2;
    state.round = 2;
    state.activePlayerIndex = 3;
    state.phase = 'post_roll';
    const ended = applyAction(state, 3, { type: 'end_turn' });
    expect(ended.ok).toBe(true);
    expect(ended.state.round).toBe(3);
    expect(ended.state.players[0].buyDiscountExpiresRound).toBeNull();
  });

  it('Cô Sáu passive boosts monopoly rent by +10% and active discounts buy decision by 25% (max 80 tr)', () => {
    let state = createSkillGame(true);
    state.properties[1].ownerId = 1;
    state.properties[3].ownerId = 1;
    // Đất trống đủ nhóm N1: 4 * 2 = 8 -> +10% = round(8.8) = 9
    expect(calculateRent(state, 1, 7, { payerId: 0 })).toBe(9);
    // 4 nhà N1: 280 -> +10% = 308
    state.properties[1].houses = 4;
    expect(calculateRent(state, 1, 7, { payerId: 0 })).toBe(308);

    // Active skill ở buy_decision trên Đồng Khởi (#37, giá 380 -> giảm 25% = 95, trần 80 -> giá 300)
    state.activePlayerIndex = 1;
    state.phase = 'buy_decision';
    state.pendingBuyTileIndex = 37;
    const act = applyAction(state, 1, { type: 'use_active_skill' });
    expect(act.ok).toBe(true);
    state = act.state;
    expect(getEffectivePurchasePrice(state, 1, 37).finalPrice).toBe(300);

    const buy = applyAction(state, 1, { type: 'buy_property' });
    expect(buy.ok).toBe(true);
    expect(buy.state.players[1].cash).toBe(1200);
    expect(buy.state.players[1].activeBuyDiscount).toBeNull();
  });

  it('Chú Tư passive waives unmortgage interest, cuts tax 15%, cuts station/utility rent 10%; active pays 30/tile clamped [60..180]', () => {
    let state = createSkillGame(true);
    // Miễn lãi chuộc: Bến xe Miền Đông (200 -> thế chấp 100 -> chuộc đúng 100)
    state.properties[5].ownerId = 2;
    state.properties[5].mortgaged = true;
    expect(getEffectiveUnmortgageCost(state, 2, 5)).toBe(100);
    const unmort = applyAction(
      { ...state, activePlayerIndex: 2, phase: 'pre_roll' },
      2,
      { type: 'unmortgage_property', tileIndex: 5 },
    );
    expect(unmort.ok).toBe(true);
    expect(unmort.state.players[2].cash).toBe(1400);

    // Giảm thuế 15%: Phí gửi xe 200 -> 170
    expect(getEffectiveTaxAmount(state, 2, 200)).toBe(170);

    // Giảm thuê 10% ở bến/ga/sân bay và tiện ích
    state.properties[15].ownerId = 0; // 1 station -> base 25 -> 22.5 -> round 23
    state.properties[12].ownerId = 0; // 1 utility, dice 10 -> 40 -> 36
    expect(calculateRent(state, 15, 7, { payerId: 2 })).toBe(23);
    expect(calculateRent(state, 12, 10, { payerId: 2 })).toBe(36);

    // Chủ động: 1 ô -> min 60 tr
    state.activePlayerIndex = 2;
    state.phase = 'pre_roll';
    const act1 = applyAction(state, 2, { type: 'use_active_skill' });
    expect(act1.ok).toBe(true);
    expect(act1.state.players[2].cash).toBe(1560);

    // Chủ động: 6 ô bến/tiện ích -> 180 tr
    let state2 = createSkillGame(true);
    for (const idx of [5, 15, 25, 35, 12, 28]) state2.properties[idx].ownerId = 2;
    state2.activePlayerIndex = 2;
    state2.phase = 'pre_roll';
    const act2 = applyAction(state2, 2, { type: 'use_active_skill' });
    expect(act2.ok).toBe(true);
    expect(act2.state.players[2].cash).toBe(1680);
  });

  it('Anh Bảy passive discounts build cost 10% while keeping sell refund at 50% base; active frees jail or grants extra roll', () => {
    let state = createSkillGame(true);
    state.properties[1].ownerId = 3;
    state.properties[3].ownerId = 3;
    state.activePlayerIndex = 3;
    state.phase = 'pre_roll';

    // N1 housePrice 50 -> giảm 10% = 45
    expect(getEffectiveBuildCost(state, 3, 1)).toBe(45);
    const built = applyAction(state, 3, { type: 'build_house', tileIndex: 1 });
    expect(built.ok).toBe(true);
    state = built.state;
    expect(state.players[3].cash).toBe(1455);

    // Bán nhà vẫn hoàn 50% giá gốc (25 tr, không bị lợi dụng)
    const sold = applyAction(state, 3, { type: 'sell_building', tileIndex: 1 });
    expect(sold.ok).toBe(true);
    expect(sold.state.players[3].cash).toBe(1480);

    // Active trong Trạm kẹt xe -> thoát miễn phí
    state = sold.state;
    state.players[3].inJail = true;
    state.players[3].position = 10;
    const escape = applyAction(state, 3, { type: 'use_active_skill' });
    expect(escape.ok).toBe(true);
    expect(escape.state.players[3].inJail).toBe(false);
    expect(escape.state.players[3].cash).toBe(1480);

    // Active ngoài Trạm kẹt xe ở post_roll -> +1 lượt đổ thưởng
    let state2 = createSkillGame(true);
    state2.activePlayerIndex = 3;
    state2.phase = 'post_roll';
    state2.extraRollEarned = false;
    const boost = applyAction(state2, 3, { type: 'use_active_skill' });
    expect(boost.ok).toBe(true);
    expect(boost.state.extraRollEarned).toBe(true);
  });

  it('AI uses active skills purposefully at Hard difficulty', () => {
    const state = createSkillGame(true);
    state.activePlayerIndex = 1; // Cô Sáu
    state.phase = 'buy_decision';
    state.pendingBuyTileIndex = 37; // Đồng Khởi 380 tr
    const d = chooseAiAction(
      state,
      1,
      { personality: 'co_sau', difficulty: 'hard' },
      createRngState(123),
    );
    expect(d.action.type).toBe('use_active_skill');
  });
});
