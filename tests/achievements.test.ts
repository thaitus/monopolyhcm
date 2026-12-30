import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  CAMPAIGN_CHAPTER_IDS,
  TOKEN_BASES,
  TUTORIAL_TIPS,
} from '../src/data';
import {
  cloneState,
  createDefaultPlayerProgress,
  createGame,
  createGameSaveEnvelope,
  createMatchTrackingState,
  createRngState,
  getAchievementProgress,
  getNextTutorialTipToShow,
  isMatchEligibleForProgress,
  parseGameSave,
  parsePlayerProgress,
  serializeGameSave,
  syncCampaignUnlocksIntoProgress,
  updateProgressFromAction,
  type SavedSeatConfig,
} from '../src/core';

const ONE_HUMAN_THREE_AI: SavedSeatConfig[] = [
  { characterId: 'player_main', isAi: false, personality: 'chu_tu', difficulty: 'normal' },
  { characterId: 'co_sau', isAi: true, personality: 'co_sau', difficulty: 'hard' },
  { characterId: 'chu_tu', isAi: true, personality: 'chu_tu', difficulty: 'hard' },
  { characterId: 'anh_bay', isAi: true, personality: 'anh_bay', difficulty: 'hard' },
];

const ALL_AI_SEATS: SavedSeatConfig[] = ONE_HUMAN_THREE_AI.map((s) => ({ ...s, isAi: true }));

const TWO_HUMAN_SEATS: SavedSeatConfig[] = [
  { characterId: 'player_main', isAi: false, personality: 'chu_tu', difficulty: 'normal' },
  { characterId: 'co_sau', isAi: false, personality: 'co_sau', difficulty: 'normal' },
  { characterId: 'chu_tu', isAi: true, personality: 'chu_tu', difficulty: 'normal' },
  { characterId: 'anh_bay', isAi: true, personality: 'anh_bay', difficulty: 'normal' },
];

describe('Đợt 6C — dữ liệu thành tích, quân cờ, hướng dẫn', () => {
  it('có đúng 20 thành tích (4 ẩn) và đủ 6 thành tích gốc đã duyệt', () => {
    expect(ACHIEVEMENTS).toHaveLength(20);
    const hidden = ACHIEVEMENTS.filter((a) => a.hidden);
    expect(hidden.map((a) => a.id).sort()).toEqual(
      ['bankrupt_first', 'comeback_king', 'traffic_jam_king', 'triple_doubles_curse'].sort(),
    );
    const original = ACHIEVEMENTS.filter((a) => a.isOriginalSix);
    expect(original.map((a) => a.id).sort()).toEqual(
      [
        'auction_king',
        'capital_juggler',
        'landlord_warm_hands',
        'saigon_boss',
        'skyscraper_tycoon',
        'smooth_merchant',
      ].sort(),
    );
  });

  it('có đúng 4 đế quân cờ mở khóa tương ứng 4 chương Chiến dịch', () => {
    const unlockable = TOKEN_BASES.filter((t) => t.id !== 'none');
    expect(unlockable).toHaveLength(4);
    expect(unlockable.map((t) => t.unlockChapterId)).toEqual(CAMPAIGN_CHAPTER_IDS);
  });

  it('có đúng 5 thẻ hướng dẫn người mới', () => {
    expect(TUTORIAL_TIPS).toHaveLength(5);
  });
});

