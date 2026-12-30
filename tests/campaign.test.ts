import { describe, expect, it } from 'vitest';
import {
  BOARD_TILES,
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_CHAPTER_IDS,
  GAME_RULES,
} from '../src/data';
import {
  applyAction,
  buildSaveSummary,
  calculateCampaignNetWorth,
  calculateNetWorth,
  calculateRent,
  checkAndSetCampaignEnd,
  createGame,
  getDisplayNetWorth,
  getEffectiveBuildCost,
  getEffectiveEventIntervalRounds,
  getEffectivePassGoBonus,
  getEffectiveTaxAmount,
  meetsCampaignMilestone,
  type SavedSeatConfig,
} from '../src/core';
import { buildAssetSummary } from '../src/ui/dialogModels';

const THREE_PLAYERS = [
  { name: 'Minh', skillId: 'player_main' as const },
  { name: 'Chú Tư', skillId: 'chu_tu' as const },
  { name: 'Cô Sáu', skillId: 'co_sau' as const },
];

const FOUR_PLAYERS = [
  { name: 'Minh', skillId: 'player_main' as const },
  { name: 'Chú Tư', skillId: 'chu_tu' as const },
  { name: 'Cô Sáu', skillId: 'co_sau' as const },
  { name: 'Anh Bảy', skillId: 'anh_bay' as const },
];

