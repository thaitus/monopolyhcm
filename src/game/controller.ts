import Phaser from 'phaser';
import {
  AI_DIFFICULTIES,
  DEFAULT_CHARACTERS,
  type CharacterConfig,
  type TokenBaseId,
  type TutorialTipId,
} from '../data';
import {
  applyAction,
  cloneState,
  createGame,
  createGameSaveEnvelope,
  createMatchId,
  createMatchTrackingState,
  createRngState,
  getCharacterConfigById,
  getDecisionPlayerId,
  getNextTutorialTipToShow,
  isMatchEligibleForProgress,
  syncCampaignUnlocksIntoProgress,
  updateProgressFromAction,
  type GameAction,
  type GameSaveEnvelope,
  type GameState,
  type MatchTrackingState,
  type RngState,
  type SavedSeatConfig,
  type SerializedAiTurnMemory,
} from '../core';
import {
  chooseAiAction,
  detectDialogueTrigger,
  evaluateAiTradeFeedback,
  pickAiDialogue,
  type AiTurnMemory,
} from '../ai';
import { BoardScene } from './BoardScene';
import { scaleAnimationDuration } from './animationGuard';
import { STAGE_HEIGHT, STAGE_WIDTH, computeStageFit } from './layout';
import { shouldAutoCloseCardOnTurnChange } from '../ui/dialogModels';
import {
  bindAudioUnlockOnFirstGesture,
  playBankruptSfx,
  playBuildHouseSfx,
  playBuyPropertySfx,
  playCollectStartMoneySfx,
  playDiceRollSfx,
  playDoubleRollSfx,
  playPayRentSfx,
  playReceiveRentSfx,
  playVictorySfx,
  setAudioPlaybackOptions,
} from '../ui/audio';
import { readThemeTokens } from '../ui/theme';
import {
  deleteSaveSlot,
  dismissTutorialTip,
  downloadSaveFile,
  importSaveFromFile,
  listAllSaveSlots,
  markCampaignChapterCompleted,
  readCampaignProgress,
  readPlayerProgress,
  readSaveSlot,
  setSelectedTokenBase,
  setTutorialDisabled,
  writePlayerProgress,
  writeSaveSlot,
  type SaveSlotId,
} from '../ui/storage';
import {
  HudOverlay,
  type AiSpeechState,
  type StartGamePayload,
  type TradeFeedbackState,
} from '../ui/hud';

export class GameController {
  private stageEl: HTMLElement;
  private phaserRoot: HTMLElement;
  private hudRoot: HTMLElement;
  private scene: BoardScene;
  private game: Phaser.Game;
  private hud: HudOverlay;

  private state: GameState;
  private currentSeed = 202601;
  private hasStartedMatch = false;
  private busy = false;
  private errorMessage: string | null = null;
  private selectedTileIndex: number | null = null;
  private activeCardToastId: string | null = null;
  private cardToastTimer: number | null = null;
  private setupOpen = true;
  private speedMultiplier: 1 | 2 | 4 = 1;
  private skipAnimations = false;
  private pendingHumanTradeDraft: {
    offer: Extract<GameAction, { type: 'propose_trade' }>['offer'];
    feedback: TradeFeedbackState | null;
  } | null = null;

  private seatCharacters: CharacterConfig[] = [...DEFAULT_CHARACTERS];
  private playerConfigs: SavedSeatConfig[] = [
    { characterId: 'player_main', isAi: false, personality: 'chu_tu', difficulty: 'normal' },
    { characterId: 'co_sau', isAi: true, personality: 'co_sau', difficulty: 'normal' },
    { characterId: 'chu_tu', isAi: true, personality: 'chu_tu', difficulty: 'normal' },
    { characterId: 'anh_bay', isAi: true, personality: 'anh_bay', difficulty: 'normal' },
  ];
  private aiRng: RngState = createRngState(991122);
  private aiMemories: (AiTurnMemory | undefined)[] = [undefined, undefined, undefined, undefined];
  private aiSpeech: Record<number, AiSpeechState | undefined> = {};
  private aiTimer: number | null = null;
  private speechTimers: Record<number, number | undefined> = {};
  private matchTracking: MatchTrackingState | null = null;
  private matchNonce = 0;

