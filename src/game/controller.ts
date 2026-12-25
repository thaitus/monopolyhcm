import Phaser from 'phaser';
import { DEFAULT_CHARACTERS } from '../data';
import { applyAction, createGame, type GameAction, type GameState } from '../core';
import { BoardScene } from './BoardScene';
import { STAGE_HEIGHT, STAGE_WIDTH, computeStageFit } from './layout';
import { HudOverlay, type StartGamePayload } from '../ui/hud';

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
    });

    this.scene = new BoardScene({
      onTileClick: (tileIndex) => this.handleSelectTile(tileIndex),
      onReady: () => {
        this.scene.syncStateImmediate(this.state);
      },
    });

    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: this.phaserRoot,
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT,
      backgroundColor: '#7DD3FC',
      antialias: true,
      scale: {
        mode: Phaser.Scale.NONE,
      },
      scene: [this.scene],
    });

    this.handleResize();
    window.addEventListener('resize', this.handleResize);

    this.renderHud();
    this.hud.showSetupModal();
  }

  destroy(): void {
    window.removeEventListener('resize', this.handleResize);
    if (this.cardToastTimer !== null) {
      window.clearTimeout(this.cardToastTimer);
    }
    this.game.destroy(true);
  }

  private handleResize = (): void => {
    const fit = computeStageFit(window.innerWidth, window.innerHeight);
    this.stageEl.style.left = `${fit.left}px`;
    this.stageEl.style.top = `${fit.top}px`;
    this.stageEl.style.transform = `scale(${fit.scale})`;
  };

  private openNewGameSetup(): void {
    if (this.busy) return;
    this.selectedTileIndex = null;
    this.scene.setSelectedTile(null);
    this.dismissCardToast();
    this.hud.showSetupModal();
  }

  private handleStartGame(payload: StartGamePayload): void {
    this.errorMessage = null;
    this.selectedTileIndex = null;
    this.dismissCardToast();

    this.state = createGame({
      seed: payload.seed,
      players: payload.names.map((name) => ({ name })),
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
    }
    this.cardToastTimer = window.setTimeout(() => {
      this.activeCardToastId = null;
      this.cardToastTimer = null;
      this.renderHud();
    }, 6500);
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

    const newCardLogged = this.state.log
      .slice(prevLogLen)
      .some((entry) => entry.type === 'card');

    if (action.type === 'roll_dice' || (action.type === 'pay_debt' && prevState.players[playerId]?.position !== this.state.players[playerId]?.position)) {
      this.busy = true;
      this.selectedTileIndex = null;
      this.scene.setSelectedTile(null);
      this.renderHud();

      await this.scene.animateDiceAndMove(prevState, this.state, playerId);

      this.busy = false;
      if (newCardLogged && this.state.lastDrawnCardId) {
        this.showCardToast(this.state.lastDrawnCardId);
      }
      this.renderHud();
      return;
    }

    if (newCardLogged && this.state.lastDrawnCardId) {
      this.showCardToast(this.state.lastDrawnCardId);
    }

    this.scene.syncStateImmediate(this.state);
    this.renderHud();
  }

  private renderHud(): void {
    this.hud.render(this.state, {
      busy: this.busy,
      errorMessage: this.errorMessage,
      selectedTileIndex: this.selectedTileIndex,
      activeCardToastId: this.activeCardToastId,
    });
  }
}
