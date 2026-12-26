import { describe, expect, it } from 'vitest';
import { simulateSkillBalance } from '../src/ai';

describe('Mô phỏng cân bằng 4 kỹ năng nhân vật (Đợt 5A)', () => {
  it(
    'chạy 1.000 ván đủ 4 nhân vật (xoay ghế & tính cách đều): mỗi người thắng trong 18%–32% ván phân thắng bại',
    () => {
      const result = simulateSkillBalance({
        games: 1000,
        baseSeed: 20260501,
        difficulty: 'normal',
      });

      const lines = Object.values(result.bySkill).map(
        (s) =>
          `  - ${s.characterName} (${s.skillId}): ${s.wins}/${result.finishedGames} (${(s.winShare * 100).toFixed(2)}%) | dùng chủ động: ${s.activeSkillUses} lần`,
      );
      console.log(
        [
          '=== KẾT QUẢ MÔ PHỎNG CÂN BẰNG KỸ NĂNG 4 NHÂN VẬT (1.000 VÁN, ĐỢT 5A) ===',
          `Hoàn tất: ${result.finishedGames} | Hòa (>500 vòng): ${result.drawGames} | Lỗi/kẹt: ${result.errorGames}`,
          `TB vòng (tất cả): ${result.averageRounds.toFixed(2)} | TB (ván kết thúc): ${result.averageRoundsFinishedOnly.toFixed(2)}`,
          `Thắng theo ghế [0..3]: [${result.winsBySeat.join(',')}]`,
          ...lines,
        ].join('\n'),
      );

      expect(result.errorGames).toBe(0);
      expect(result.finishedGames).toBeGreaterThanOrEqual(800);
      for (const s of Object.values(result.bySkill)) {
        expect(s.activeSkillUses).toBeGreaterThan(0);
        expect(s.winShare).toBeGreaterThanOrEqual(0.18);
        expect(s.winShare).toBeLessThanOrEqual(0.32);
      }
    },
    120000,
  );
});
