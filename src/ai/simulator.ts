import {
  AI_PERSONALITY_IDS,
  AI_PROFILES,
  AI_TUNING,
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_ESTIMATION,
  CHARACTER_SKILLS,
  SKILL_CHARACTER_IDS,
  type AiDifficulty,
  type AiPersonalityId,
  type CampaignChapterId,
  type CharacterSkillId,
} from '../data';
import {
  applyAction,
  createGame,
  createRngState,
  getDecisionPlayerId,
} from '../core';
import { chooseAiAction, type AiAgentConfig, type AiTurnMemory } from './engine';

export interface SimulationOptions {
  games?: number;
  baseSeed?: number;
  difficulty?: AiDifficulty;
  maxRounds?: number;
  maxStepsPerGame?: number;
  /** Nếu truyền vào 3 hoặc 4 tính cách sẽ dùng cố định (vẫn xoay vòng chỗ ngồi). */
  fixedLineup?: readonly AiPersonalityId[];
}

export interface PersonalityStats {
  personality: AiPersonalityId;
  displayName: string;
  appearances: number;
  wins: number;
  winRatePerGame: number;
  winShare: number;
}

export interface SimulationResult {
  totalGames: number;
  finishedGames: number;
  drawGames: number;
  errorGames: number;
  averageRounds: number;
  averageRoundsFinishedOnly: number;
  minRounds: number;
  maxRounds: number;
  totalSteps: number;
  byPersonality: Record<AiPersonalityId, PersonalityStats>;
  winsBySeat: number[];
}

/**
 * Chạy mô phỏng AI đấu AI (mặc định 1.000 ván, tối đa 500 vòng/ván -> quá thì hòa).
 * Xoay vòng vị trí ngồi và luân phiên suất thứ 4 giữa 3 tính cách để không thiên vị lượt đi đầu.
 */
