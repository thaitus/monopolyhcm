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

describe('Kiểm tra độc lập bằng bộ seed mới (holdout)', () => {
  it(
    'holdout 2 Khó vs 2 Dễ (seed 7700001, 1.000 ván)',
    () => {
      const r = simulateDifficultyMatchup({
        games: 1000,
        baseSeed: 7700001,
        highDifficulty: 'hard',
        lowDifficulty: 'easy',
        maxRounds: 500,
      });
      console.log(formatMatchup('SEED MỚI 2 KHÓ vs 2 DỄ (seed 7700001)', r));
      expect(r.errorGames).toBe(0);
      expect(r.finishedGames + r.drawGames).toBe(1000);
    },
    180000,
  );

  it(
    'holdout 2 Khó vs 2 Thường (seed 7800001, 1.000 ván)',
    () => {
      const r = simulateDifficultyMatchup({
        games: 1000,
        baseSeed: 7800001,
        highDifficulty: 'hard',
        lowDifficulty: 'normal',
        maxRounds: 500,
      });
      console.log(formatMatchup('SEED MỚI 2 KHÓ vs 2 THƯỜNG (seed 7800001)', r));
      expect(r.errorGames).toBe(0);
      expect(r.finishedGames + r.drawGames).toBe(1000);
    },
    180000,
  );
});
