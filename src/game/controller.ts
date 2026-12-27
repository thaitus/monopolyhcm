import Phaser from 'phaser';
import { AI_DIFFICULTIES, DEFAULT_CHARACTERS, type CharacterSkillId } from '../data';
import {
  applyAction,
  createGame,
  createRngState,
  getDecisionPlayerId,
  type GameAction,
  type GameState,
  type RngState,
} from '../core';
import {
  chooseAiAction,
  detectDialogueTrigger,
  evaluateAiTradeFeedback,
  pickAiDialogue,
  type AiTurnMemory,
} from '../ai';
import { BoardScene } from './BoardScene';
import { STAGE_HEIGHT, STAGE_WIDTH, computeStageFit } from './layout';
import { shouldAutoCloseCardOnTurnChange } from '../ui/dialogModels';
import {
  HudOverlay,
  type AiSlotConfig,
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
  private busy = false;
  private errorMessage: string | null = null;
  private selectedTileIndex: number | null = null;
  private activeCardToastId: string | null = null;
  private cardToastTimer: number | null = null;
  private setupOpen = true;
  private speedMultiplier: 1 | 2 | 4 = 1;
  private skipAnimations = false;
  private pendingHumanTradeDraft: { offer: Extract<GameAction, { type: 'propose_trade' }>['offer']; feedback: TradeFeedbackState | null } | null = null;

  private playerConfigs: AiSlotConfig[] = [
    { isAi: false, personality: 'co_sau', difficulty: 'normal' },
    { isAi: true, personality: 'co_sau', difficulty: 'normal' },
    { isAi: true, personality: 'chu_tu', difficulty: 'normal' },
    { isAi: true, personality: 'anh_bay', difficulty: 'normal' },
  ];
  private aiRng: RngState = createRngState(991122);
  private aiMemories: (AiTurnMemory | undefined)[] = [undefined, undefined, undefined, undefined];
  private aiSpeech: Record<number, AiSpeechState | undefined> = {};
  private aiTimer: number | null = null;
  private speechTimers: Record<number, number | undefined> = {};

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
      seed: 202601,
      players: DEFAULT_CHARACTERS.map((c) => ({ name: c.defaultName })),
    });

    this.hud = new HudOverlay(this.hudRoot, {
      onStartGame: (payload) => this.handleStartGame(payload),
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
    });

    this.scene = new BoardScene({
      onTileClick: (tileIndex) => this.handleSelectTile(tileIndex),
      onDiceClick: () => this.tryRollDiceShortcut(),
      onReady: () => {
        this.scene.syncStateImmediate(this.state);
        this.syncCanRollState();
      },
    });

    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: this.phaserRoot,
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT,
      backgroundColor: '#DCEEF8',
      antialias: true,
      scale: {
        mode: Phaser.Scale.NONE,
      },
      scene: [this.scene],
    });

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);

    this.renderHud();
    this.hud.showSetupModal();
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

  private getHumanRollPlayerId(): number | null {
    if (this.setupOpen || this.busy || this.state.phase === 'game_over') {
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
      // Nếu người dùng đang focus vào một nút bấm cụ thể khác, để hành vi Space mặc định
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
    if (this.setupOpen || this.busy || this.state.phase === 'game_over') return;

    const decisionId = getDecisionPlayerId(this.state);
    if (decisionId === null) return;
    const slot = this.playerConfigs[decisionId];
    if (!slot || !slot.isAi) return;

    const baseDelay = AI_DIFFICULTIES[slot.difficulty].uiDelayMs;
    const rawDelay =
      this.state.phase === 'auction' ||
      this.state.phase === 'debt' ||
      this.state.phase === 'trade_response'
        ? Math.max(450, Math.round(baseDelay * 0.85))
        : baseDelay;
    const delay = this.skipAnimations
      ? Math.max(60, Math.round(rawDelay / 6))
      : Math.max(90, Math.round(rawDelay / this.speedMultiplier));

    this.aiTimer = window.setTimeout(() => {
      this.aiTimer = null;
      if (this.setupOpen || this.busy || this.state.phase === 'game_over') return;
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
    this.renderHud();
  }

  private handleSkipAnimationsChange(skip: boolean): void {
    this.skipAnimations = skip;
    this.scene.setPlaybackOptions(this.speedMultiplier, this.skipAnimations);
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
    this.hud.showSetupModal();
  }

  private handleStartGame(payload: StartGamePayload): void {
    this.setupOpen = false;
    this.clearAiTimers();
    this.aiSpeech = {};
    this.aiMemories = payload.slots.map(() => undefined);
    this.playerConfigs = payload.slots;
    this.aiRng = createRngState(payload.seed + 991122);
    this.errorMessage = null;
    this.selectedTileIndex = null;
    this.pendingHumanTradeDraft = null;
    this.dismissCardToast();
    this.scene.setPlaybackOptions(this.speedMultiplier, this.skipAnimations);

    this.state = createGame({
      seed: payload.seed,
      skillsEnabled: payload.skillsEnabled,
      eventsEnabled: payload.eventsEnabled,
      tacticsEnabled: payload.tacticsEnabled,
      players: payload.names.map((name, idx) => ({
        name,
        skillId: (DEFAULT_CHARACTERS[idx]?.id as CharacterSkillId | undefined) ?? null,
      })),
    });

    this.scene.setPlayerVisuals(
      DEFAULT_CHARACTERS.map((character, idx) => ({
        playerId: idx,
        character,
      })),
    );
    this.scene.setSelectedTile(null);
    this.scene.syncStateImmediate(this.state);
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
    // Giữ thẻ vừa rút ở ô chuyên dụng giữa bàn cho tới khi rút thẻ mới hoặc người chơi bấm Đóng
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

    const newLogs = this.state.log.slice(prevLogLen);
    const newCardLogged = newLogs.some((entry) => entry.type === 'card');

    // Tự động đóng thẻ Cơ hội / Khí vận khi sang lượt mới mà không rút thẻ mới
    if (shouldAutoCloseCardOnTurnChange(prevState.turn, this.state.turn, newCardLogged)) {
      this.activeCardToastId = null;
    }

    // Lưu đề nghị đổi đất của người chơi gửi tới AI để nếu AI từ chối thì giữ nguyên bảng & lựa chọn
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
          DEFAULT_CHARACTERS[playerId]?.id,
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

    // Gợi ý câu thoại miền Nam & biểu cảm đúng theo nhân vật (Minh dùng thoại riêng của Minh!)
    const actorSlot = this.playerConfigs[playerId];
    if (actorSlot?.isAi) {
      const trigger = detectDialogueTrigger(action, prevState, this.state, playerId);
      if (trigger) {
        const picked = pickAiDialogue(
          actorSlot.personality,
          trigger,
          this.aiRng,
          DEFAULT_CHARACTERS[playerId]?.id,
        );
        this.aiRng = picked.rng;
        this.showAiSpeech(playerId, picked.line);
      }
    }

    // Nếu có AI khác vừa phá sản trong bước này (ví dụ quá hạn nợ hoãn) -> cho đúng AI đó nói thoại phá sản
    for (const p of this.state.players) {
      if (p.id === playerId) continue;
      if (!prevState.players[p.id]?.bankrupt && p.bankrupt && this.playerConfigs[p.id]?.isAi) {
        const pSlot = this.playerConfigs[p.id]!;
        const picked = pickAiDialogue(
          pSlot.personality,
          'bankrupt',
          this.aiRng,
          DEFAULT_CHARACTERS[p.id]?.id,
        );
        this.aiRng = picked.rng;
        this.showAiSpeech(p.id, picked.line);
      }
    }

    // Nếu AI khác vừa thu được tiền thuê, cho AI đó hiện câu thoại vui vẻ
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
            DEFAULT_CHARACTERS[ownerId]?.id,
          );
          this.aiRng = picked.rng;
          this.showAiSpeech(ownerId, picked.line);
        }
      }
    }

    const movedBySkill =
      action.type === 'use_active_skill' &&
      prevState.players[playerId]?.position !== this.state.players[playerId]?.position;

    if (movedBySkill) {
      this.busy = true;
      this.selectedTileIndex = null;
      this.scene.setSelectedTile(null);
      this.renderHud();

      await this.scene.animateMoveOnly(prevState, this.state, playerId);

      this.busy = false;
      if (newCardLogged && this.state.lastDrawnCardId) {
        this.showCardToast(this.state.lastDrawnCardId);
      }
      this.renderHud();
      this.scheduleAiTurnIfNeeded();
      return;
    }

    if (
      action.type === 'roll_dice' ||
      action.type === 'choose_step_adjust' ||
      (action.type === 'pay_debt' && prevState.players[playerId]?.position !== this.state.players[playerId]?.position)
    ) {
      this.busy = true;
      this.selectedTileIndex = null;
      this.scene.setSelectedTile(null);
      this.renderHud();

      if (action.type === 'choose_step_adjust') {
        await this.scene.animateMoveOnly(prevState, this.state, playerId);
      } else {
        await this.scene.animateDiceAndMove(prevState, this.state, playerId);
      }

      this.busy = false;
      if (newCardLogged && this.state.lastDrawnCardId) {
        this.showCardToast(this.state.lastDrawnCardId);
      }
      this.renderHud();
      this.scheduleAiTurnIfNeeded();
      return;
    }

    if (newCardLogged && this.state.lastDrawnCardId) {
      this.showCardToast(this.state.lastDrawnCardId);
    }

    this.scene.syncStateImmediate(this.state);
    this.renderHud();
    this.scheduleAiTurnIfNeeded();
  }

  private renderHud(): void {
    this.syncCanRollState();
    this.hud.render(this.state, {
      busy: this.busy,
      errorMessage: this.errorMessage,
      selectedTileIndex: this.selectedTileIndex,
      activeCardToastId: this.activeCardToastId,
      playerConfigs: this.playerConfigs,
      aiSpeech: this.aiSpeech,
      speedMultiplier: this.speedMultiplier,
      skipAnimations: this.skipAnimations,
      reopenTradeWithFeedback:
        this.pendingHumanTradeDraft?.feedback ? this.pendingHumanTradeDraft : null,
    });
    if (this.pendingHumanTradeDraft?.feedback) {
      // Đã chuyển draft + feedback vào HUD để mở lại ngay, xóa cờ chờ để tránh re-open sau khi người chơi đóng
      this.pendingHumanTradeDraft = null;
    }
  }
}