export function simulateAiMatches(options: SimulationOptions = {}): SimulationResult {
  const totalGames = options.games ?? 1000;
  const baseSeed = options.baseSeed ?? 20260301;
  const difficulty: AiDifficulty = options.difficulty ?? 'normal';
  const maxRounds = options.maxRounds ?? AI_TUNING.simulationMaxRounds;
  const maxStepsPerGame = options.maxStepsPerGame ?? AI_TUNING.simulationMaxStepsPerGame;

  const appearances: Record<AiPersonalityId, number> = {
    co_sau: 0,
    chu_tu: 0,
    anh_bay: 0,
  };
  const wins: Record<AiPersonalityId, number> = {
    co_sau: 0,
    chu_tu: 0,
    anh_bay: 0,
  };
  const winsBySeat: number[] = [0, 0, 0, 0];

  let finishedGames = 0;
  let drawGames = 0;
  let errorGames = 0;
  let sumRoundsAll = 0;
  let sumRoundsFinished = 0;
  let minRounds = Number.POSITIVE_INFINITY;
  let maxRoundsObserved = 0;
  let totalSteps = 0;

  for (let gameIdx = 0; gameIdx < totalGames; gameIdx += 1) {
    // Luân phiên suất thứ 4 đều giữa 3 tính cách và xoay ghế mỗi ván
    const rawLineup: AiPersonalityId[] = options.fixedLineup
      ? [...options.fixedLineup]
      : [
          AI_PERSONALITY_IDS[0],
          AI_PERSONALITY_IDS[1],
          AI_PERSONALITY_IDS[2],
          AI_PERSONALITY_IDS[gameIdx % AI_PERSONALITY_IDS.length],
        ];

    const seatShift = gameIdx % rawLineup.length;
    const lineup: AiPersonalityId[] = rawLineup.map(
      (_, idx) => rawLineup[(idx + seatShift) % rawLineup.length],
    );

    const agents: AiAgentConfig[] = lineup.map((personality) => ({
      personality,
      difficulty,
    }));

    for (const p of lineup) {
      appearances[p] += 1;
    }

    let state = createGame({
      seed: baseSeed + gameIdx * 97,
      players: lineup.map((p, idx) => ({
        name: `${AI_PROFILES[p].displayName} #${idx + 1}`,
      })),
    });

    const memories: (AiTurnMemory | undefined)[] = lineup.map(() => undefined);
    let aiRng = createRngState(baseSeed + 777777 + gameIdx * 131);

    let steps = 0;
    let gameErrored = false;

    while (state.phase !== 'game_over' && state.round <= maxRounds && steps < maxStepsPerGame) {
      const decisionId = getDecisionPlayerId(state);
      if (decisionId === null) {
        gameErrored = true;
        break;
      }

      const decision = chooseAiAction(state, decisionId, agents[decisionId], aiRng, memories[decisionId]);
      aiRng = decision.rng;
      memories[decisionId] = decision.memory;

      const applied = applyAction(state, decisionId, decision.action);
      if (!applied.ok) {
        gameErrored = true;
        break;
      }

      state = applied.state;
      steps += 1;
      totalSteps += 1;
    }

    const roundsPlayed = Math.min(state.round, maxRounds);
    sumRoundsAll += roundsPlayed;
    minRounds = Math.min(minRounds, roundsPlayed);
    maxRoundsObserved = Math.max(maxRoundsObserved, roundsPlayed);

    if (gameErrored || steps >= maxStepsPerGame) {
      errorGames += 1;
    } else if (state.phase === 'game_over' && state.winnerId !== null) {
      finishedGames += 1;
      sumRoundsFinished += roundsPlayed;
      const winPersonality = lineup[state.winnerId];
      wins[winPersonality] += 1;
      winsBySeat[state.winnerId] = (winsBySeat[state.winnerId] ?? 0) + 1;
    } else {
      drawGames += 1;
    }
  }

  const byPersonality = {} as Record<AiPersonalityId, PersonalityStats>;
  for (const id of AI_PERSONALITY_IDS) {
    byPersonality[id] = {
      personality: id,
      displayName: AI_PROFILES[id].displayName,
      appearances: appearances[id],
      wins: wins[id],
      winRatePerGame: appearances[id] > 0 ? wins[id] / appearances[id] : 0,
      winShare: finishedGames > 0 ? wins[id] / finishedGames : 0,
    };
  }

  return {
    totalGames,
    finishedGames,
    drawGames,
    errorGames,
    averageRounds: totalGames > 0 ? sumRoundsAll / totalGames : 0,
    averageRoundsFinishedOnly: finishedGames > 0 ? sumRoundsFinished / finishedGames : 0,
    minRounds: Number.isFinite(minRounds) ? minRounds : 0,
    maxRounds: maxRoundsObserved,
    totalSteps,
    byPersonality,
    winsBySeat,
  };
}

export interface DifficultyMatchupOptions {
  games?: number;
  baseSeed?: number;
  highDifficulty: AiDifficulty;
  lowDifficulty: AiDifficulty;
  maxRounds?: number;
  maxStepsPerGame?: number;
  skillsEnabled?: boolean;
  eventsEnabled?: boolean;
  tacticsEnabled?: boolean;
  startGameIndex?: number;
}

export interface DifficultyMatchupResult {
  totalGames: number;
  finishedGames: number;
  drawGames: number;
  errorGames: number;
  highDifficulty: AiDifficulty;
  lowDifficulty: AiDifficulty;
  highWins: number;
  lowWins: number;
  highWinShare: number;
  lowWinShare: number;
  averageRounds: number;
  averageRoundsFinishedOnly: number;
  highSeatAppearances: number[];
  lowSeatAppearances: number[];
  highPersonalityAppearances: Record<AiPersonalityId, number>;
  lowPersonalityAppearances: Record<AiPersonalityId, number>;
  highWinsByPersonality: Record<AiPersonalityId, number>;
  lowWinsByPersonality: Record<AiPersonalityId, number>;
}

const HARD_SEAT_PAIRS: readonly (readonly [number, number])[] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
];