describe('Đợt 6C — chống ăn gian & không cộng dồn khi tải lại ô lưu', () => {
  it('chỉ tính ván có đúng 1 người chơi thật + ít nhất 1 AI và không phải file nhập ngoài', () => {
    expect(isMatchEligibleForProgress(ONE_HUMAN_THREE_AI, false)).toBe(true);
    expect(isMatchEligibleForProgress(ALL_AI_SEATS, false)).toBe(false);
    expect(isMatchEligibleForProgress(TWO_HUMAN_SEATS, false)).toBe(false);
    expect(isMatchEligibleForProgress(ONE_HUMAN_THREE_AI, true)).toBe(false);
  });

  it('file lưu giữ nguyên matchTracking và cờ isImportedSave', () => {
    const state = createGame({
      seed: 12345,
      players: [
        { name: 'Minh' },
        { name: 'Cô Sáu' },
        { name: 'Chú Tư' },
        { name: 'Anh Bảy' },
      ],
    });
    const tracking = createMatchTrackingState({
      matchId: 'm_test_import',
      seats: ONE_HUMAN_THREE_AI,
      isImportedSave: true,
    });
    const env = createGameSaveEnvelope({
      state,
      seats: ONE_HUMAN_THREE_AI,
      aiRng: createRngState(99),
      matchTracking: tracking,
    });
    const parsed = parseGameSave(serializeGameSave(env));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.save.matchTracking?.matchId).toBe('m_test_import');
      expect(parsed.save.matchTracking?.isImportedSave).toBe(true);
      expect(parsed.save.matchTracking?.eligible).toBe(false);
    }
  });

  it('tải lại ô lưu cùng matchId không cộng dồn hai lần ván chơi hay thống kê', () => {
    const state = createGame({
      seed: 54321,
      players: [
        { name: 'Minh' },
        { name: 'Cô Sáu' },
        { name: 'Chú Tư' },
        { name: 'Anh Bảy' },
      ],
    });
    const endState = cloneState(state);
    endState.phase = 'game_over';
    endState.winnerId = 0;

    const tracking1 = createMatchTrackingState({
      matchId: 'm_same_01',
      seats: ONE_HUMAN_THREE_AI,
      isImportedSave: false,
    });
    tracking1.minCash = 30;
    tracking1.usedMortgageOrDefer = true;
    tracking1.skillsUsedCount = 2;

    const progress0 = createDefaultPlayerProgress();
    const res1 = updateProgressFromAction({
      prevState: state,
      nextState: endState,
      actorId: 0,
      action: { type: 'use_active_skill' },
      newLogs: [],
      seats: ONE_HUMAN_THREE_AI,
      tracking: tracking1,
      progress: progress0,
      completedChapterIds: [],
      nowIso: '2026-12-30T00:00:00.000Z',
    });

    expect(res1.progress.stats.gamesPlayed).toBe(1);
    expect(res1.progress.stats.wins).toBe(1);
    expect(res1.progress.stats.totalActiveSkillsUsed).toBe(3);
    expect(res1.newlyUnlockedAchievementIds).toContain('first_game');
    expect(res1.newlyUnlockedAchievementIds).toContain('capital_juggler');
    expect(res1.newlyUnlockedAchievementIds).toContain('comeback_king');
    expect(res1.newlyUnlockedAchievementIds).toContain('beat_three_hard');

    // Mô phỏng tải lại ô lưu cũ cùng matchId rồi kết thúc ván lần nữa
    const trackingReloaded = { ...tracking1, finished: false, won: false, skillsUsedCount: 2 };
    const res2 = updateProgressFromAction({
      prevState: state,
      nextState: endState,
      actorId: 0,
      action: { type: 'use_active_skill' },
      newLogs: [],
      seats: ONE_HUMAN_THREE_AI,
      tracking: trackingReloaded,
      progress: res1.progress,
      completedChapterIds: [],
      nowIso: '2026-12-30T00:01:00.000Z',
    });

    expect(res2.progress.stats.gamesPlayed).toBe(1);
    expect(res2.progress.stats.wins).toBe(1);
    expect(res2.progress.stats.totalActiveSkillsUsed).toBe(3);
    expect(res2.newlyUnlockedAchievementIds).toHaveLength(0);
  });

  it('mở khóa đúng đế quân cờ và thành tích theo tiến trình Chiến dịch', () => {
    const p0 = createDefaultPlayerProgress();
    const s1 = syncCampaignUnlocksIntoProgress(p0, ['c1_suburbs']);
    expect(s1.progress.unlockedTokenBases).toContain('motorbike');
    expect(s1.progress.unlockedTokenBases).not.toContain('banh_mi');
    expect(s1.newlyUnlockedAchievementIds).toContain('campaign_c1');

    const s4 = syncCampaignUnlocksIntoProgress(s1.progress, CAMPAIGN_CHAPTER_IDS);
    expect(s4.progress.unlockedTokenBases).toEqual([
      'none',
      'motorbike',
      'banh_mi',
      'canoe',
      'gold_tower',
    ]);
    expect(s4.newlyUnlockedAchievementIds).toContain('saigon_boss');

    const bossCfg = ACHIEVEMENTS.find((a) => a.id === 'saigon_boss')!;
    expect(getAchievementProgress(bossCfg, s4.progress, CAMPAIGN_CHAPTER_IDS)).toEqual({
      current: 4,
      max: 4,
    });
  });

  it('dữ liệu tiến trình hỏng hoặc sai version tự hồi phục về mặc định', () => {
    expect(parsePlayerProgress('{not-json')).toEqual(createDefaultPlayerProgress());
    expect(parsePlayerProgress(JSON.stringify({ version: 99 }))).toEqual(createDefaultPlayerProgress());
  });

  it('thẻ hướng dẫn hiện đúng thứ tự và tôn trọng cờ đã tắt / đã xem', () => {
    const state = createGame({
      seed: 10,
      players: [
        { name: 'Minh' },
        { name: 'Cô Sáu' },
        { name: 'Chú Tư' },
        { name: 'Anh Bảy' },
      ],
    });
    const p = createDefaultPlayerProgress();
    expect(getNextTutorialTipToShow(state, 0, p)).toBe('roll_dice');

    p.dismissedTutorialTips.push('roll_dice');
    expect(getNextTutorialTipToShow(state, 0, p)).toBeNull();

    state.phase = 'buy_decision';
    expect(getNextTutorialTipToShow(state, 0, p)).toBe('buy_and_auction');

    p.tutorialDisabled = true;
    expect(getNextTutorialTipToShow(state, 0, p)).toBeNull();
  });
});
