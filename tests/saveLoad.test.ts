import { describe, expect, it } from 'vitest';
import {
  SAVE_FORMAT_VERSION,
  applyAction,
  characterIdToAiPersonality,
  createDefaultPlayerProgress,
  createDefaultSeatDrafts,
  createGame,
  createGameSaveEnvelope,
  createMatchTrackingState,
  createRngState,
  getDecisionPlayerId,
  parseGameSave,
  serializeGameSave,
  swapSeatCharacter,
  updateProgressFromAction,
  type GameAction,
  type GameState,
  type RngState,
  type SavedSeatConfig,
  type SerializedAiTurnMemory,
} from '../src/core';
import { chooseAiAction, pickAiDialogue, type AiTurnMemory } from '../src/ai';
import {
  deleteSaveSlot,
  listAllSaveSlots,
  markCampaignChapterCompleted,
  readCampaignProgress,
  readSaveSlot,
  writeSaveSlot,
} from '../src/ui/storage';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

function serializeMemories(memories: (AiTurnMemory | undefined)[]): (SerializedAiTurnMemory | null)[] {
  return memories.map((m) =>
    m
      ? {
          turnKey: m.turnKey,
          actionsTaken: m.actionsTaken,
          tradeProposals: m.tradeProposals,
          mortgagedTiles: Array.from(m.mortgagedTiles),
          unmortgagedTiles: Array.from(m.unmortgagedTiles),
          proposedTradeKeys: Array.from(m.proposedTradeKeys),
        }
      : null,
  );
}

function deserializeMemories(
  raw: readonly (SerializedAiTurnMemory | null)[] | undefined,
  count: number,
): (AiTurnMemory | undefined)[] {
  return Array.from({ length: count }, (_, i) => {
    const item = raw?.[i];
    if (!item) return undefined;
    return {
      turnKey: item.turnKey,
      actionsTaken: item.actionsTaken,
      tradeProposals: item.tradeProposals,
      mortgagedTiles: new Set(item.mortgagedTiles),
      unmortgagedTiles: new Set(item.unmortgagedTiles),
      proposedTradeKeys: new Set(item.proposedTradeKeys),
    };
  });
}

function stepAiGame(
  state: GameState,
  seats: readonly SavedSeatConfig[],
  aiRng: RngState,
  memories: (AiTurnMemory | undefined)[],
  steps: number,
): {
  state: GameState;
  aiRng: RngState;
  memories: (AiTurnMemory | undefined)[];
  actions: Array<{ playerId: number; action: GameAction }>;
} {
  let curState = state;
  let curRng = aiRng;
  const curMemories = [...memories];
  const actions: Array<{ playerId: number; action: GameAction }> = [];

  for (let i = 0; i < steps; i += 1) {
    if (curState.phase === 'game_over') break;
    const decisionId = getDecisionPlayerId(curState);
    if (decisionId === null) break;
    const seat = seats[decisionId];
    const decision = chooseAiAction(
      curState,
      decisionId,
      { personality: seat.personality, difficulty: seat.difficulty },
      curRng,
      curMemories[decisionId],
    );
    curRng = decision.rng;
    curMemories[decisionId] = decision.memory;
    const res = applyAction(curState, decisionId, decision.action);
    expect(res.ok).toBe(true);
    curState = res.state;
    actions.push({ playerId: decisionId, action: decision.action });
  }

  return { state: curState, aiRng: curRng, memories: curMemories, actions };
}

