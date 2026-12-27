import { describe, expect, it } from 'vitest';
import { SKILL_CHARACTER_IDS, CHARACTER_SKILLS, type CharacterSkillId } from '../src/data';
import {
  simulateDifficultyMatchup,
  simulateSkillBalance,
  type DifficultyMatchupOptions,
  type DifficultyMatchupResult,
  type SkillBalanceOptions,
  type SkillBalanceResult,
} from '../src/ai';

function yieldEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function runSkillBalanceChunked(
  options: SkillBalanceOptions,
  chunkSize = 200,
): Promise<SkillBalanceResult> {
  const totalGames = options.games ?? 1000;
  let finishedGames = 0;
  let drawGames = 0;
  let errorGames = 0;
  let sumRoundsAll = 0;
  let sumRoundsFinished = 0;
  const winsBySeat = [0, 0, 0, 0];
  const wins: Record<CharacterSkillId, number> = {
    player_main: 0,
    co_sau: 0,
    chu_tu: 0,
    anh_bay: 0,
  };
  const uses: Record<CharacterSkillId, number> = {
    player_main: 0,
    co_sau: 0,
    chu_tu: 0,
    anh_bay: 0,
  };
  const tacticUses = { picked: 0, halfRent: 0, stepAdjust: 0, deferDebt: 0 };
  let eventCount = 0;

  for (let start = 0; start < totalGames; start += chunkSize) {
    const count = Math.min(chunkSize, totalGames - start);
    const part = simulateSkillBalance({
      ...options,
      games: count,
      startGameIndex: start,
    });
    finishedGames += part.finishedGames;
    drawGames += part.drawGames;
    errorGames += part.errorGames;
    sumRoundsAll += part.averageRounds * part.totalGames;
    sumRoundsFinished += part.averageRoundsFinishedOnly * part.finishedGames;
    eventCount += part.eventCount;
    tacticUses.picked += part.tacticUses.picked;
    tacticUses.halfRent += part.tacticUses.halfRent;
    tacticUses.stepAdjust += part.tacticUses.stepAdjust;
    tacticUses.deferDebt += part.tacticUses.deferDebt;
    for (let s = 0; s < 4; s += 1) winsBySeat[s] += part.winsBySeat[s] ?? 0;
    for (const id of SKILL_CHARACTER_IDS) {
      wins[id] += part.bySkill[id].wins;
      uses[id] += part.bySkill[id].activeSkillUses;
    }
    await yieldEventLoop();
  }

  const bySkill = {} as SkillBalanceResult['bySkill'];
  for (const id of SKILL_CHARACTER_IDS) {
    bySkill[id] = {
      skillId: id,
      characterName: CHARACTER_SKILLS[id].characterName,
      wins: wins[id],
      winShare: finishedGames > 0 ? wins[id] / finishedGames : 0,
      activeSkillUses: uses[id],
    };
  }

  return {
    totalGames,
    finishedGames,
    drawGames,
    errorGames,
    averageRounds: totalGames > 0 ? sumRoundsAll / totalGames : 0,
    averageRoundsFinishedOnly: finishedGames > 0 ? sumRoundsFinished / finishedGames : 0,
    bySkill,
    winsBySeat,
    tacticUses,
    eventCount,
  };
}

async function runMatchupChunked(
  options: DifficultyMatchupOptions,
  chunkSize = 200,
): Promise<DifficultyMatchupResult> {
  const totalGames = options.games ?? 1000;
  let finishedGames = 0;
  let drawGames = 0;
  let errorGames = 0;
  let highWins = 0;
  let lowWins = 0;
  let sumRoundsAll = 0;
  let sumRoundsFinished = 0;
  const highSeatAppearances = [0, 0, 0, 0];
  const lowSeatAppearances = [0, 0, 0, 0];
  const highPersonalityAppearances = { co_sau: 0, chu_tu: 0, anh_bay: 0 };
  const lowPersonalityAppearances = { co_sau: 0, chu_tu: 0, anh_bay: 0 };
  const highWinsByPersonality = { co_sau: 0, chu_tu: 0, anh_bay: 0 };
  const lowWinsByPersonality = { co_sau: 0, chu_tu: 0, anh_bay: 0 };

  for (let start = 0; start < totalGames; start += chunkSize) {
    const count = Math.min(chunkSize, totalGames - start);
    const part = simulateDifficultyMatchup({
      ...options,
      games: count,
      startGameIndex: start,
    });
    finishedGames += part.finishedGames;
    drawGames += part.drawGames;
    errorGames += part.errorGames;
    highWins += part.highWins;
    lowWins += part.lowWins;
    sumRoundsAll += part.averageRounds * part.totalGames;
    sumRoundsFinished += part.averageRoundsFinishedOnly * part.finishedGames;
    for (let s = 0; s < 4; s += 1) {
      highSeatAppearances[s] += part.highSeatAppearances[s];
      lowSeatAppearances[s] += part.lowSeatAppearances[s];
    }
    for (const p of ['co_sau', 'chu_tu', 'anh_bay'] as const) {
      highPersonalityAppearances[p] += part.highPersonalityAppearances[p];
      lowPersonalityAppearances[p] += part.lowPersonalityAppearances[p];
      highWinsByPersonality[p] += part.highWinsByPersonality[p];
      lowWinsByPersonality[p] += part.lowWinsByPersonality[p];
    }
    await yieldEventLoop();
  }

  return {
    totalGames,
    finishedGames,
    drawGames,
    errorGames,
    highDifficulty: options.highDifficulty,
    lowDifficulty: options.lowDifficulty,
    highWins,
    lowWins,
    highWinShare: finishedGames > 0 ? highWins / finishedGames : 0,
    lowWinShare: finishedGames > 0 ? lowWins / finishedGames : 0,
    averageRounds: totalGames > 0 ? sumRoundsAll / totalGames : 0,
    averageRoundsFinishedOnly: finishedGames > 0 ? sumRoundsFinished / finishedGames : 0,
    highSeatAppearances,
    lowSeatAppearances,
    highPersonalityAppearances,
    lowPersonalityAppearances,
    highWinsByPersonality,
    lowWinsByPersonality,
  };
}

