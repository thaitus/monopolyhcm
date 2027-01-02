import { describe, expect, it } from 'vitest';
import {
  TACTIC_CARDS_BY_RARITY,
  TACTIC_RARITIES,
  TACTIC_RARITY_ORDER,
  TACTIC_RULES,
  type TacticCardId,
  type TacticRarity,
} from '../src/data';
import {
  applyAction,
  buildCrateReel,
  createGame,
  createRngState,
  rollTacticCrate,
  type GameState,
} from '../src/core';

function makeTacticGame(seed = 202799): GameState {
  return createGame({
    seed,
    tacticsEnabled: true,
    players: [
      { name: 'Minh', skillId: 'player_main' },
      { name: 'Cô Sáu', skillId: 'co_sau' },
      { name: 'Chú Tư', skillId: 'chu_tu' },
      { name: 'Anh Bảy', skillId: 'anh_bay' },
    ],
  });
}

describe('Mở hòm thẻ mưu kế kiểu CS2 (tỉ lệ 1.000.000 lượt & tác dụng 7 lá mới)', () => {
  it('kiểm định tỉ lệ 5 bậc và chia đều trong cùng bậc trên 1.000.000 lượt quay', () => {
    const N = 1_000_000;
    let rng = createRngState(20270101);
    const rarityCounts: Record<TacticRarity, number> = {
      blue: 0,
      purple: 0,
      pink: 0,
      red: 0,
      gold: 0,
    };
    const cardCounts: Record<TacticCardId, number> = {
      half_rent: 0,
      step_adjust: 0,
      defer_debt: 0,
      tax_free: 0,
      instant_cash_100: 0,
      free_rent: 0,
      go_to_station: 0,
      choose_dice: 0,
      free_house: 0,
      free_land: 0,
    };

    for (let i = 0; i < N; i += 1) {
      const res = rollTacticCrate(rng);
      rng = res.rng;
      rarityCounts[res.rarity] += 1;
      cardCounts[res.cardId] += 1;
    }

    // Tổng trọng số = 100.00%
    const totalWeight = TACTIC_RARITY_ORDER.reduce((acc, r) => acc + TACTIC_RARITIES[r].weight, 0);
    expect(totalWeight).toBe(10000);

    // Kiểm tra từng bậc sát tỉ lệ chuẩn (sai số tuyệt đối < 0.15% cho Xanh/Tím/Hồng, < 0.05% cho Đỏ/Vàng)
    expect(Math.abs((rarityCounts.blue / N) * 100 - 79.92)).toBeLessThan(0.15);
    expect(Math.abs((rarityCounts.purple / N) * 100 - 15.98)).toBeLessThan(0.15);
    expect(Math.abs((rarityCounts.pink / N) * 100 - 3.2)).toBeLessThan(0.08);
    expect(Math.abs((rarityCounts.red / N) * 100 - 0.64)).toBeLessThan(0.04);
    expect(Math.abs((rarityCounts.gold / N) * 100 - 0.26)).toBeLessThan(0.03);

    // Cùng bậc chia đều
    for (const r of TACTIC_RARITY_ORDER) {
      const pool = TACTIC_CARDS_BY_RARITY[r];
      const expectedPerCard = rarityCounts[r] / pool.length;
      for (const cid of pool) {
        const relErr = Math.abs(cardCounts[cid] - expectedPerCard) / Math.max(1, expectedPerCard);
        expect(relErr).toBeLessThan(0.04);
      }
    }

    // Dải quay luôn đặt đúng lá trúng ở crateWinIndex
    const reel = buildCrateReel('free_land', 123456);
    expect(reel).toHaveLength(TACTIC_RULES.crateReelLength);
    expect(reel[TACTIC_RULES.crateWinIndex]).toBe('free_land');
  });

  it('tác dụng đầy đủ của các lá mới (Tím, Hồng, Đỏ, Vàng) và tuân thủ luật xây đều / kho ngân hàng', () => {
    // 1. Tím: Nhận 100 tr
    let s = makeTacticGame();
    s.players[0].tacticCards = ['instant_cash_100'];
    const cashRes = applyAction(s, 0, { type: 'use_tactic_instant_cash' });
    expect(cashRes.ok).toBe(true);
    expect(cashRes.state.players[0].cash).toBe(1600);
    expect(cashRes.state.players[0].tacticCards).toEqual([]);

    // 2. Tím: Miễn thuế 1 lần (dùng Tự chọn tổng xúc xắc đi thẳng tới #4 Phí gửi xe 200 tr)
    s = makeTacticGame();
    s.players[0].tacticCards = ['tax_free', 'choose_dice'];
    const taxRes = applyAction(s, 0, { type: 'use_tactic_choose_dice', total: 4 });
    expect(taxRes.ok).toBe(true);
    expect(taxRes.state.players[0].position).toBe(4);
    expect(taxRes.state.players[0].cash).toBe(1500); // Miễn 200 tr thuế!
    expect(taxRes.state.players[0].tacticCards).toEqual([]);

    // 3. Hồng: Miễn tiền thuê 1 lần
    s = makeTacticGame();
    s.properties[39].ownerId = 1;
    s.properties[37].ownerId = 1;
    s.properties[39].houses = 2; // Thuê rất cao
    s.players[0].position = 35;
    s.players[0].tacticCards = ['free_rent', 'choose_dice'];
    const landRent = applyAction(s, 0, { type: 'use_tactic_choose_dice', total: 4 });
    expect(landRent.ok).toBe(true);
    expect(landRent.state.phase).toBe('rent_decision');
    const freeRes = applyAction(landRent.state, 0, { type: 'use_tactic_free_rent' });
    expect(freeRes.ok).toBe(true);
    expect(freeRes.state.players[0].cash).toBe(1500);
    expect(freeRes.state.players[1].cash).toBe(1500);
    expect(freeRes.state.phase).toBe('post_roll');

    // 4. Hồng: Đi tới bến bất kỳ (qua Xuất phát nhận +200 tr)
    s = makeTacticGame();
    s.players[0].position = 30;
    s.players[0].tacticCards = ['go_to_station'];
    const stRes = applyAction(s, 0, { type: 'use_tactic_go_to_station', tileIndex: 5 });
    expect(stRes.ok).toBe(true);
    expect(stRes.state.players[0].position).toBe(5);
    expect(stRes.state.players[0].cash).toBe(1700); // +200 qua Xuất phát
    expect(stRes.state.phase).toBe('tactic_choice'); // Qua Xuất phát mở hòm mới trước khi dừng ô

    // 5. Đỏ: Xây 1 nhà miễn phí — tuân thủ luật xây đều và số nhà ngân hàng
    s = makeTacticGame();
    s.properties[1].ownerId = 0; // Củ Chi (N1)
    s.properties[3].ownerId = 0; // Nhà Bè (N1)
    s.properties[1].houses = 1;
    s.properties[3].houses = 0;
    s.players[0].tacticCards = ['free_house'];
    // Xây thêm lên #1 sẽ vi phạm luật xây đều -> phải bị chặn
    expect(applyAction(s, 0, { type: 'use_tactic_free_house', tileIndex: 1 }).ok).toBe(false);
    // Hết nhà ngân hàng -> phải bị chặn
    s.bank.houses = 0;
    expect(applyAction(s, 0, { type: 'use_tactic_free_house', tileIndex: 3 }).ok).toBe(false);
    // Còn nhà ngân hàng & đúng luật xây đều -> xây miễn phí 0 tr, trừ 1 nhà kho ngân hàng
    s.bank.houses = 10;
    const houseRes = applyAction(s, 0, { type: 'use_tactic_free_house', tileIndex: 3 });
    expect(houseRes.ok).toBe(true);
    expect(houseRes.state.properties[3].houses).toBe(1);
    expect(houseRes.state.bank.houses).toBe(9);
    expect(houseRes.state.players[0].cash).toBe(1500);

    // 6. Vàng: Lấy 1 ô đất trống bất kỳ miễn phí
    s = makeTacticGame();
    s.players[0].tacticCards = ['free_land'];
    const landRes = applyAction(s, 0, { type: 'use_tactic_free_land', tileIndex: 39 });
    expect(landRes.ok).toBe(true);
    expect(landRes.state.properties[39].ownerId).toBe(0);
    expect(landRes.state.players[0].cash).toBe(1500);
    expect(landRes.state.players[0].tacticCards).toEqual([]);
    // Không thể lấy ô đã có chủ
    s.players[0].tacticCards = ['free_land'];
    s.properties[39].ownerId = 1;
    expect(applyAction(s, 0, { type: 'use_tactic_free_land', tileIndex: 39 }).ok).toBe(false);
  });
});