  constructor(appRoot: HTMLElement) {
    appRoot.innerHTML = `
      <div id="stage">
        <div id="phaser-root"></div>
        <div id="hud-root"></div>
      </div>
    `;

    this.stageEl = appRoot.querySelector('#stage')!;
    this.phaserRoot = appRoot.querySelector('#phaser-root')!;
    this.hudRoot = appRoot.querySelector('#hud-root')!;

    this.state = createGame({
      seed: this.currentSeed,
      players: DEFAULT_CHARACTERS.map((c) => ({ name: c.defaultName })),
    });

    this.hud = new HudOverlay(this.hudRoot, {
      onStartGame: (payload) => this.handleStartGame(payload),
      onResumeSetupCancel: () => this.handleCancelSetupToMatch(),
      onAction: (playerId, action) => {
        void this.handleAction(playerId, action);
      },
      onSelectTile: (tileIndex) => this.handleSelectTile(tileIndex),
      onNewGameRequest: () => this.openNewGameSetup(),
      onDismissCard: () => this.dismissCardToast(),
      onSpeedChange: (speed) => this.handleSpeedChange(speed),
      onSkipAnimationsChange: (skip) => this.handleSkipAnimationsChange(skip),
      onClearTradeFeedback: () => {
        if (this.pendingHumanTradeDraft) {
          this.pendingHumanTradeDraft = { ...this.pendingHumanTradeDraft, feedback: null };
        }
      },
      onListSaveSlots: () => listAllSaveSlots(),
      onSaveToSlot: (slotId) => this.handleSaveToSlot(slotId),
      onLoadFromSlot: (slotId) => this.handleLoadFromSlot(slotId),
      onDeleteSaveSlot: (slotId) => deleteSaveSlot(slotId),
      onExportCurrentSave: () => this.handleExportCurrentSave(),
      onExportSlotSave: (slotId) => this.handleExportSlotSave(slotId),
      onImportSaveFile: (file) => this.handleImportSaveFile(file),
      onGetCampaignProgress: () => readCampaignProgress(),
      onGetPlayerProgress: () => readPlayerProgress(),
      onSelectTokenBase: (baseId) => this.handleSelectTokenBase(baseId),
      onDismissTutorialTip: (tipId) => this.handleDismissTutorialTip(tipId),
      onSetTutorialDisabled: (disabled) => this.handleSetTutorialDisabled(disabled),
    });

    this.scene = new BoardScene({
      onTileClick: (tileIndex) => this.handleSelectTile(tileIndex),
      onDiceClick: () => this.tryRollDiceShortcut(),
      onReady: () => {
        this.syncPlayerVisuals();
        this.scene.syncStateImmediate(this.state);
        this.syncCanRollState();
      },
    });

    const theme = readThemeTokens();
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: this.phaserRoot,
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT,
      backgroundColor: theme.bgSkyTop,
      transparent: true,
      antialias: true,
      scale: {
        mode: Phaser.Scale.NONE,
      },
      scene: [this.scene],
    });

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    bindAudioUnlockOnFirstGesture();
    setAudioPlaybackOptions(this.speedMultiplier, this.skipAnimations);

    this.renderHud();
    this.hud.showSetupModal(false);
  }

  destroy(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    if (this.cardToastTimer !== null) {
      window.clearTimeout(this.cardToastTimer);
    }
    this.clearAiTimers();
    this.game.destroy(true);
  }

  private serializeAiMemories(): (SerializedAiTurnMemory | null)[] {
    return this.aiMemories.map((mem) =>
      mem
        ? {
            turnKey: mem.turnKey,
            actionsTaken: mem.actionsTaken,
            tradeProposals: mem.tradeProposals,
            mortgagedTiles: Array.from(mem.mortgagedTiles),
            unmortgagedTiles: Array.from(mem.unmortgagedTiles),
            proposedTradeKeys: Array.from(mem.proposedTradeKeys),
          }
        : null,
    );
  }

  private deserializeAiMemories(
    raw: readonly (SerializedAiTurnMemory | null)[] | undefined,
    playerCount: number,
  ): (AiTurnMemory | undefined)[] {
    return Array.from({ length: playerCount }, (_, idx) => {
      const item = raw?.[idx];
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

  private syncPlayerVisuals(): void {
    const progress = readPlayerProgress();
    const selectedBase = progress.selectedTokenBase;
    this.scene.setPlayerVisuals(
      this.seatCharacters.map((character, idx) => ({
        playerId: idx,
        character,
        tokenBaseId: this.playerConfigs[idx]?.isAi ? 'none' : selectedBase,
      })),
    );
  }

  private handleSelectTokenBase(baseId: TokenBaseId): void {
    setSelectedTokenBase(baseId);
    this.syncPlayerVisuals();
    this.renderHud();
  }

  private handleDismissTutorialTip(tipId: TutorialTipId): void {
    dismissTutorialTip(tipId);
    this.renderHud();
  }

  private handleSetTutorialDisabled(disabled: boolean): void {
    setTutorialDisabled(disabled);
    this.renderHud();
  }

  private buildCurrentSaveEnvelope(label?: string): GameSaveEnvelope {
    return createGameSaveEnvelope({
      state: this.state,
      seats: this.playerConfigs,
      aiRng: this.aiRng,
      aiMemories: this.serializeAiMemories(),
      seed: this.currentSeed,
      speedMultiplier: this.speedMultiplier,
      skipAnimations: this.skipAnimations,
      label,
      matchTracking: this.matchTracking ?? undefined,
    });
  }

  private writeAutosave(): void {
    if (!this.hasStartedMatch) return;
    if (this.state.phase === 'game_over') {
      deleteSaveSlot('auto');
      return;
    }
    writeSaveSlot('auto', this.buildCurrentSaveEnvelope('Tự động lưu'));
  }

  private handleSaveToSlot(slotId: 1 | 2 | 3): { ok: true } | { ok: false; error: string } {
    if (!this.hasStartedMatch) {
      return { ok: false, error: 'Chưa có ván đấu nào đang diễn ra để lưu.' };
    }
    return writeSaveSlot(slotId, this.buildCurrentSaveEnvelope(`Ô lưu ${slotId}`));
  }

  private handleLoadFromSlot(slotId: SaveSlotId): { ok: true } | { ok: false; error: string } {
    if (this.busy) {
      return { ok: false, error: 'Đang chạy hoạt ảnh lượt chơi, vui lòng chờ giây lát rồi tải.' };
    }
    const entry = readSaveSlot(slotId);
    if (entry.status === 'empty') {
      return { ok: false, error: `${entry.title} hiện đang trống.` };
    }
    if (entry.status === 'corrupted' || !entry.save) {
      return { ok: false, error: entry.error ?? 'Dữ liệu ở ô lưu này bị hỏng hoặc sai phiên bản.' };
    }
    this.applyLoadedSave(entry.save, false);
    return { ok: true };
  }

  private handleExportCurrentSave(): { ok: true } | { ok: false; error: string } {
    if (!this.hasStartedMatch) {
      return { ok: false, error: 'Chưa có ván đấu nào đang diễn ra để xuất file.' };
    }
    downloadSaveFile(this.buildCurrentSaveEnvelope('Xuất thủ công'));
    return { ok: true };
  }

  private handleExportSlotSave(slotId: SaveSlotId): { ok: true } | { ok: false; error: string } {
    const entry = readSaveSlot(slotId);
    if (entry.status !== 'ready' || !entry.save) {
      return { ok: false, error: entry.error ?? 'Ô lưu không có dữ liệu hợp lệ để xuất.' };
    }
    downloadSaveFile(entry.save);
    return { ok: true };
  }

  private async handleImportSaveFile(file: File): Promise<{ ok: true } | { ok: false; error: string }> {
    if (this.busy) {
      return { ok: false, error: 'Đang chạy hoạt ảnh lượt chơi, vui lòng chờ giây lát.' };
    }
    const parsed = await importSaveFromFile(file);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    this.applyLoadedSave(parsed.save, true);
    return { ok: true };
  }

  private applyLoadedSave(save: GameSaveEnvelope, isImported: boolean): void {
    this.clearAiTimers();
    this.dismissCardToast();
    this.busy = false;
    this.setupOpen = false;
    this.hasStartedMatch = true;
    this.currentSeed = save.seed;
    this.playerConfigs = save.seats.map((s) => ({ ...s }));
    this.seatCharacters = save.seats.map((s) => getCharacterConfigById(s.characterId));
    this.aiRng = { ...save.aiRng };
    this.aiMemories = this.deserializeAiMemories(save.aiMemories, save.state.players.length);
    this.speedMultiplier = save.speedMultiplier;
    this.skipAnimations = save.skipAnimations;
    this.errorMessage = null;
    this.selectedTileIndex = null;
    this.pendingHumanTradeDraft = null;
    this.aiSpeech = {};
    this.state = cloneState(save.state);

    if (save.matchTracking) {
      const imported = isImported || save.matchTracking.isImportedSave;
      this.matchTracking = {
        ...save.matchTracking,
        tacticTypesUsed: [...save.matchTracking.tacticTypesUsed],
        isImportedSave: imported,
        eligible: imported ? false : isMatchEligibleForProgress(this.playerConfigs, false),
      };
    } else {
      this.matchNonce += 1;
      this.matchTracking = createMatchTrackingState({
        matchId: createMatchId(save.seed, Date.now(), this.matchNonce),
        seats: this.playerConfigs,
        isImportedSave: isImported,
      });
      if (!isImported) {
        this.matchTracking.eligible = false;
      }
    }

    this.hud.setNewlyUnlockedChapterId(null);
    this.hud.setPlayerCharacters(this.seatCharacters);
    this.hud.closeAllOverlaysForLoadedGame();
    this.scene.setPlaybackOptions(this.speedMultiplier, this.skipAnimations);
    setAudioPlaybackOptions(this.speedMultiplier, this.skipAnimations);
    this.syncPlayerVisuals();
    this.scene.setSelectedTile(null);
    this.scene.syncStateImmediate(this.state);
    this.renderHud();
    this.scheduleAiTurnIfNeeded();
  }

  private handleCancelSetupToMatch(): void {
    if (!this.hasStartedMatch) return;
    this.setupOpen = false;
    this.hud.closeAllOverlaysForLoadedGame();
    this.renderHud();
    this.scheduleAiTurnIfNeeded();
  }

  private getHumanRollPlayerId(): number | null {
    if (this.setupOpen || this.busy || this.state.phase === 'game_over' || this.hud.isBlockingModalOpen()) {
      return null;
    }
    const canRollPhase =
      this.state.phase === 'pre_roll' ||
      (this.state.phase === 'post_roll' && this.state.extraRollEarned);
    if (!canRollPhase) {
      return null;
    }
    const decisionId = getDecisionPlayerId(this.state);
    if (decisionId === null) return null;
    if (this.playerConfigs[decisionId]?.isAi) return null;
    return decisionId;
  }

  private syncCanRollState(): void {
    this.scene.setCanRoll(this.getHumanRollPlayerId() !== null);
  }

  private tryRollDiceShortcut(): void {
    const playerId = this.getHumanRollPlayerId();
    if (playerId === null) return;
    void this.handleAction(playerId, { type: 'roll_dice' });
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.code !== 'Space' && event.key !== ' ') return;
    if (event.repeat) return;

    const target = event.target as HTMLElement | null;
    if (target) {
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
        return;
      }
      if (tag === 'BUTTON') {
        return;
      }
    }

    const playerId = this.getHumanRollPlayerId();
    if (playerId === null) return;

    event.preventDefault();
    void this.handleAction(playerId, { type: 'roll_dice' });
  };

  private clearAiTimers(): void {
    if (this.aiTimer !== null) {
      window.clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
    for (const timer of Object.values(this.speechTimers)) {
      if (timer !== undefined) window.clearTimeout(timer);
    }
    this.speechTimers = {};
  }

  private showAiSpeech(playerId: number, speech: AiSpeechState, durationMs = 4500): void {
    this.aiSpeech[playerId] = speech;
    const oldTimer = this.speechTimers[playerId];
    if (oldTimer !== undefined) {
      window.clearTimeout(oldTimer);
    }
    this.speechTimers[playerId] = window.setTimeout(() => {
      delete this.aiSpeech[playerId];
      delete this.speechTimers[playerId];
      this.renderHud();
    }, durationMs);
  }

  private scheduleAiTurnIfNeeded(): void {
    if (this.aiTimer !== null) {
      window.clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
    if (this.setupOpen || this.busy || this.state.phase === 'game_over' || this.hud.isSaveModalOpen()) {
      return;
    }

    const decisionId = getDecisionPlayerId(this.state);
    if (decisionId === null) return;
    const slot = this.playerConfigs[decisionId];
    if (!slot || !slot.isAi) return;

    const baseDelay = AI_DIFFICULTIES[slot.difficulty].uiDelayMs;
    const rawDelay =
      this.state.phase === 'tactic_choice'
        ? 180
        : this.state.phase === 'auction' ||
            this.state.phase === 'debt' ||
            this.state.phase === 'trade_response'
          ? Math.max(450, Math.round(baseDelay * 0.85))
          : baseDelay;
    const delay = this.skipAnimations
      ? Math.max(60, Math.round(rawDelay / 6))
      : Math.max(90, Math.round(rawDelay / this.speedMultiplier));

    this.aiTimer = window.setTimeout(() => {
      this.aiTimer = null;
      if (this.setupOpen || this.busy || this.state.phase === 'game_over' || this.hud.isSaveModalOpen()) {
        return;
      }
      const currentDecisionId = getDecisionPlayerId(this.state);
      if (currentDecisionId !== decisionId) return;
      const decision = chooseAiAction(
        this.state,
        decisionId,
        { personality: slot.personality, difficulty: slot.difficulty },
        this.aiRng,
        this.aiMemories[decisionId],
      );
      this.aiRng = decision.rng;
      this.aiMemories[decisionId] = decision.memory;
      void this.handleAction(decisionId, decision.action);
    }, delay);
  }

  private handleResize = (): void => {
    const fit = computeStageFit(window.innerWidth, window.innerHeight);
    this.stageEl.style.left = `${fit.left}px`;
    this.stageEl.style.top = `${fit.top}px`;
    this.stageEl.style.transform = `scale(${fit.scale})`;
  };

  private handleSpeedChange(speed: 1 | 2 | 4): void {
    this.speedMultiplier = speed;
    this.scene.setPlaybackOptions(this.speedMultiplier, this.skipAnimations);
    setAudioPlaybackOptions(this.speedMultiplier, this.skipAnimations);
    this.renderHud();
  }

  private handleSkipAnimationsChange(skip: boolean): void {
    this.skipAnimations = skip;
    this.scene.setPlaybackOptions(this.speedMultiplier, this.skipAnimations);
    setAudioPlaybackOptions(this.speedMultiplier, this.skipAnimations);
    this.renderHud();
  }

  private openNewGameSetup(): void {
    if (this.busy) return;
    this.setupOpen = true;
    this.clearAiTimers();
    this.aiSpeech = {};
    this.selectedTileIndex = null;
    this.scene.setSelectedTile(null);
    this.dismissCardToast();
    this.syncCanRollState();
    this.hud.showSetupModal(this.hasStartedMatch);
  }

  private handleStartGame(payload: StartGamePayload): void {
    this.setupOpen = false;
    this.hasStartedMatch = true;
    this.currentSeed = payload.seed;
    this.clearAiTimers();
    this.aiSpeech = {};
    this.aiMemories = payload.slots.map(() => undefined);
    this.playerConfigs = payload.slots.map((s) => ({ ...s }));
    this.seatCharacters = payload.slots.map((s) => getCharacterConfigById(s.characterId));
    this.aiRng = createRngState(payload.seed + 991122);
    this.errorMessage = null;
    this.selectedTileIndex = null;
    this.pendingHumanTradeDraft = null;
    this.dismissCardToast();
    this.hud.setNewlyUnlockedChapterId(null);
    this.hud.setPlayerCharacters(this.seatCharacters);
    this.scene.setPlaybackOptions(this.speedMultiplier, this.skipAnimations);
    setAudioPlaybackOptions(this.speedMultiplier, this.skipAnimations);

    this.state = createGame({
      seed: payload.seed,
      skillsEnabled: payload.skillsEnabled,
      eventsEnabled: payload.eventsEnabled,
      tacticsEnabled: payload.tacticsEnabled,
      campaignChapterId: payload.campaignChapterId ?? null,
      campaignHumanPlayerId: payload.campaignChapterId ? 0 : undefined,
      players: payload.names.map((name, idx) => ({
        name,
        skillId: payload.slots[idx]?.characterId ?? null,
      })),
    });

    this.matchNonce += 1;
    this.matchTracking = createMatchTrackingState({
      matchId: createMatchId(payload.seed, Date.now(), this.matchNonce),
      seats: this.playerConfigs,
      isImportedSave: false,
      initialCash: this.state.players[0]?.cash ?? 1500,
    });

    this.syncPlayerVisuals();
    this.scene.setSelectedTile(null);
    this.scene.syncStateImmediate(this.state);
    this.writeAutosave();
    this.renderHud();
    this.scheduleAiTurnIfNeeded();
  }

  private handleSelectTile(tileIndex: number | null): void {
    if (tileIndex === this.selectedTileIndex) {
      this.selectedTileIndex = null;
    } else {
      this.selectedTileIndex = tileIndex;
    }
    this.scene.setSelectedTile(this.selectedTileIndex);
    this.renderHud();
  }

  private dismissCardToast(): void {
    this.activeCardToastId = null;
    if (this.cardToastTimer !== null) {
      window.clearTimeout(this.cardToastTimer);
      this.cardToastTimer = null;
    }
    this.renderHud();
  }

  private showCardToast(cardId: string): void {
    this.activeCardToastId = cardId;
    if (this.cardToastTimer !== null) {
      window.clearTimeout(this.cardToastTimer);
      this.cardToastTimer = null;
    }
  }

  private async handleAction(playerId: number, action: GameAction): Promise<void> {
    if (this.busy) return;
    const prevState = this.state;
    const prevLogLen = prevState.log.length;

    const result = applyAction(prevState, playerId, action);
    if (!result.ok) {
      this.errorMessage = result.error;
      this.renderHud();
      return;
    }

    this.errorMessage = null;
    this.state = result.state;

    let newlyUnlockedAchievements: string[] = [];
    if (
      prevState.phase !== 'game_over' &&
      this.state.phase === 'game_over' &&
      this.state.campaign?.outcome === 'win'
    ) {
      const unlockRes = markCampaignChapterCompleted(this.state.campaign.chapterId);
      this.hud.setNewlyUnlockedChapterId(unlockRes.newlyUnlockedChapterId);
      const synced = syncCampaignUnlocksIntoProgress(
        readPlayerProgress(),
        unlockRes.progress.completedChapterIds,
      );
      writePlayerProgress(synced.progress);
      newlyUnlockedAchievements = synced.newlyUnlockedAchievementIds;
    }

    const newLogs = this.state.log.slice(prevLogLen);

    if (this.matchTracking) {
      const campaignProgress = readCampaignProgress();
      const updated = updateProgressFromAction({
        prevState,
        nextState: this.state,
        actorId: playerId,
        action,
        newLogs,
        seats: this.playerConfigs,
        tracking: this.matchTracking,
        progress: readPlayerProgress(),
        completedChapterIds: campaignProgress.completedChapterIds,
      });
      this.matchTracking = updated.tracking;
      writePlayerProgress(updated.progress);
      for (const id of updated.newlyUnlockedAchievementIds) {
        if (!newlyUnlockedAchievements.includes(id)) {
          newlyUnlockedAchievements.push(id);
        }
      }
    }

    if (newlyUnlockedAchievements.length > 0) {
      this.hud.showAchievementUnlockedPopup(
        newlyUnlockedAchievements[0] as Parameters<typeof this.hud.showAchievementUnlockedPopup>[0],
      );
    }

    const newCardLogged = newLogs.some((entry) => entry.type === 'card');

    if (shouldAutoCloseCardOnTurnChange(prevState.turn, this.state.turn, newCardLogged)) {
      this.activeCardToastId = null;
    }

    if (action.type === 'propose_trade') {
      const fromIsHuman = !this.playerConfigs[action.offer.fromPlayerId]?.isAi;
      const toIsAi = Boolean(this.playerConfigs[action.offer.toPlayerId]?.isAi);
      this.pendingHumanTradeDraft =
        fromIsHuman && toIsAi ? { offer: action.offer, feedback: null } : null;
    } else if (action.type === 'accept_trade') {
      this.pendingHumanTradeDraft = null;
    } else if (
      action.type === 'reject_trade' &&
      prevState.pendingTrade &&
      this.pendingHumanTradeDraft
    ) {
      const rejectedOffer = prevState.pendingTrade.offer;
      const responderSlot = this.playerConfigs[playerId];
      if (responderSlot?.isAi) {
        const evalFeedback = evaluateAiTradeFeedback(prevState, playerId, rejectedOffer, {
          personality: responderSlot.personality,
          difficulty: responderSlot.difficulty,
        });
        const pickedLine = pickAiDialogue(
          responderSlot.personality,
          'trade_reject',
          this.aiRng,
          this.seatCharacters[playerId]?.id,
        );
        this.aiRng = pickedLine.rng;
        this.pendingHumanTradeDraft = {
          offer: rejectedOffer,
          feedback: {
            partnerName: this.state.players[playerId]?.name ?? 'AI',
            partnerId: playerId,
            closeness: evalFeedback.closeness === 'close' ? 'close' : 'far',
            quote: pickedLine.line.text,
            hint: evalFeedback.hint,
          },
        };
      } else {
        this.pendingHumanTradeDraft = null;
      }
    }

    const actorSlot = this.playerConfigs[playerId];
    if (actorSlot?.isAi) {
      const trigger = detectDialogueTrigger(action, prevState, this.state, playerId);
      if (trigger) {
        const picked = pickAiDialogue(
          actorSlot.personality,
          trigger,
          this.aiRng,
          this.seatCharacters[playerId]?.id,
        );
        this.aiRng = picked.rng;
        this.showAiSpeech(playerId, picked.line);
      }
    }

    for (const p of this.state.players) {
      if (p.id === playerId) continue;
      if (!prevState.players[p.id]?.bankrupt && p.bankrupt && this.playerConfigs[p.id]?.isAi) {
        const pSlot = this.playerConfigs[p.id]!;
        const picked = pickAiDialogue(
          pSlot.personality,
          'bankrupt',
          this.aiRng,
          this.seatCharacters[p.id]?.id,
        );
        this.aiRng = picked.rng;
        this.showAiSpeech(p.id, picked.line);
      }
    }

    const rentEntry = newLogs.find((entry) => entry.type === 'rent' && entry.tileIndex !== undefined);
    if (rentEntry && rentEntry.tileIndex !== undefined) {
      const ownerId = this.state.properties[rentEntry.tileIndex]?.ownerId;
      if (ownerId !== null && ownerId !== undefined && ownerId !== playerId) {
        const ownerSlot = this.playerConfigs[ownerId];
        if (ownerSlot?.isAi) {
          const picked = pickAiDialogue(
            ownerSlot.personality,
            'rent_received',
            this.aiRng,
            this.seatCharacters[ownerId]?.id,
          );
          this.aiRng = picked.rng;
          this.showAiSpeech(ownerId, picked.line);
        }
      }
    }

    // Tự động lưu khi sang lượt mới, khi kết thúc ván, hoặc khi tới pha quyết định của người chơi
    const nextDecisionId = getDecisionPlayerId(this.state);
    const shouldAutosave =
      this.state.phase === 'game_over' ||
      prevState.turn !== this.state.turn ||
      !this.playerConfigs[playerId]?.isAi ||
      (nextDecisionId !== null && !this.playerConfigs[nextDecisionId]?.isAi);
    if (shouldAutosave) {
      this.writeAutosave();
    }

    const movedBySkillOrTactic =
      (action.type === 'use_active_skill' ||
        action.type === 'use_tactic_go_to_station' ||
        action.type === 'use_tactic_choose_dice') &&
      prevState.players[playerId]?.position !== this.state.players[playerId]?.position;

    if (movedBySkillOrTactic) {
      this.busy = true;
      this.selectedTileIndex = null;
      this.scene.setSelectedTile(null);
      this.renderHud();

      await this.scene.animateMoveOnly(prevState, this.state, playerId);

      if (
        !this.skipAnimations &&
        prevState.phase !== 'tactic_choice' &&
        this.state.phase === 'tactic_choice' &&
        newLogs.some((entry) => entry.type === 'move' && entry.message.includes('Xuất phát'))
      ) {
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, scaleAnimationDuration(400, this.speedMultiplier, 160));
        });
      }

      this.busy = false;
      if (newCardLogged && this.state.lastDrawnCardId) {
        this.showCardToast(this.state.lastDrawnCardId);
      }
      this.renderHud();
      this.triggerPostActionVisualEffects(prevState, this.state);
      this.triggerPostActionAudio(prevState, this.state, playerId, action, newLogs);
      this.scheduleAiTurnIfNeeded();
      return;
    }

    if (
      action.type === 'roll_dice' ||
      action.type === 'choose_step_adjust' ||
      (action.type === 'pay_debt' &&
        prevState.players[playerId]?.position !== this.state.players[playerId]?.position)
    ) {
      this.busy = true;
      this.selectedTileIndex = null;
      this.scene.setSelectedTile(null);
      this.renderHud();

      if (action.type === 'roll_dice') {
        playDiceRollSfx();
      }

      if (action.type === 'choose_step_adjust') {
        await this.scene.animateMoveOnly(prevState, this.state, playerId);
      } else {
        await this.scene.animateDiceAndMove(prevState, this.state, playerId);
      }

      if (
        action.type === 'roll_dice' &&
        this.state.lastDice &&
        this.state.lastDice[0] === this.state.lastDice[1]
      ) {
        playDoubleRollSfx();
      }

      if (
        !this.skipAnimations &&
        prevState.phase !== 'tactic_choice' &&
        this.state.phase === 'tactic_choice' &&
        newLogs.some((entry) => entry.type === 'move' && entry.message.includes('Xuất phát'))
      ) {
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, scaleAnimationDuration(400, this.speedMultiplier, 160));
        });
      }

      this.busy = false;
      if (newCardLogged && this.state.lastDrawnCardId) {
        this.showCardToast(this.state.lastDrawnCardId);
      }
      this.renderHud();
      this.triggerPostActionVisualEffects(prevState, this.state);
      this.triggerPostActionAudio(prevState, this.state, playerId, action, newLogs);
      this.scheduleAiTurnIfNeeded();
      return;
    }

    if (newCardLogged && this.state.lastDrawnCardId) {
      this.showCardToast(this.state.lastDrawnCardId);
    }

    this.scene.syncStateImmediate(this.state);
    if (action.type === 'build_house' || action.type === 'use_tactic_free_house') {
      this.scene.playBuildAnimation(prevState, this.state, action.tileIndex);
    }
    this.renderHud();
    this.triggerPostActionVisualEffects(prevState, this.state);
    this.triggerPostActionAudio(prevState, this.state, playerId, action, newLogs);
    this.scheduleAiTurnIfNeeded();
  }

  private triggerPostActionAudio(
    prevState: GameState,
    nextState: GameState,
    actorId: number,
    action: GameAction,
    newLogs: readonly GameState['log'][number][],
  ): void {
    // 1. Kết thúc ván -> phát nhạc chiến thắng
    if (prevState.phase !== 'game_over' && nextState.phase === 'game_over') {
      playVictorySfx();
      return;
    }

    // 2. Phá sản
    if (nextState.players.some((p) => !prevState.players[p.id]?.bankrupt && p.bankrupt)) {
      playBankruptSfx();
    }

    // 3. Qua Xuất phát nhận tiền
    if (
      newLogs.some(
        (e) =>
          e.type === 'move' &&
          e.message.includes('Xuất phát') &&
          e.message.includes('nhận'),
      )
    ) {
      playCollectStartMoneySfx();
    }

    // 4. Mua đất (mua trực tiếp hoặc thắng đấu giá)
    let boughtAny = false;
    for (const [tileKey, nextProp] of Object.entries(nextState.properties)) {
      const tileIdx = Number(tileKey);
      const prevOwner = prevState.properties[tileIdx]?.ownerId ?? null;
      if (prevOwner === null && nextProp.ownerId !== null) {
        boughtAny = true;
        break;
      }
    }
    if (boughtAny) {
      playBuyPropertySfx();
    }

    // 5. Xây nhà / Cao ốc
    if (action.type === 'build_house' || action.type === 'use_tactic_free_house') {
      const prevProp = prevState.properties[action.tileIndex];
      const nextProp = nextState.properties[action.tileIndex];
      const builtHotel = Boolean(!prevProp?.hasHotel && nextProp?.hasHotel);
      const builtHouse = Boolean(!builtHotel && nextProp && prevProp && nextProp.houses > prevProp.houses);
      if (builtHotel || builtHouse) {
        playBuildHouseSfx(builtHotel);
      }
    }

    // 6. Trả / nhận tiền thuê (ưu tiên góc nhìn người chơi, không chồng dồn khi AI-AI ở Bỏ qua)
    const rentEntry = newLogs.find((e) => e.type === 'rent');
    if (rentEntry) {
      const ownerId =
        rentEntry.tileIndex !== undefined ? nextState.properties[rentEntry.tileIndex]?.ownerId : null;
      const payerIsHuman = !this.playerConfigs[actorId]?.isAi;
      const receiverIsHuman =
        ownerId !== null && ownerId !== undefined && !this.playerConfigs[ownerId]?.isAi;
      if (payerIsHuman) {
        playPayRentSfx();
      } else if (receiverIsHuman) {
        playReceiveRentSfx();
      } else if (!this.skipAnimations) {
        playPayRentSfx();
      }
    }
  }

  private triggerPostActionVisualEffects(prevState: GameState, nextState: GameState): void {
    if (this.skipAnimations) return;
    for (const [tileKey, nextProp] of Object.entries(nextState.properties)) {
      const tileIdx = Number(tileKey);
      const prevOwner = prevState.properties[tileIdx]?.ownerId ?? null;
      if (prevOwner === null && nextProp.ownerId !== null) {
        this.scene.playBuyAnimation(tileIdx, nextProp.ownerId);
        this.hud.flashPlayerCardBuy(nextProp.ownerId);
      }
    }
    for (const p of nextState.players) {
      if (!prevState.players[p.id]?.bankrupt && p.bankrupt) {
        this.scene.playBankruptTilesFlash(prevState, p.id);
        this.hud.triggerBankruptStamp(p.id);
      }
    }
  }

  private renderHud(): void {
    this.syncCanRollState();
    const progress = readPlayerProgress();
    const humanIdx = this.playerConfigs.findIndex((s) => !s.isAi);
    const tutorialTipId =
      this.hasStartedMatch && humanIdx >= 0
        ? getNextTutorialTipToShow(this.state, humanIdx, progress)
        : null;
    this.hud.render(this.state, {
      busy: this.busy,
      errorMessage: this.errorMessage,
      selectedTileIndex: this.selectedTileIndex,
      activeCardToastId: this.activeCardToastId,
      playerConfigs: this.playerConfigs,
      aiSpeech: this.aiSpeech,
      speedMultiplier: this.speedMultiplier,
      skipAnimations: this.skipAnimations,
      onSaveModalClosed: () => this.scheduleAiTurnIfNeeded(),
      reopenTradeWithFeedback:
        this.pendingHumanTradeDraft?.feedback ? this.pendingHumanTradeDraft : null,
      matchTracking: this.matchTracking,
      tutorialTipId,
    });
    if (this.pendingHumanTradeDraft?.feedback) {
      this.pendingHumanTradeDraft = null;
    }
  }
}