describe('Mô phỏng cân bằng toàn bộ tính năng (Đợt 5B)', () => {
  it(
    'bật tất cả (kỹ năng + sự kiện + thẻ mưu kế) 1.000 ván: 4 nhân vật thắng 18%–32%, hòa <= 10%',
    async () => {
      const result = await runSkillBalanceChunked({
        games: 1000,
        baseSeed: 20260555,
        difficulty: 'normal',
        eventsEnabled: true,
        tacticsEnabled: true,
      });

      const drawRate = result.drawGames / result.totalGames;
      const lines = Object.values(result.bySkill).map(
        (s) =>
          `  - ${s.characterName} (${s.skillId}): ${s.wins}/${result.finishedGames} (${(s.winShare * 100).toFixed(2)}%) | dùng chủ động: ${s.activeSkillUses} lần`,
      );
      console.log(
        [
          '=== KẾT QUẢ MÔ PHỎNG BẬT TẤT CẢ (1.000 VÁN, ĐỢT 5B) ===',
          `Hoàn tất: ${result.finishedGames} | Hòa (>500 vòng): ${result.drawGames} (${(drawRate * 100).toFixed(2)}%) | Lỗi/kẹt: ${result.errorGames}`,
          `TB vòng (tất cả): ${result.averageRounds.toFixed(2)} | TB (ván kết thúc): ${result.averageRoundsFinishedOnly.toFixed(2)}`,
          `Sự kiện đã kích hoạt: ${result.eventCount} | Thẻ mưu kế: chọn ${result.tacticUses.picked}, ½ thuê ${result.tacticUses.halfRent}, ±1 bước ${result.tacticUses.stepAdjust}, hoãn nợ ${result.tacticUses.deferDebt}`,
          `Thắng theo ghế [0..3]: [${result.winsBySeat.join(',')}]`,
          ...lines,
        ].join('\n'),
      );

      expect(result.errorGames).toBe(0);
      expect(drawRate).toBeLessThanOrEqual(0.1);
      for (const s of Object.values(result.bySkill)) {
        expect(s.winShare).toBeGreaterThanOrEqual(0.18);
        expect(s.winShare).toBeLessThanOrEqual(0.32);
      }
    },
    180000,
  );

  it(
    'đo lại 2 Khó đấu 2 Thường (>= 55%) bằng seed mới (9100001)',
    async () => {
      const r = await runMatchupChunked({
        games: 1000,
        baseSeed: 9100001,
        highDifficulty: 'hard',
        lowDifficulty: 'normal',
        maxRounds: 500,
        skillsEnabled: true,
        eventsEnabled: true,
        tacticsEnabled: true,
      });
      console.log(
        [
          '=== SEED MỚI 2 KHÓ vs 2 THƯỜNG (ĐỢT 5B, seed 9100001) ===',
          `Hoàn tất: ${r.finishedGames} | Hòa: ${r.drawGames} (${((r.drawGames / r.totalGames) * 100).toFixed(2)}%) | Lỗi: ${r.errorGames}`,
          `TB vòng: ${r.averageRounds.toFixed(2)} (kết thúc: ${r.averageRoundsFinishedOnly.toFixed(2)})`,
          `Phe KHÓ: ${r.highWins}/${r.finishedGames} (${(r.highWinShare * 100).toFixed(2)}%) | Phe THƯỜNG: ${r.lowWins}/${r.finishedGames} (${(r.lowWinShare * 100).toFixed(2)}%)`,
        ].join('\n'),
      );
      expect(r.errorGames).toBe(0);
      expect(r.highWinShare).toBeGreaterThanOrEqual(0.55);
    },
    180000,
  );

  it(
    'đo lại 2 Khó đấu 2 Dễ (>= 60%) bằng seed mới (9200001)',
    async () => {
      const r = await runMatchupChunked({
        games: 1000,
        baseSeed: 9200001,
        highDifficulty: 'hard',
        lowDifficulty: 'easy',
        maxRounds: 500,
        skillsEnabled: true,
        eventsEnabled: true,
        tacticsEnabled: true,
      });
      console.log(
        [
          '=== SEED MỚI 2 KHÓ vs 2 DỄ (ĐỢT 5B, seed 9200001) ===',
          `Hoàn tất: ${r.finishedGames} | Hòa: ${r.drawGames} (${((r.drawGames / r.totalGames) * 100).toFixed(2)}%) | Lỗi: ${r.errorGames}`,
          `TB vòng: ${r.averageRounds.toFixed(2)} (kết thúc: ${r.averageRoundsFinishedOnly.toFixed(2)})`,
          `Phe KHÓ: ${r.highWins}/${r.finishedGames} (${(r.highWinShare * 100).toFixed(2)}%) | Phe DỄ: ${r.lowWins}/${r.finishedGames} (${(r.lowWinShare * 100).toFixed(2)}%)`,
        ].join('\n'),
      );
      expect(r.errorGames).toBe(0);
      expect(r.highWinShare).toBeGreaterThanOrEqual(0.6);
    },
    180000,
  );
});