/**
 * Mô phỏng đối đầu 2 AI mức cao vs 2 AI mức thấp.
 * Xoay đều 6 tổ hợp cặp ghế (mỗi ghế 50/50) và xoay vòng 3 tính cách đều cho cả hai phe.
 */
export function simulateDifficultyMatchup(
  options: DifficultyMatchupOptions,
): DifficultyMatchupResult {
  const totalGames = options.games ?? 1000;
  const baseSeed = options.baseSeed ?? 20260399;
  const maxRounds = options.maxRounds ?? AI_TUNING.simulationMaxRounds;
  const maxStepsPerGame = options.maxStepsPerGame ?? AI_TUNING.simulationMaxStepsPerGame;
  const { highDifficulty, lowDifficulty } = options;

  let finishedGames = 0;
  let drawGames = 0;
  let errorGames = 0;
  let highWins = 0;
  let lowWins = 0;
  let sumRoundsAll = 0;
  let sumRoundsFinished = 0;

  const highSeatAppearances = [0, 0, 0, 0];
  const lowSeatAppearances = [0, 0, 0, 0];
  const highPersonalityAppearances: Record<AiPersonalityId, number> = {
    co_sau: 0,
    chu_tu: 0,
    anh_bay: 0,
  };
  const lowPersonalityAppearances: Record<AiPersonalityId, number> = {
    co_sau: 0,
    chu_tu: 0,
    anh_bay: 0,
  };
  const highWinsByPersonality: Record<AiPersonalityId, number> = {
    co_sau: 0,
    chu_tu: 0,
    anh_bay: 0,
  };
  const lowWinsByPersonality: Record<AiPersonalityId, number> = {
    co_sau: 0,
    chu_tu: 0,
    anh_bay: 0,
  };

  const startGameIndex = options.startGameIndex ?? 0;
  for (let gameIdx = startGameIndex; gameIdx < startGameIndex + totalGames; gameIdx += 1) {
    const rawLineup: AiPersonalityId[] = [
      AI_PERSONALITY_IDS[0],
      AI_PERSONALITY_IDS[1],
      AI_PERSONALITY_IDS[2],
      AI_PERSONALITY_IDS[gameIdx % AI_PERSONALITY_IDS.length],
    ];
    const seatShift = Math.floor(gameIdx / 6) % 4;
    const lineup: AiPersonalityId[] = rawLineup.map(
      (_, idx) => rawLineup[(idx + seatShift) % 4],
    );

    const pair = HARD_SEAT_PAIRS[gameIdx % HARD_SEAT_PAIRS.length];
    const difficulties: AiDifficulty[] = [0, 1, 2, 3].map((seat) =>
      seat === pair[0] || seat === pair[1] ? highDifficulty : lowDifficulty,
    );

    for (let seat = 0; seat < 4; seat += 1) {
      if (difficulties[seat] === highDifficulty) {
        highSeatAppearances[seat] += 1;
        highPersonalityAppearances[lineup[seat]] += 1;
      } else {
        lowSeatAppearances[seat] += 1;
        lowPersonalityAppearances[lineup[seat]] += 1;
      }
    }

    const agents: AiAgentConfig[] = lineup.map((personality, seat) => ({
      personality,
      difficulty: difficulties[seat],
    }));

    let state = createGame({
      seed: baseSeed + gameIdx * 101,
      skillsEnabled: options.skillsEnabled ?? false,
      eventsEnabled: options.eventsEnabled ?? false,
      tacticsEnabled: options.tacticsEnabled ?? false,
      players: lineup.map((p, idx) => ({
        name: `${AI_PROFILES[p].displayName} (${difficulties[idx]}) #${idx + 1}`,
        skillId: options.skillsEnabled
          ? SKILL_CHARACTER_IDS[(idx + seatShift) % SKILL_CHARACTER_IDS.length]
          : null,
      })),
    });

    const memories: (AiTurnMemory | undefined)[] = lineup.map(() => undefined);
    let aiRng = createRngState(baseSeed + 555555 + gameIdx * 137);
    let steps = 0;
    let gameErrored = false;

    while (state.phase !== 'game_over' && state.round <= maxRounds && steps < maxStepsPerGame) {
      const decisionId = getDecisionPlayerId(state);
      if (decisionId === null) {
        gameErrored = true;
        break;
      }

      const decision = chooseAiAction(state, decisionId, agents[decisionId], aiRng, memories[decisionId]);
      aiRng = decision.rng;
      memories[decisionId] = decision.memory;

      const applied = applyAction(state, decisionId, decision.action);
      if (!applied.ok) {
        gameErrored = true;
        break;
      }

      state = applied.state;
      steps += 1;
    }

    const roundsPlayed = Math.min(state.round, maxRounds);
    sumRoundsAll += roundsPlayed;

    if (gameErrored || steps >= maxStepsPerGame) {
      errorGames += 1;
    } else if (state.phase === 'game_over' && state.winnerId !== null) {
      finishedGames += 1;
      sumRoundsFinished += roundsPlayed;
      const winSeat = state.winnerId;
      const winPersonality = lineup[winSeat];
      if (difficulties[winSeat] === highDifficulty) {
        highWins += 1;
        highWinsByPersonality[winPersonality] += 1;
      } else {
        lowWins += 1;
        lowWinsByPersonality[winPersonality] += 1;
      }
    } else {
      drawGames += 1;
    }
  }

  return {
    totalGames,
    finishedGames,
    drawGames,
    errorGames,
    highDifficulty,
    lowDifficulty,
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

export interface SkillBalanceOptions {
  games?: number;
  baseSeed?: number;
  difficulty?: AiDifficulty;
  maxRounds?: number;
  maxStepsPerGame?: number;
  /** Nếu truyền true sẽ gắn tính cách gốc cố định cho từng nhân vật (Minh dùng xoay vòng). */
  canonicalPersonalities?: boolean;
  eventsEnabled?: boolean;
  tacticsEnabled?: boolean;
  startGameIndex?: number;
}

export interface SkillCharacterStats {
  skillId: CharacterSkillId;
  characterName: string;
  wins: number;
  winShare: number;
  activeSkillUses: number;
}

export interface SkillBalanceResult {
  totalGames: number;
  finishedGames: number;
  drawGames: number;
  errorGames: number;
  averageRounds: number;
  averageRoundsFinishedOnly: number;
  bySkill: Record<CharacterSkillId, SkillCharacterStats>;
  winsBySeat: number[];
  tacticUses: {
    picked: number;
    halfRent: number;
    stepAdjust: number;
    deferDebt: number;
  };
  eventCount: number;
}

/**
 * Mô phỏng 1.000 ván đủ 4 nhân vật với kỹ năng bật (`skillsEnabled: true`).
 * Xoay đều chỗ ngồi [0..3] và (mặc định) xoay đều tính cách AI để đo cân bằng kỹ năng thuần.
 */
export function simulateSkillBalance(options: SkillBalanceOptions = {}): SkillBalanceResult {
  const totalGames = options.games ?? 1000;
  const baseSeed = options.baseSeed ?? 20260501;
  const difficulty: AiDifficulty = options.difficulty ?? 'normal';
  const maxRounds = options.maxRounds ?? AI_TUNING.simulationMaxRounds;
  const maxStepsPerGame = options.maxStepsPerGame ?? AI_TUNING.simulationMaxStepsPerGame;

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
  const tacticUses = {
    picked: 0,
    halfRent: 0,
    stepAdjust: 0,
    deferDebt: 0,
  };
  let eventCount = 0;
  const winsBySeat = [0, 0, 0, 0];

  let finishedGames = 0;
  let drawGames = 0;
  let errorGames = 0;
  let sumRoundsAll = 0;
  let sumRoundsFinished = 0;

  const startGameIndex = options.startGameIndex ?? 0;
  for (let gameIdx = startGameIndex; gameIdx < startGameIndex + totalGames; gameIdx += 1) {
    const seatShift = gameIdx % 4;
    const skillLineup: CharacterSkillId[] = [0, 1, 2, 3].map(
      (seat) => SKILL_CHARACTER_IDS[(seat + seatShift) % 4],
    );

    const pShift = Math.floor(gameIdx / 4) % AI_PERSONALITY_IDS.length;
    const agents: AiAgentConfig[] = skillLineup.map((skillId, seat) => {
      if (options.canonicalPersonalities) {
        if (skillId === 'co_sau') return { personality: 'co_sau', difficulty };
        if (skillId === 'chu_tu') return { personality: 'chu_tu', difficulty };
        if (skillId === 'anh_bay') return { personality: 'anh_bay', difficulty };
      }
      const pIdx = (seat + pShift) % AI_PERSONALITY_IDS.length;
      return { personality: AI_PERSONALITY_IDS[pIdx], difficulty };
    });

    let state = createGame({
      seed: baseSeed + gameIdx * 103,
      skillsEnabled: true,
      eventsEnabled: options.eventsEnabled ?? false,
      tacticsEnabled: options.tacticsEnabled ?? false,
      players: skillLineup.map((skillId) => ({
        name: CHARACTER_SKILLS[skillId].characterName,
        skillId,
      })),
    });

    const memories: (AiTurnMemory | undefined)[] = [undefined, undefined, undefined, undefined];
    let aiRng = createRngState(baseSeed + 888888 + gameIdx * 149);
    let steps = 0;
    let gameErrored = false;

    while (state.phase !== 'game_over' && state.round <= maxRounds && steps < maxStepsPerGame) {
      const decisionId = getDecisionPlayerId(state);
      if (decisionId === null) {
        gameErrored = true;
        break;
      }

      const decision = chooseAiAction(state, decisionId, agents[decisionId], aiRng, memories[decisionId]);
      aiRng = decision.rng;
      memories[decisionId] = decision.memory;

      if (decision.action.type === 'use_active_skill') {
        uses[skillLineup[decisionId]] += 1;
      } else if (decision.action.type === 'pick_tactic_card' && decision.action.cardId !== null) {
        tacticUses.picked += 1;
      } else if (decision.action.type === 'use_tactic_half_rent') {
        tacticUses.halfRent += 1;
      } else if (decision.action.type === 'choose_step_adjust' && decision.action.delta !== 0) {
        tacticUses.stepAdjust += 1;
      } else if (decision.action.type === 'use_tactic_defer_debt') {
        tacticUses.deferDebt += 1;
      }

      const prevLogLen = state.log.length;
      const applied = applyAction(state, decisionId, decision.action);
      if (!applied.ok) {
        gameErrored = true;
        break;
      }
      state = applied.state;
      for (let i = prevLogLen; i < state.log.length; i += 1) {
        if (state.log[i].type === 'event' && state.log[i].message.includes('Sự kiện bắt đầu:')) {
          eventCount += 1;
        }
      }
      steps += 1;
    }

    const roundsPlayed = Math.min(state.round, maxRounds);
    sumRoundsAll += roundsPlayed;

    if (gameErrored || steps >= maxStepsPerGame) {
      errorGames += 1;
    } else if (state.phase === 'game_over' && state.winnerId !== null) {
      finishedGames += 1;
      sumRoundsFinished += roundsPlayed;
      const winSkill = skillLineup[state.winnerId];
      wins[winSkill] += 1;
      winsBySeat[state.winnerId] = (winsBySeat[state.winnerId] ?? 0) + 1;
    } else {
      drawGames += 1;
    }
  }

  const bySkill = {} as Record<CharacterSkillId, SkillCharacterStats>;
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

export interface CampaignSimulationOptions {
  chapterId: CampaignChapterId;
  games?: number;
  baseSeed?: number;
  maxStepsPerGame?: number;
  humanDifficulty?: AiDifficulty;
}

export interface CampaignSimulationResult {
  chapterId: CampaignChapterId;
  targetNetWorth: number;
  maxRounds: number;
  totalGames: number;
  wins: number;
  lossesBankrupt: number;
  lossesTimeout: number;
  errorGames: number;
  winRate: number;
  averageRounds: number;
  averageRoundsWonOnly: number;
  estimatedMinutesAt1x: number;
}

/**
 * Mô phỏng chiến dịch với AI Thường đóng vai người chơi (mặc định 500 ván / chương).
 * Xoay đều tính cách AI cho người chơi và độ khó của 3 đối thủ để kết quả khách quan.
 */
export function simulateCampaignChapter(
  options: CampaignSimulationOptions,
): CampaignSimulationResult {
  const cfg = CAMPAIGN_CHAPTERS[options.chapterId];
  const totalGames = options.games ?? 500;
  const baseSeed = options.baseSeed ?? 20260600 + cfg.chapterNumber * 10000;
  const maxStepsPerGame = options.maxStepsPerGame ?? AI_TUNING.simulationMaxStepsPerGame;
  const humanDifficulty: AiDifficulty = options.humanDifficulty ?? 'normal';

  let wins = 0;
  let lossesBankrupt = 0;
  let lossesTimeout = 0;
  let errorGames = 0;
  let sumRoundsAll = 0;
  let sumRoundsWon = 0;

  for (let gameIdx = 0; gameIdx < totalGames; gameIdx += 1) {
    const humanPersonality = AI_PERSONALITY_IDS[gameIdx % AI_PERSONALITY_IDS.length];

    const agents: AiAgentConfig[] = [
      { personality: humanPersonality, difficulty: humanDifficulty },
      ...cfg.opponents.map((op) => ({
        personality: op.personality,
        difficulty: op.difficulty,
      })),
    ];

    let state = createGame({
      seed: baseSeed + gameIdx * 109,
      campaignChapterId: options.chapterId,
      campaignHumanPlayerId: 0,
      players: [
        { name: CHARACTER_SKILLS.player_main.characterName, skillId: 'player_main' },
        ...cfg.opponents.map((op) => ({
          name: CHARACTER_SKILLS[op.skillId].characterName,
          skillId: op.skillId,
        })),
      ],
    });

    const memories: (AiTurnMemory | undefined)[] = agents.map(() => undefined);
    let aiRng = createRngState(baseSeed + 666666 + gameIdx * 151);
    let steps = 0;
    let gameErrored = false;

    while (state.phase !== 'game_over' && steps < maxStepsPerGame) {
      const decisionId = getDecisionPlayerId(state);
      if (decisionId === null) {
        gameErrored = true;
        break;
      }

      const decision = chooseAiAction(
        state,
        decisionId,
        agents[decisionId],
        aiRng,
        memories[decisionId],
      );
      aiRng = decision.rng;
      memories[decisionId] = decision.memory;

      const applied = applyAction(state, decisionId, decision.action);
      if (!applied.ok) {
        gameErrored = true;
        break;
      }
      state = applied.state;
      steps += 1;
    }

    const roundsPlayed = Math.min(state.round, cfg.maxRounds);
    sumRoundsAll += roundsPlayed;

    if (gameErrored || steps >= maxStepsPerGame || state.phase !== 'game_over') {
      errorGames += 1;
    } else if (state.campaign?.outcome === 'win') {
      wins += 1;
      sumRoundsWon += roundsPlayed;
    } else if (state.campaign?.outcome === 'lose_bankrupt') {
      lossesBankrupt += 1;
    } else if (state.campaign?.outcome === 'lose_timeout') {
      lossesTimeout += 1;
    } else {
      errorGames += 1;
    }
  }

  const averageRounds = totalGames > 0 ? sumRoundsAll / totalGames : 0;

  return {
    chapterId: options.chapterId,
    targetNetWorth: cfg.targetNetWorth,
    maxRounds: cfg.maxRounds,
    totalGames,
    wins,
    lossesBankrupt,
    lossesTimeout,
    errorGames,
    winRate: totalGames > 0 ? wins / totalGames : 0,
    averageRounds,
    averageRoundsWonOnly: wins > 0 ? sumRoundsWon / wins : 0,
    estimatedMinutesAt1x: averageRounds * CAMPAIGN_ESTIMATION.minutesPerRoundAt1x,
  };
}

