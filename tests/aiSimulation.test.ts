import { describe, expect, it } from 'vitest';
import { AI_PERSONALITY_IDS } from '../src/data';
import { simulateAiMatches } from '../src/ai';

describe('Mô phỏng cân bằng AI đấu AI 1.000 ván', () => {
  it(
    'chạy 1.000 ván (tối đa 500 vòng/ván, xoay ghế đều) không lỗi hay lặp vô hạn',
    () => {
      const result = simulateAiMatches({
        games: 1000,
        baseSeed: 20260301,
        difficulty: 'normal',
        maxRounds: 500,
      });

      const lines = [
        '=== KẾT QUẢ MÔ PHỎNG AI ĐẤU AI (1.000 VÁN, MỨC THƯỜNG, TỐI ĐA 500 VÒNG) ===',
        `Hoàn tất: ${result.finishedGames} | Hòa (>500 vòng): ${result.drawGames} | Lỗi/kẹt: ${result.errorGames}`,
        `Số vòng TB (tất cả): ${result.averageRounds.toFixed(2)} | TB (ván kết thúc): ${result.averageRoundsFinishedOnly.toFixed(2)} | Min: ${result.minRounds} | Max: ${result.maxRounds}`,
        `Tổng số bước: ${result.totalSteps.toLocaleString('en-US')}`,
        ...AI_PERSONALITY_IDS.map((id) => {
          const s = result.byPersonality[id];
          return `  - ${s.displayName} (${id}): ${s.wins}/${s.appearances} lượt xuất hiện (${(s.winRatePerGame * 100).toFixed(2)}%) | tỉ trọng thắng: ${(s.winShare * 100).toFixed(2)}%`;
        }),
        `Thắng theo ghế [0,1,2,3]: ${JSON.stringify(result.winsBySeat)}`,
      ];
      console.log(lines.join('\n'));

      expect(result.totalGames).toBe(1000);
      expect(result.errorGames).toBe(0);
      expect(result.finishedGames + result.drawGames).toBe(1000);
      expect(result.finishedGames).toBeGreaterThan(800);
      expect(result.averageRounds).toBeGreaterThan(10);
      expect(result.averageRounds).toBeLessThan(500);
    },
    180000,
  );
});
