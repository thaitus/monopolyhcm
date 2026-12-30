import { describe, expect, it } from 'vitest';
import { CAMPAIGN_CHAPTERS, CAMPAIGN_CHAPTER_IDS } from '../src/data';
import { simulateCampaignChapter } from '../src/ai';

describe('Mô phỏng cân bằng Chiến dịch (500 ván / chương - mốc Lần 0 đã duyệt)', () => {
  for (const chapterId of CAMPAIGN_CHAPTER_IDS) {
    const cfg = CAMPAIGN_CHAPTERS[chapterId];
    it(
      `${cfg.title} (ngưỡng nền ${Math.round(cfg.targetWinRate * 100)}% ±5%)`,
      () => {
        const res = simulateCampaignChapter({
          chapterId,
          games: 500,
          humanDifficulty: 'normal',
        });

        console.info(
          `[Campaign] ${cfg.id} | target=${res.targetNetWorth}tr maxR=${res.maxRounds} | win=${res.wins}/${res.totalGames} (${(res.winRate * 100).toFixed(1)}%) | bank=${res.lossesBankrupt} timeout=${res.lossesTimeout} err=${res.errorGames} | avgR=${res.averageRounds.toFixed(2)} (won=${res.averageRoundsWonOnly.toFixed(2)}) | est=${res.estimatedMinutesAt1x.toFixed(1)}m`,
        );

        expect(res.errorGames).toBe(0);
        expect(res.totalGames).toBe(500);
        // Theo số đo Lần 0 (đổi mục tiêu đã duyệt - hướng 2, xem lại ở Giai đoạn 7)
        expect(res.winRate).toBeGreaterThanOrEqual(cfg.targetWinRate - 0.05);
        expect(res.winRate).toBeLessThanOrEqual(cfg.targetWinRate + 0.05);
      },
      180_000,
    );
  }
});