describe('Dữ liệu và luật Chiến dịch (6B phần 1 - theo thiết kế đã duyệt)', () => {
  it('cấu hình bật/tắt tính năng đúng thiết kế cho 4 chương', () => {
    expect(CAMPAIGN_CHAPTER_IDS).toEqual([
      'c1_suburbs',
      'c2_cholon',
      'c3_riverside',
      'c4_downtown',
    ]);

    expect(CAMPAIGN_CHAPTERS.c1_suburbs.rules).toMatchObject({
      skillsEnabled: false,
      eventsEnabled: false,
      tacticsEnabled: false,
      startingCash: 1800,
    });
    expect(CAMPAIGN_CHAPTERS.c1_suburbs.opponents).toHaveLength(2);

    expect(CAMPAIGN_CHAPTERS.c2_cholon.rules).toMatchObject({
      skillsEnabled: true,
      eventsEnabled: false,
      tacticsEnabled: false,
      startingCash: 1500,
    });

    expect(CAMPAIGN_CHAPTERS.c3_riverside.rules).toMatchObject({
      skillsEnabled: true,
      eventsEnabled: true,
      tacticsEnabled: false,
      eventIntervalRounds: 4,
    });

    expect(CAMPAIGN_CHAPTERS.c4_downtown.rules).toMatchObject({
      skillsEnabled: true,
      eventsEnabled: true,
      tacticsEnabled: true,
      startingCash: 1600,
      startingTacticCards: 1,
    });
  });

  it('áp dụng đúng luật riêng cho từng chương', () => {
    // Chương 1: vốn 1800, qua Xuất phát +250, giảm 20% xây N1/N2, tắt kỹ năng/sự kiện/mưu kế
    const c1 = createGame({ seed: 101, players: THREE_PLAYERS, campaignChapterId: 'c1_suburbs' });
    expect(c1.players[0].cash).toBe(1800);
    expect(c1.skillsEnabled).toBe(false);
    expect(c1.eventsEnabled).toBe(false);
    expect(c1.tacticsEnabled).toBe(false);
    expect(getEffectivePassGoBonus(c1)).toBe(250);
    expect(getEffectiveBuildCost(c1, 0, 1)).toBe(40); // N1 housePrice 50 * 0.8
    expect(getEffectiveBuildCost(c1, 0, 11)).toBe(100); // N3 không giảm

    // Chương 2: chỉ mở kỹ năng; thuê Bến/Ga/SB và N4 +25%
    const c2 = createGame({ seed: 102, players: FOUR_PLAYERS, campaignChapterId: 'c2_cholon' });
    expect(c2.skillsEnabled).toBe(true);
    expect(c2.eventsEnabled).toBe(false);
    expect(c2.tacticsEnabled).toBe(false);
    c2.properties[16].ownerId = 2; // Quận 8 (N4, thuê gốc 15)
    c2.properties[5].ownerId = 2; // Bến xe Miền Đông (thuê 1 bến 25)
    expect(calculateRent(c2, 16, 7)).toBe(19); // roundMoney(15 * 1.25) = 19
    expect(calculateRent(c2, 5, 7)).toBe(31); // roundMoney(25 * 1.25) = 31

    // Chương 3: mở kỹ năng + sự kiện (mỗi 4 vòng), thuê N5/N6 +20%
    const c3 = createGame({ seed: 103, players: FOUR_PLAYERS, campaignChapterId: 'c3_riverside' });
    expect(c3.skillsEnabled).toBe(true);
    expect(c3.eventsEnabled).toBe(true);
    expect(c3.tacticsEnabled).toBe(false);
    expect(getEffectiveEventIntervalRounds(c3)).toBe(4);
    c3.properties[21].ownerId = 2; // Bình Thạnh (N5, thuê gốc 20)
    expect(calculateRent(c3, 21, 7)).toBe(24); // 20 * 1.2

    // Chương 4: đủ 3 tính năng, vốn 1600, mỗi người có 1 thẻ mưu kế, N7/N8 & thuế +25%
    const c4 = createGame({ seed: 104, players: FOUR_PLAYERS, campaignChapterId: 'c4_downtown' });
    expect(c4.players[0].cash).toBe(1600);
    expect(c4.skillsEnabled).toBe(true);
    expect(c4.eventsEnabled).toBe(true);
    expect(c4.tacticsEnabled).toBe(true);
    for (const p of c4.players) {
      expect(p.tacticCards).toHaveLength(1);
    }
    c4.properties[37].ownerId = 2; // Đồng Khởi (N8, thuê gốc 45)
    const parkingTax = BOARD_TILES[4];
    expect(parkingTax.kind).toBe('tax');
    expect(calculateRent(c4, 37, 7)).toBe(56); // roundMoney(45 * 1.25)
    expect(getEffectiveTaxAmount(c4, 0, 200)).toBe(250); // 200 * 1.25
  });

  it('tính Tổng tài sản chiến dịch trừ nợ hoãn và tính 100% giá xây nhà/cao ốc', () => {
    const c4 = createGame({ seed: 105, players: FOUR_PLAYERS, campaignChapterId: 'c4_downtown' });
    c4.players[0].cash = 1000;
    c4.properties[1].ownerId = 0; // Củ Chi (giá 60, giá nhà 50)
    c4.properties[1].houses = 2; // +100
    c4.properties[3].ownerId = 0; // Nhà Bè (giá 60, thế chấp -> +30)
    c4.properties[3].mortgaged = true;
    c4.players[0].deferredDebt = { amount: 150, creditorId: null, reason: 'Thử', dueRound: 5 };
    // 1000 + 60 + 100 + 30 - 150 = 1040
    expect(calculateCampaignNetWorth(c4, 0)).toBe(1040);
  });

  it('C1 yêu cầu đủ >= 1 nhóm màu ngoài mốc tài sản', () => {
    const c1 = createGame({ seed: 201, players: THREE_PLAYERS, campaignChapterId: 'c1_suburbs' });
    c1.players[0].cash = c1.campaign!.targetNetWorth + 500;
    expect(meetsCampaignMilestone(c1, 0)).toBe(false);
    expect(checkAndSetCampaignEnd(c1)).toBe(false);

    // Đủ nhóm N1 (Củ Chi #1 + Nhà Bè #3)
    c1.properties[1].ownerId = 0;
    c1.properties[3].ownerId = 0;
    expect(meetsCampaignMilestone(c1, 0)).toBe(true);
    expect(checkAndSetCampaignEnd(c1)).toBe(true);
    expect(c1.campaign!.outcome).toBe('win');
  });

  it('C2 yêu cầu đủ nhóm N4 hoặc >= 3 Bến/Ga/Sân bay ngoài mốc tài sản', () => {
    const c2 = createGame({ seed: 202, players: FOUR_PLAYERS, campaignChapterId: 'c2_cholon' });
    c2.players[0].cash = c2.campaign!.targetNetWorth + 500;
    c2.properties[5].ownerId = 0;
    c2.properties[15].ownerId = 0;
    expect(meetsCampaignMilestone(c2, 0)).toBe(false);

    c2.properties[25].ownerId = 0; // Đủ 3 bến
    expect(meetsCampaignMilestone(c2, 0)).toBe(true);
    expect(checkAndSetCampaignEnd(c2)).toBe(true);
    expect(c2.campaign!.outcome).toBe('win');
  });

  it('C3 yêu cầu có >= 1 Cao ốc ngoài mốc tài sản', () => {
    const c3 = createGame({ seed: 203, players: FOUR_PLAYERS, campaignChapterId: 'c3_riverside' });
    c3.players[0].cash = c3.campaign!.targetNetWorth + 500;
    c3.properties[1].ownerId = 0;
    c3.properties[1].houses = 4;
    expect(meetsCampaignMilestone(c3, 0)).toBe(false);

    c3.properties[1].houses = 0;
    c3.properties[1].hasHotel = true;
    expect(meetsCampaignMilestone(c3, 0)).toBe(true);
    expect(checkAndSetCampaignEnd(c3)).toBe(true);
    expect(c3.campaign!.outcome).toBe('win');
  });

  it('C4 chỉ thắng theo mốc tài sản khi hết vòng và đứng Hạng 1 (hoặc loại hết 3 đối thủ sớm)', () => {
    const c4 = createGame({ seed: 204, players: FOUR_PLAYERS, campaignChapterId: 'c4_downtown' });
    c4.players[0].cash = c4.campaign!.targetNetWorth + 500;
    // Trước khi hết vòng: chưa thắng sớm
    expect(checkAndSetCampaignEnd(c4)).toBe(false);

    // Hết vòng nhưng AI có tài sản cao hơn -> thua timeout
    c4.round = c4.campaign!.maxRounds + 1;
    c4.players[1].cash = c4.players[0].cash + 500;
    expect(checkAndSetCampaignEnd(c4)).toBe(true);
    expect(c4.campaign!.outcome).toBe('lose_timeout');

    // Hết vòng và người chơi đứng Hạng 1 + đạt mốc -> thắng
    const c4Win = createGame({ seed: 205, players: FOUR_PLAYERS, campaignChapterId: 'c4_downtown' });
    c4Win.round = c4Win.campaign!.maxRounds + 1;
    c4Win.players[0].cash = c4Win.campaign!.targetNetWorth + 500;
    expect(checkAndSetCampaignEnd(c4Win)).toBe(true);
    expect(c4Win.campaign!.outcome).toBe('win');
  });

  it('AI đạt mốc trước không kết thúc ván; người chơi phá sản thua ngay', () => {
    const c1 = createGame({ seed: 206, players: THREE_PLAYERS, campaignChapterId: 'c1_suburbs' });
    c1.players[1].cash = c1.campaign!.targetNetWorth + 1000;
    c1.properties[1].ownerId = 1;
    c1.properties[3].ownerId = 1;
    expect(checkAndSetCampaignEnd(c1)).toBe(false);

    c1.players[0].cash = 0;
    c1.pendingDebts = [{ debtorId: 0, creditorId: null, amount: 500, reason: 'Phí thử nghiệm' }];
    c1.phase = 'debt';
    c1.debtResumePhase = 'post_roll';
    c1.debtResumePlayerIndex = 0;
    const res = applyAction(c1, 0, { type: 'declare_bankruptcy' });
    expect(res.ok).toBe(true);
    expect(res.state.campaign!.outcome).toBe('lose_bankrupt');
    expect(res.state.winnerId).toBeNull();
  });

  it('ván thường (không truyền campaignChapterId) giữ nguyên luật gốc', () => {
    const state = createGame({ seed: 207, players: FOUR_PLAYERS });
    expect(state.campaign).toBeNull();
    expect(getEffectivePassGoBonus(state)).toBe(GAME_RULES.passGoBonus);
    expect(getEffectiveTaxAmount(state, 0, 200)).toBe(200);
    expect(getEffectiveEventIntervalRounds(state)).toBe(5);
  });

  it('thống nhất công thức Tổng tài sản (thẻ, mục tiêu, xếp hạng, file lưu) và định dạng số có dấu chấm', () => {
    const c1 = createGame({ seed: 208, players: THREE_PLAYERS, campaignChapterId: 'c1_suburbs' });
    // Chú Tư sở hữu đủ nhóm N1 (Củ Chi 60, Nhà Bè 60, giá nhà 50), có 1 cao ốc (=5*50=250) trên Củ Chi
    c1.players[1].cash = 2000;
    c1.properties[1].ownerId = 1;
    c1.properties[1].hasHotel = true;
    c1.properties[3].ownerId = 1;

    // Công thức Chiến dịch (đúng): 2000 + 60 + 60 + 250 = 2370 (còn calculateNetWorth cũ chỉ tính 50% nhà = 2245)
    expect(calculateCampaignNetWorth(c1, 1)).toBe(2370);
    expect(calculateNetWorth(c1, 1)).toBe(2245);
    expect(getDisplayNetWorth(c1, 1)).toBe(2370);

    const seats: SavedSeatConfig[] = [
      { characterId: 'player_main', isAi: false, personality: 'chu_tu', difficulty: 'normal' },
      { characterId: 'chu_tu', isAi: true, personality: 'chu_tu', difficulty: 'easy' },
      { characterId: 'co_sau', isAi: true, personality: 'co_sau', difficulty: 'easy' },
    ];
    // Kiểm tra file lưu và bảng tài sản dùng chung đúng công thức Chiến dịch
    c1.players[0].cash = 3523;
    c1.properties[6].ownerId = 0; // Hóc Môn 100
    c1.properties[8].ownerId = 0; // Quận 12 100
    c1.properties[9].ownerId = 0; // Bình Tân 100
    const expectedHumanWorth = 3523 + 300;
    expect(getDisplayNetWorth(c1, 0)).toBe(expectedHumanWorth);
    expect(buildSaveSummary(c1, seats).humanNetWorth).toBe(expectedHumanWorth);
    expect(buildAssetSummary(c1, 0)?.netWorth).toBe(expectedHumanWorth);

    // Kết thúc thắng -> câu endReason có dấu chấm ngăn cách hàng nghìn: "3.823 triệu"
    expect(checkAndSetCampaignEnd(c1)).toBe(true);
    expect(c1.campaign?.endReason).toContain('3.823 triệu');
    expect(c1.campaign?.endReason).not.toContain('3823 triệu');

    // Ở chế độ tự do: getDisplayNetWorth khớp calculateNetWorth
    const free = createGame({ seed: 209, players: FOUR_PLAYERS });
    free.properties[1].ownerId = 0;
    free.properties[1].hasHotel = true;
    expect(getDisplayNetWorth(free, 0)).toBe(calculateNetWorth(free, 0));
  });
});