describe('Đợt 6A: Chọn nhân vật tự do & Lưu/Tải ván đấu có phiên bản', () => {
  it('hoán đổi nhân vật tự do cho Ghế 1 luôn giữ đủ 4 nhân vật không trùng và bảo toàn tên tự đặt', () => {
    let drafts = createDefaultSeatDrafts();
    expect(drafts.map((d) => d.characterId)).toEqual(['player_main', 'co_sau', 'chu_tu', 'anh_bay']);

    // Người chơi chọn Cô Sáu ở Ghế 1 -> Cô Sáu lên Ghế 1, Minh tự chuyển sang Ghế 2, tên mặc định tự đổi theo
    drafts = swapSeatCharacter(drafts, 0, 'co_sau');
    expect(drafts.map((d) => d.characterId)).toEqual(['co_sau', 'player_main', 'chu_tu', 'anh_bay']);
    expect(drafts[0].name).toBe('Cô Sáu Đất Vàng');
    expect(drafts[1].name).toBe('Minh Sài Gòn');

    // Người chơi gõ tên riêng "Hùng Quận 4" cho Ghế 1 rồi đổi sang Anh Bảy -> giữ nguyên tên riêng "Hùng Quận 4"
    drafts[0].name = 'Hùng Quận 4';
    drafts = swapSeatCharacter(drafts, 0, 'anh_bay');
    expect(drafts.map((d) => d.characterId)).toEqual(['anh_bay', 'player_main', 'chu_tu', 'co_sau']);
    expect(drafts[0].name).toBe('Hùng Quận 4');
    expect(drafts[3].name).toBe('Cô Sáu Đất Vàng');
    expect(new Set(drafts.map((d) => d.characterId)).size).toBe(4);

    // Minh khi sang ghế AI vẫn nói đúng bộ thoại của Minh
    const rng = createRngState(12345);
    const minhLine = pickAiDialogue(characterIdToAiPersonality('player_main'), 'buy', rng, 'player_main');
    expect(minhLine.line.text.length).toBeGreaterThan(0);
  });

  it('lưu → tải → chơi tiếp 50 bước cho kết quả và chuỗi PRNG khớp 100% bit-for-bit', () => {
    const seats: SavedSeatConfig[] = [
      { characterId: 'co_sau', isAi: false, personality: 'co_sau', difficulty: 'hard' },
      { characterId: 'player_main', isAi: true, personality: 'chu_tu', difficulty: 'normal' },
      { characterId: 'anh_bay', isAi: true, personality: 'anh_bay', difficulty: 'normal' },
      { characterId: 'chu_tu', isAi: true, personality: 'chu_tu', difficulty: 'easy' },
    ];

    const seed = 20260601;
    const initial = createGame({
      seed,
      skillsEnabled: true,
      eventsEnabled: true,
      tacticsEnabled: true,
      players: [
        { name: 'Cô Sáu Người Chơi', skillId: 'co_sau' },
        { name: 'Minh AI', skillId: 'player_main' },
        { name: 'Anh Bảy AI', skillId: 'anh_bay' },
        { name: 'Chú Tư AI', skillId: 'chu_tu' },
      ],
    });

    // Tiến 40 bước vào giữa ván đấu
    const warmup = stepAiGame(
      initial,
      seats,
      createRngState(seed + 991122),
      [undefined, undefined, undefined, undefined],
      40,
    );

    // Xuất ra chuỗi JSON rồi đọc lại qua parseGameSave
    const envelope = createGameSaveEnvelope({
      state: warmup.state,
      seats,
      aiRng: warmup.aiRng,
      aiMemories: serializeMemories(warmup.memories),
      seed,
      speedMultiplier: 2,
      skipAnimations: false,
      savedAt: '2026-12-27T10:30:00.000Z',
    });
    expect(envelope.version).toBe(SAVE_FORMAT_VERSION);

    const json = serializeGameSave(envelope, true);
    const parsed = parseGameSave(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    // Nhánh A: chơi tiếp thẳng trên bộ nhớ gốc 50 bước
    const branchOriginal = stepAiGame(warmup.state, seats, warmup.aiRng, warmup.memories, 50);

    // Nhánh B: chơi tiếp từ dữ liệu vừa tải lại 50 bước
    const restoredMemories = deserializeMemories(
      parsed.save.aiMemories,
      parsed.save.state.players.length,
    );
    const branchLoaded = stepAiGame(
      parsed.save.state,
      parsed.save.seats,
      parsed.save.aiRng,
      restoredMemories,
      50,
    );

    expect(branchLoaded.actions).toEqual(branchOriginal.actions);
    expect(branchLoaded.aiRng).toEqual(branchOriginal.aiRng);
    expect(branchLoaded.state).toEqual(branchOriginal.state);
  });

  it('từ chối an toàn (không sập, báo lỗi rõ) khi file lưu sai phiên bản hoặc bị hỏng', () => {
    const seats: SavedSeatConfig[] = [
      { characterId: 'player_main', isAi: false, personality: 'chu_tu', difficulty: 'normal' },
      { characterId: 'co_sau', isAi: true, personality: 'co_sau', difficulty: 'normal' },
    ];
    const baseSave = createGameSaveEnvelope({
      state: createGame({
        seed: 777,
        players: [
          { name: 'Minh', skillId: 'player_main' },
          { name: 'Cô Sáu', skillId: 'co_sau' },
        ],
      }),
      seats,
      aiRng: createRngState(888),
    });

    // 1. JSON vỡ cú pháp hoặc rỗng
    const emptyRes = parseGameSave('   ');
    expect(emptyRes.ok).toBe(false);
    if (!emptyRes.ok) expect(emptyRes.code).toBe('invalid_json');

    const brokenJsonRes = parseGameSave('{"version": 1, "magic": ');
    expect(brokenJsonRes.ok).toBe(false);
    if (!brokenJsonRes.ok) expect(brokenJsonRes.code).toBe('invalid_json');

    // 2. Phiên bản cũ (v0) & phiên bản tương lai (v99)
    const oldVerRes = parseGameSave(JSON.stringify({ ...baseSave, version: 0 }));
    expect(oldVerRes.ok).toBe(false);
    if (!oldVerRes.ok) {
      expect(oldVerRes.code).toBe('unsupported_version');
      expect(oldVerRes.error).toContain('phiên bản cũ (v0)');
    }

    const futureVerRes = parseGameSave(JSON.stringify({ ...baseSave, version: 99 }));
    expect(futureVerRes.ok).toBe(false);
    if (!futureVerRes.ok) {
      expect(futureVerRes.code).toBe('unsupported_version');
      expect(futureVerRes.error).toContain('phiên bản mới hơn (v99)');
    }

    // 3. Thiếu version hoặc sai magic
    const noVerRes = parseGameSave(JSON.stringify({ ...baseSave, version: '1' }));
    expect(noVerRes.ok).toBe(false);
    if (!noVerRes.ok) expect(noVerRes.code).toBe('invalid_schema');

    const wrongMagicRes = parseGameSave(JSON.stringify({ ...baseSave, magic: 'other-game' }));
    expect(wrongMagicRes.ok).toBe(false);
    if (!wrongMagicRes.ok) expect(wrongMagicRes.code).toBe('invalid_schema');

    // 4. Dữ liệu bàn cờ hỏng bên trong (số nhà vượt giới hạn / pha đấu giá thiếu pendingAuction / PRNG âm)
    const badHouses = structuredClone(baseSave);
    badHouses.state.properties[1].houses = 9;
    expect(parseGameSave(JSON.stringify(badHouses)).ok).toBe(false);

    const badPhase = structuredClone(baseSave);
    badPhase.state.phase = 'auction';
    badPhase.state.pendingAuction = null;
    expect(parseGameSave(JSON.stringify(badPhase)).ok).toBe(false);

    const badRng = structuredClone(baseSave);
    badRng.state.rng.state = -5;
    expect(parseGameSave(JSON.stringify(badRng)).ok).toBe(false);
  });

  it('quản lý ô Tự động lưu và 3 ô lưu trình duyệt không bị sập kể cả khi localStorage có dữ liệu hỏng', () => {
    const storage = new MemoryStorage();
    const seats: SavedSeatConfig[] = [
      { characterId: 'anh_bay', isAi: false, personality: 'anh_bay', difficulty: 'normal' },
      { characterId: 'co_sau', isAi: true, personality: 'co_sau', difficulty: 'normal' },
      { characterId: 'chu_tu', isAi: true, personality: 'chu_tu', difficulty: 'normal' },
      { characterId: 'player_main', isAi: true, personality: 'chu_tu', difficulty: 'normal' },
    ];
    const save1 = createGameSaveEnvelope({
      state: createGame({
        seed: 4242,
        skillsEnabled: true,
        players: [
          { name: 'Anh Bảy', skillId: 'anh_bay' },
          { name: 'Cô Sáu', skillId: 'co_sau' },
          { name: 'Chú Tư', skillId: 'chu_tu' },
          { name: 'Minh', skillId: 'player_main' },
        ],
      }),
      seats,
      aiRng: createRngState(999),
    });

    expect(writeSaveSlot('auto', save1, storage).ok).toBe(true);
    expect(writeSaveSlot(1, save1, storage).ok).toBe(true);

    // Giả lập Ô lưu 2 bị hỏng JSON và Ô lưu 3 chứa dữ liệu bản cũ v0
    storage.setItem('tpsg_save_slot_2', '{corrupted-json');
    storage.setItem('tpsg_save_slot_3', JSON.stringify({ ...save1, version: 0 }));

    const allSlots = listAllSaveSlots(storage);
    expect(allSlots).toHaveLength(4);
    expect(allSlots[0].status).toBe('ready'); // auto
    expect(allSlots[0].save?.summary.humanCharacterId).toBe('anh_bay');
    expect(allSlots[1].status).toBe('ready'); // slot 1
    expect(allSlots[2].status).toBe('corrupted'); // slot 2
    expect(allSlots[3].status).toBe('corrupted'); // slot 3
    expect(allSlots[3].error).toContain('phiên bản cũ');

    // Xóa ô lỗi & ghi đè hoạt động bình thường
    expect(deleteSaveSlot(2, storage).ok).toBe(true);
    expect(readSaveSlot(2, storage).status).toBe('empty');
    expect(writeSaveSlot(3, save1, storage).ok).toBe(true);
    expect(readSaveSlot(3, storage).status).toBe('ready');
  });

  it('lưu và tải lại giữa ván chiến dịch (3 người ở C1) khớp nguyên trạng và từ chối dữ liệu campaign hỏng', () => {
    const seats: SavedSeatConfig[] = [
      { characterId: 'player_main', isAi: false, personality: 'chu_tu', difficulty: 'normal' },
      { characterId: 'chu_tu', isAi: true, personality: 'chu_tu', difficulty: 'easy' },
      { characterId: 'co_sau', isAi: true, personality: 'co_sau', difficulty: 'easy' },
    ];
    const startState = createGame({
      seed: 202662,
      campaignChapterId: 'c1_suburbs',
      campaignHumanPlayerId: 0,
      players: [
        { name: 'Minh', skillId: 'player_main' },
        { name: 'Chú Tư', skillId: 'chu_tu' },
        { name: 'Cô Sáu', skillId: 'co_sau' },
      ],
    });

    const midRun = stepAiGame(startState, seats, createRngState(777), [undefined, undefined, undefined], 25);
    const save = createGameSaveEnvelope({
      state: midRun.state,
      seats,
      aiRng: midRun.aiRng,
      aiMemories: serializeMemories(midRun.memories),
      seed: 202662,
    });
    expect(save.summary.campaignChapterId).toBe('c1_suburbs');
    expect(save.summary.totalPlayers).toBe(3);

    const parsed = parseGameSave(serializeGameSave(save));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.save.state.campaign).toEqual(midRun.state.campaign);
    expect(parsed.save.summary.campaignChapterId).toBe('c1_suburbs');

    const contOriginal = stepAiGame(midRun.state, seats, midRun.aiRng, midRun.memories, 20);
    const contLoaded = stepAiGame(
      parsed.save.state,
      parsed.save.seats,
      parsed.save.aiRng,
      deserializeMemories(parsed.save.aiMemories, 3),
      20,
    );
    expect(contLoaded.actions).toEqual(contOriginal.actions);
    expect(contLoaded.state.rng).toEqual(contOriginal.state.rng);
    expect(contLoaded.state.campaign).toEqual(contOriginal.state.campaign);

    // Từ chối khi dữ liệu campaign bị sửa hỏng
    const badChapter = structuredClone(save);
    if (badChapter.state.campaign) {
      (badChapter.state.campaign as { chapterId: string }).chapterId = 'c99_unknown';
    }
    expect(parseGameSave(JSON.stringify(badChapter)).ok).toBe(false);
  });

  it('lưu và mở khóa tuần tự các chương chiến dịch, tự hồi phục khi dữ liệu lưu bị hỏng', () => {
    const storage = new MemoryStorage();
    const initial = readCampaignProgress(storage);
    expect(initial.unlockedChapterIds).toEqual(['c1_suburbs']);
    expect(initial.completedChapterIds).toEqual([]);

    const afterC1 = markCampaignChapterCompleted('c1_suburbs', storage);
    expect(afterC1.newlyUnlockedChapterId).toBe('c2_cholon');
    expect(afterC1.progress.completedChapterIds).toEqual(['c1_suburbs']);
    expect(afterC1.progress.unlockedChapterIds).toEqual(['c1_suburbs', 'c2_cholon']);

    // Thắng lại C1 không báo mở khóa lại C2
    const replayC1 = markCampaignChapterCompleted('c1_suburbs', storage);
    expect(replayC1.newlyUnlockedChapterId).toBeNull();
    expect(replayC1.progress.unlockedChapterIds).toEqual(['c1_suburbs', 'c2_cholon']);

    const afterC2 = markCampaignChapterCompleted('c2_cholon', storage);
    expect(afterC2.newlyUnlockedChapterId).toBe('c3_riverside');
    expect(readCampaignProgress(storage).unlockedChapterIds).toEqual([
      'c1_suburbs',
      'c2_cholon',
      'c3_riverside',
    ]);

    // Dữ liệu hỏng -> hồi phục an toàn về mặc định (chỉ mở C1)
    storage.setItem('tpsg_campaign_progress', '{broken-json');
    expect(readCampaignProgress(storage).unlockedChapterIds).toEqual(['c1_suburbs']);
  });

  it('xuất/nhập và tải lại giữa ván khi bật đủ 3 tính năng (kỹ năng, sự kiện, thẻ mưu kế) + thành tích', () => {
    const seats: SavedSeatConfig[] = [
      { characterId: 'player_main', isAi: false, personality: 'chu_tu', difficulty: 'normal' },
      { characterId: 'co_sau', isAi: true, personality: 'co_sau', difficulty: 'normal' },
      { characterId: 'chu_tu', isAi: true, personality: 'chu_tu', difficulty: 'hard' },
      { characterId: 'anh_bay', isAi: true, personality: 'anh_bay', difficulty: 'easy' },
    ];

    const seed = 20270101;
    const baseState = createGame({
      seed,
      skillsEnabled: true,
      eventsEnabled: true,
      tacticsEnabled: true,
      players: [
        { name: 'Minh', skillId: 'player_main' },
        { name: 'Cô Sáu', skillId: 'co_sau' },
        { name: 'Chú Tư', skillId: 'chu_tu' },
        { name: 'Anh Bảy', skillId: 'anh_bay' },
      ],
    });

    // Mô phỏng giữa ván có đủ trạng thái: sự kiện đang/sắp diễn ra, thẻ mưu kế, hồi chiêu, nợ hoãn, matchTracking
    const mid = stepAiGame(
      baseState,
      seats,
      createRngState(seed + 991122),
      [undefined, undefined, undefined, undefined],
      35,
    );
    mid.state.activeCityEvent = {
      eventId: 'metro_open',
      targetGroup: null,
      startRound: 5,
      endRound: 6,
    };
    mid.state.upcomingCityEvent = {
      eventId: 'land_fever',
      targetGroup: 'N4',
      startRound: 10,
      endRound: 11,
    };
    mid.state.players[0].tacticCards = ['half_rent', 'step_adjust'];
    mid.state.players[0].skillCooldownReadyRound = mid.state.round + 5;
    mid.state.players[0].deferredDebt = {
      amount: 120,
      creditorId: 1,
      reason: 'Tiền thuê',
      dueRound: mid.state.round + 2,
    };

    const tracking = createMatchTrackingState({
      matchId: 'match_full_test_1',
      seats,
      isImportedSave: false,
      initialCash: 1500,
    });
    tracking.boughtProperty = true;
    tracking.auctionWins = 2;
    tracking.skillsUsedCount = 1;
    tracking.tacticTypesUsed = ['half_rent', 'step_adjust'];
    tracking.minCash = 320;

    const envelope = createGameSaveEnvelope({
      state: mid.state,
      seats,
      aiRng: mid.aiRng,
      aiMemories: serializeMemories(mid.memories),
      seed,
      speedMultiplier: 4,
      skipAnimations: true,
      matchTracking: tracking,
    });

    const parsed = parseGameSave(serializeGameSave(envelope, true));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    // Đủ 3 tính năng + trạng thái chi tiết + matchTracking giữ nguyên vẹn 100%
    expect(parsed.save.state.skillsEnabled).toBe(true);
    expect(parsed.save.state.eventsEnabled).toBe(true);
    expect(parsed.save.state.tacticsEnabled).toBe(true);
    expect(parsed.save.state.activeCityEvent).toEqual(mid.state.activeCityEvent);
    expect(parsed.save.state.upcomingCityEvent).toEqual(mid.state.upcomingCityEvent);
    expect(parsed.save.state.players[0].tacticCards).toEqual(['half_rent', 'step_adjust']);
    expect(parsed.save.state.players[0].skillCooldownReadyRound).toBe(mid.state.round + 5);
    expect(parsed.save.state.players[0].deferredDebt).toEqual(mid.state.players[0].deferredDebt);
    expect(parsed.save.matchTracking).toEqual(tracking);

    // Tải lại nội bộ (không phải file nhập ngoài): cùng matchId, không cộng dồn khi cập nhật lại
    let progress = createDefaultPlayerProgress();
    const firstPass = updateProgressFromAction({
      prevState: mid.state,
      nextState: mid.state,
      actorId: 0,
      action: { type: 'end_turn' },
      newLogs: [],
      seats,
      tracking: parsed.save.matchTracking!,
      progress,
      completedChapterIds: [],
    });
    const secondPass = updateProgressFromAction({
      prevState: mid.state,
      nextState: mid.state,
      actorId: 0,
      action: { type: 'end_turn' },
      newLogs: [],
      seats,
      tracking: parsed.save.matchTracking!,
      progress: firstPass.progress,
      completedChapterIds: [],
    });
    expect(secondPass.progress.stats.totalAuctionWins).toBe(
      firstPass.progress.stats.totalAuctionWins,
    );
    expect(secondPass.progress.stats.totalActiveSkillsUsed).toBe(
      firstPass.progress.stats.totalActiveSkillsUsed,
    );

    // Khi đánh dấu nhập file ngoài: chặn mở khóa thành tích / tăng thống kê
    const importedTracking = {
      ...parsed.save.matchTracking!,
      isImportedSave: true,
      eligible: false,
    };
    const importedPass = updateProgressFromAction({
      prevState: mid.state,
      nextState: mid.state,
      actorId: 0,
      action: { type: 'end_turn' },
      newLogs: [],
      seats,
      tracking: importedTracking,
      progress: createDefaultPlayerProgress(),
      completedChapterIds: [],
    });
    expect(importedPass.newlyUnlockedAchievementIds).toEqual([]);
    expect(importedPass.progress.stats.totalAuctionWins).toBe(0);
    expect(importedPass.progress.stats.totalActiveSkillsUsed).toBe(0);

    // Chơi tiếp sau khi tải lại 30 bước vẫn khớp 100% chuỗi hành động AI
    const contA = stepAiGame(mid.state, seats, mid.aiRng, mid.memories, 30);
    const contB = stepAiGame(
      parsed.save.state,
      parsed.save.seats,
      parsed.save.aiRng,
      deserializeMemories(parsed.save.aiMemories, 4),
      30,
    );
    expect(contB.actions).toEqual(contA.actions);
    expect(contB.state).toEqual(contA.state);
  });
});
