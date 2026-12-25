import { describe, expect, it } from 'vitest';
import { simulateDifficultyMatchup, type DifficultyMatchupResult } from '../src/ai';

function formatMatchup(label: string, r: DifficultyMatchupResult): string {
  return [
    `=== ${label} ===`,
    `Hoàn tất: ${r.finishedGames} | Hòa (>500 vòng): ${r.drawGames} | Lỗi/kẹt: ${r.errorGames}`,
    `TB vòng (tất cả): ${r.averageRounds.toFixed(2)} | TB (ván kết thúc): ${r.averageRoundsFinishedOnly.toFixed(2)}`,
    `Phe ${r.highDifficulty.toUpperCase()}: ${r.highWins}/${r.finishedGames} (${(r.highWinShare * 100).toFixed(2)}%) | Phe ${r.lowDifficulty.toUpperCase()}: ${r.lowWins}/${r.finishedGames} (${(r.lowWinShare * 100).toFixed(2)}%)`,
    `Ghế phe cao: ${JSON.stringify(r.highSeatAppearances)} | Ghế phe thấp: ${JSON.stringify(r.lowSeatAppearances)}`,
    `Tính cách phe cao (xuất hiện): ${JSON.stringify(r.highPersonalityAppearances)} | thắng: ${JSON.stringify(r.highWinsByPersonality)}`,
    `Tính cách phe thấp (xuất hiện): ${JSON.stringify(r.lowPersonalityAppearances)} | thắng: ${JSON.stringify(r.lowWinsByPersonality)}`,
  ].join('\n');
}

describe('Mô phỏng đối đầu theo độ khó (2 Khó vs 2 Dễ / 2 Thường)', () => {
  it(
    '2 AI Khó đấu 2 AI Dễ (1.000 ván, xoay ghế & tính cách đều): Khó thắng >= 60% ván phân thắng bại',
    () => {
      const hardVsEasy = simulateDifficultyMatchup({
        games: 1000,
        baseSeed: 20260401,
        highDifficulty: 'hard',
        lowDifficulty: 'easy',
        maxRounds: 500,
      });
      console.log(formatMatchup('2 KHÓ vs 2 DỄ (1.000 VÁN)', hardVsEasy));

      expect(hardVsEasy.errorGames).toBe(0);
      expect(hardVsEasy.highWinShare).toBeGreaterThanOrEqual(0.6);
    },
    180000,
  );

  it(
    '2 AI Khó đấu 2 AI Thường (1.000 ván, xoay ghế & tính cách đều)',
    () => {
      const hardVsNormal = simulateDifficultyMatchup({
        games: 1000,
        baseSeed: 20260501,
        highDifficulty: 'hard',
        lowDifficulty: 'normal',
        maxRounds: 500,
      });
      console.log(formatMatchup('2 KHÓ vs 2 THƯỜNG (1.000 VÁN)', hardVsNormal));

      expect(hardVsNormal.errorGames).toBe(0);
      expect(hardVsNormal.finishedGames + hardVsNormal.drawGames).toBe(1000);
    },
    180000,
  );
});
