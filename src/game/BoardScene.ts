import Phaser from 'phaser';
import {
  BOARD_TILES,
  DEFAULT_CHARACTERS,
  PROPERTY_GROUPS,
  type CharacterConfig,
  type TileConfig,
  type TokenBaseId,
} from '../data';
import { getDecisionPlayerId, type GameState } from '../core';
import { iconDataUri, type IconName } from '../assets/icons';
import {
  CENTER_MARKET_URL,
  FLUENT_ICONS,
  HOTEL_ICON_URL,
  HOUSE_ICON_URL,
  type FluentIconName,
} from '../assets/gameIcons';
import { getCharacterTokenSrc } from '../assets/portraits';
import { cssHexToNumber, readThemeTokens, type ThemeTokens } from '../ui/theme';
import {
  createAnimationGuard,
  scaleAnimationDuration,
} from './animationGuard';
import {
  BASE_TOKEN_DIAMETER,
  BOARD_FRAME_THICKNESS,
  BOARD_INNER_RECT,
  BOARD_RECT,
  CARD_SLOT_RECT,
  DICE_TRAY_RECT,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  TILE_RECTS,
  getJailTokenPlacement,
  getJailZoneRects,
  getMortgagedBadgeRect,
  getMovePath,
  getOwnerMarkerRect,
  getTileZones,
  getTokenPlacement,
  type TileRect,
} from './layout';

export interface PlayerVisual {
  playerId: number;
  character: CharacterConfig;
  tokenBaseId?: TokenBaseId;
}

export interface BoardSceneCallbacks {
  onTileClick: (tileIndex: number) => void;
  onDiceClick: () => void;
  onReady: () => void;
}

interface DiceView {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  pips: Phaser.GameObjects.Graphics;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

const TOKEN_TEXTURE_PREFIX = 'token_char_';
const ICON_TEXTURE_PREFIX = 'tile_icon_';
const HOUSE_TEXTURE_KEY = 'building_house_webp';
const HOTEL_TEXTURE_KEY = 'building_hotel_webp';
const CENTER_MARKET_TEXTURE_KEY = 'center_market_n7_webp';
const TEXT_RESOLUTION = 2;
const BOARD_ICON_NAMES: readonly IconName[] = [
  'flag',
  'traffic',
  'tree',
  'cone',
  'chance',
  'fate',
  'money_wing',
  'train',
  'plane',
  'bus',
  'bolt',
  'droplet',
];

const DICE_PIP_LAYOUT: Record<number, ReadonlyArray<[number, number]>> = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  5: [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  6: [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
};

/**
 * Tên ngắn gọn hiển thị ngang tối đa 2 dòng trên mọi ô bàn cờ (cỡ chữ tối thiểu 14px ở 1920×1080).
 */
function shortTileLabel(tile: TileConfig): string {
  switch (tile.index) {
    case 4:
      return 'Phí\ngửi xe';
    case 5:
      return 'BX Miền\nĐông';
    case 9:
      return 'Bình\nTân';
    case 15:
      return 'BX Miền\nTây';
    case 20:
      return 'Công viên\nTao Đàn';
    case 21:
      return 'Bình\nThạnh';
    case 23:
      return 'Phú\nNhuận';
    case 25:
      return 'Ga\nSài Gòn';
    case 26:
      return 'Thảo\nĐiền';
    case 27:
      return 'Thủ\nThiêm';
    case 28:
      return 'Cấp\nnước';
    case 29:
      return 'Phú Mỹ\nHưng';
    case 30:
      return 'Vào Trạm\nkẹt xe';
    case 31:
      return 'Hồ Con Rùa';
    case 34:
      return 'Chợ\nBến Thành';
    case 35:
      return 'Sân bay\nTSN';
    case 38:
      return 'Thuế\nnhà giàu';
    case 39:
      return 'Nguyễn Huệ';
    default:
      return tile.name;
  }
}

function getTileBgColor(tile: TileConfig, theme: ThemeTokens): number {
  let hex: string = theme.surfacePaper;
  switch (tile.kind) {
    case 'go':
      hex = theme.tileGoBg;
      break;
    case 'jail':
      hex = theme.tileJailBg;
      break;
    case 'parking':
      hex = theme.tileParkingBg;
      break;
    case 'go_to_jail':
      hex = theme.tileGoToJailBg;
      break;
    case 'chance':
      hex = theme.tileChanceBg;
      break;
    case 'fate':
      hex = theme.tileFateBg;
      break;
    case 'tax':
      hex = theme.tileTaxBg;
      break;
    case 'station':
      hex = theme.tileStationBg;
      break;
    case 'utility':
      hex = theme.tileUtilityBg;
      break;
    default:
      hex = theme.surfacePaper;
  }
  return cssHexToNumber(hex, 0xfff9ec);
}

function getTilePriceLabel(tile: TileConfig): string {
  if (tile.kind === 'property' || tile.kind === 'station' || tile.kind === 'utility') {
    return `${tile.price} tr`;
  }
  if (tile.kind === 'tax') {
    return `-${tile.amount} tr`;
  }
  if (tile.kind === 'go') {
    return '+200 tr';
  }
  return '';
}

function getTileIconName(tile: TileConfig): IconName | null {
  switch (tile.kind) {
    case 'go':
      return 'flag';
    case 'jail':
      return 'traffic';
    case 'parking':
      return 'tree';
    case 'go_to_jail':
      return 'cone';
    case 'chance':
      return 'chance';
    case 'fate':
      return 'fate';
    case 'tax':
      return 'money_wing';
    case 'station':
      if (tile.index === 25) return 'train';
      if (tile.index === 35) return 'plane';
      return 'bus';
    case 'utility':
      return tile.index === 12 ? 'bolt' : 'droplet';
    default:
      return null;
  }
}

export class BoardScene extends Phaser.Scene {
  private callbacks: BoardSceneCallbacks;
  private tileOverlayGraphics!: Phaser.GameObjects.Graphics;
  private highlightGraphics!: Phaser.GameObjects.Graphics;
  private rainGraphics!: Phaser.GameObjects.Graphics;
  private rainDrops: RainDrop[] = [];
  private clouds: Phaser.GameObjects.Ellipse[] = [];
  private tokenContainers = new Map<number, Phaser.GameObjects.Container>();
  private tokenGlows = new Map<number, Phaser.GameObjects.Arc>();
  private activePlayerPulse = 0;

  private diceTrayGraphics!: Phaser.GameObjects.Graphics;
  private diceViews: [DiceView, DiceView] | null = null;
  private diceBadgeText!: Phaser.GameObjects.Text;
  private diceCenterY = 0;
  private canRoll = false;
  private diceHovered = false;
  private lastDiceIdle = true;

  private lastState: GameState | null = null;
  private playerVisuals: PlayerVisual[] = DEFAULT_CHARACTERS.map((character, idx) => ({
    playerId: idx,
    character,
  }));
  private selectedTileIndex: number | null = null;
  private hoveredTileIndex: number | null = null;
  private texturesReady = false;
  private animatingTokens = false;
  private speedMultiplier: 1 | 2 | 4 = 1;
  private skipAnimations = false;
  private theme: ThemeTokens = readThemeTokens();
  private pendingIcons: Array<{ x: number; y: number; size: number; icon: IconName; depth: number }> = [];

  constructor(callbacks: BoardSceneCallbacks) {
    super({ key: 'BoardScene' });
    this.callbacks = callbacks;
  }

  create(): void {
    this.theme = readThemeTokens();
    this.pendingIcons = [];
    this.drawBackdrop();
    this.initAmbientEffects();
    this.drawBoardStatic();

    this.tileOverlayGraphics = this.add.graphics();
    this.highlightGraphics = this.add.graphics();
    this.rainGraphics = this.add.graphics();
    this.rainGraphics.setDepth(1);

    this.createDiceWidgets();
    this.setupTileInteractivity();

    this.loadSvgTextures().then(() => {
      this.texturesReady = true;
      this.addSkylineArtwork();
      this.flushPendingIcons();
      this.rebuildTokens();
      if (this.lastState) {
        this.syncStateImmediate(this.lastState);
      }
      this.callbacks.onReady();
    });
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.updateAmbientEffects(dt);
    this.activePlayerPulse += dt * 4.5;

    if (this.lastState) {
      const decisionPlayerId = getDecisionPlayerId(this.lastState);
      this.tokenGlows.forEach((glow, playerId) => {
        if (playerId === decisionPlayerId && this.lastState?.phase !== 'game_over') {
          const s = 1 + Math.sin(this.activePlayerPulse) * 0.11;
          glow.setScale(s);
          glow.setAlpha(0.7 + Math.sin(this.activePlayerPulse) * 0.3);
        } else {
          glow.setAlpha(0);
        }
      });
    }

    if (this.canRoll && this.diceTrayGraphics) {
      this.drawDiceTray();
    }
  }

  setPlayerVisuals(visuals: PlayerVisual[]): void {
    this.playerVisuals = visuals;
    if (this.texturesReady) {
      this.rebuildTokens();
      if (this.lastState) {
        this.syncStateImmediate(this.lastState);
      }
    }
  }

  setSelectedTile(tileIndex: number | null): void {
    this.selectedTileIndex = tileIndex;
    this.redrawHighlights();
  }

  setPlaybackOptions(speedMultiplier: 1 | 2 | 4, skipAnimations: boolean): void {
    this.speedMultiplier = speedMultiplier;
    this.skipAnimations = skipAnimations;
  }

  setCanRoll(canRoll: boolean): void {
    if (this.canRoll === canRoll) return;
    this.canRoll = canRoll;
    this.drawDiceTray();
    if (this.lastDiceIdle && this.diceBadgeText) {
      this.updateDiceIdleText();
    }
  }

  syncStateImmediate(state: GameState): void {
    this.lastState = state;
    this.redrawPropertyOverlays(state);
    this.redrawHighlights();

    if (state.lastDice) {
      this.lastDiceIdle = false;
      this.renderDiceValues(state.lastDice[0], state.lastDice[1], state.lastDice[0] === state.lastDice[1]);
    } else {
      this.lastDiceIdle = true;
      this.renderDiceValues(1, 1, false, true);
    }

    if (this.texturesReady && !this.animatingTokens) {
      this.placeAllTokens(state);
    }
  }

  private shouldSkipAnimations(): boolean {
    // Chỉ bỏ qua khi người chơi chủ động bật nút "Bỏ qua" trong game.
    // Không tự động tắt theo cờ OS (SPI_GETCLIENTAREAANIMATION=False khiến Chrome luôn báo reduced-motion).
    return this.skipAnimations;
  }

  private getHouseSlotPosition(
    rect: TileRect,
    houseCount: number,
    slotIndex: number,
  ): { x: number; y: number } | null {
    if (!rect.bandRect) return null;
    const br = rect.bandRect;
    const isHorizontal = rect.side === 'top' || rect.side === 'bottom';
    const step = houseCount >= 4 ? 13 : 15;
    const start = -((houseCount - 1) * step) / 2;
    return {
      x: br.x + br.w / 2 + (isHorizontal ? start + slotIndex * step : 0),
      y: br.y + br.h / 2 + (isHorizontal ? 0 : start + slotIndex * step),
    };
  }

  private spawnSmokePuff(x: number, y: number, count: number, radiusMax: number): void {
    if (this.shouldSkipAnimations()) return;
    const speed = this.speedMultiplier;
    const dur = scaleAnimationDuration(380, speed, 80);
    const puffs: Phaser.GameObjects.Arc[] = [];
    const tweens: Phaser.Tweens.Tween[] = [];

    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = radiusMax * (0.6 + Math.random() * 0.55);
      const startR = 3.2 + Math.random() * 2.2;
      const circle = this.add.circle(x, y, startR, 0xffffff, 0.85);
      circle.setStrokeStyle(1, 0xd6d3d1, 0.65);
      circle.setDepth(26);
      puffs.push(circle);

      const tw = this.tweens.add({
        targets: circle,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist - 5,
        scale: { from: 0.7, to: 1.55 },
        alpha: { from: 0.85, to: 0 },
        duration: dur,
        ease: 'Cubic.Out',
      });
      tweens.push(tw);
    }

    createAnimationGuard(
      () => undefined,
      dur + 180,
      () => {
        for (const tw of tweens) tw.stop();
        for (const c of puffs) c.destroy();
      },
      (cb, ms) => window.setTimeout(cb, ms),
      (id) => window.clearTimeout(id),
    );
  }

  private spawnGoFlash(): void {
    if (this.shouldSkipAnimations()) return;
    const goRect = TILE_RECTS[0];
    const dur = scaleAnimationDuration(650, this.speedMultiplier, 140);
    const ring = this.add.graphics();
    ring.setDepth(18);
    ring.lineStyle(4, 0x16a34a, 0.95);
    ring.strokeRoundedRect(goRect.x + 2, goRect.y + 2, goRect.w - 4, goRect.h - 4, 8);
    ring.fillStyle(0x22c55e, 0.28);
    ring.fillRoundedRect(goRect.x + 2, goRect.y + 2, goRect.w - 4, goRect.h - 4, 8);

    const plusText = this.add
      .text(goRect.centerX, goRect.y - 6, '+200', {
        fontFamily: this.theme.fontTitle,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#15803d',
        backgroundColor: '#dcfce7',
        padding: { left: 7, right: 7, top: 3, bottom: 2 },
      })
      .setOrigin(0.5)
      .setResolution(TEXT_RESOLUTION)
      .setDepth(28);

    const tw = this.tweens.add({
      targets: ring,
      alpha: { from: 1, to: 0 },
      duration: dur,
      ease: 'Cubic.Out',
      onComplete: () => guard.finish(),
    });

    const textTw = this.tweens.add({
      targets: plusText,
      y: goRect.y - 42,
      alpha: { from: 1, to: 0 },
      duration: scaleAnimationDuration(850, this.speedMultiplier, 180),
      ease: 'Cubic.Out',
    });

    const guard = createAnimationGuard(
      () => undefined,
      Math.max(dur, scaleAnimationDuration(850, this.speedMultiplier, 180)) + 200,
      () => {
        tw.stop();
        textTw.stop();
        ring.destroy();
        plusText.destroy();
      },
      (cb, ms) => window.setTimeout(cb, ms),
      (id) => window.clearTimeout(id),
    );
  }

  private spawnDoubleGoldFlash(): void {
    if (this.shouldSkipAnimations()) return;
    const { x, y, w, h } = DICE_TRAY_RECT;
    const holdDur = scaleAnimationDuration(260, this.speedMultiplier, 50);
    const fadeDur = scaleAnimationDuration(920, this.speedMultiplier, 180);
    const glow = this.add.graphics();
    glow.setDepth(7);
    glow.lineStyle(12, 0xf59e0b, 0.45);
    glow.strokeRoundedRect(x - 4, y - 4, w + 8, h + 8, 26);
    glow.lineStyle(7, 0xf2a900, 1);
    glow.strokeRoundedRect(x - 1, y - 1, w + 2, h + 2, 23);
    glow.lineStyle(3, 0xfef08a, 1);
    glow.strokeRoundedRect(x + 3, y + 3, w - 6, h - 6, 19);

    const tw = this.tweens.add({
      targets: glow,
      alpha: { from: 1, to: 0 },
      delay: holdDur,
      duration: fadeDur,
      ease: 'Cubic.In',
      onComplete: () => guard.finish(),
    });

    const guard = createAnimationGuard(
      () => undefined,
      holdDur + fadeDur + 220,
      () => {
        tw.stop();
        glow.destroy();
      },
      (cb, ms) => window.setTimeout(cb, ms),
      (id) => window.clearTimeout(id),
    );
  }

  playBuyAnimation(tileIndex: number, ownerId: number): void {
    if (this.shouldSkipAnimations()) return;
    const rect = TILE_RECTS[tileIndex];
    if (!rect) return;
    const visual = this.playerVisuals.find((v) => v.playerId === ownerId);
    const ownerColor = Phaser.Display.Color.HexStringToColor(
      visual?.character.color ?? '#0ea5e9',
    ).color;
    const speed = this.speedMultiplier;
    const sweepDur = scaleAnimationDuration(320, speed, 80);
    const badgeHold = scaleAnimationDuration(380, speed, 80);
    const badgeFade = scaleAnimationDuration(260, speed, 70);

    // Dải màu chủ sở hữu quét ngang/dọc theo mép ô
    const isHorizontal = rect.side === 'top' || rect.side === 'bottom';
    const stripW = isHorizontal ? rect.w : 10;
    const stripH = isHorizontal ? 10 : rect.h;
    const stripX = rect.side === 'right' ? rect.x + rect.w - stripW / 2 : rect.x + stripW / 2;
    const stripY = rect.side === 'bottom' ? rect.y + rect.h - stripH / 2 : rect.y + stripH / 2;

    const sweepRect = this.add.rectangle(stripX, stripY, stripW, stripH, ownerColor, 0.92);
    sweepRect.setDepth(17);
    if (isHorizontal) {
      sweepRect.setScale(0, 1);
    } else {
      sweepRect.setScale(1, 0);
    }

    const sweepTw = this.tweens.add({
      targets: sweepRect,
      scaleX: 1,
      scaleY: 1,
      duration: sweepDur,
      ease: 'Cubic.Out',
      onComplete: () => {
        if (!guard.isFinished()) {
          this.tweens.add({
            targets: sweepRect,
            alpha: 0,
            duration: badgeFade,
            ease: 'Cubic.In',
          });
        }
      },
    });

    // Dấu mini "ĐÃ MUA" nảy nhẹ giữa ô
    const badge = this.add
      .text(rect.centerX, rect.centerY - 4, 'ĐÃ MUA', {
        fontFamily: this.theme.fontTitle,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#FFFFFF',
        backgroundColor: visual?.character.color ?? '#0ea5e9',
        padding: { left: 6, right: 6, top: 2, bottom: 2 },
      })
      .setOrigin(0.5)
      .setScale(0.35)
      .setResolution(TEXT_RESOLUTION)
      .setDepth(26);

    const badgeTw = this.tweens.add({
      targets: badge,
      scale: { from: 0.35, to: 1 },
      duration: sweepDur,
      ease: 'Back.Out',
      onComplete: () => {
        if (!guard.isFinished()) {
          this.tweens.add({
            targets: badge,
            y: rect.centerY - 22,
            alpha: 0,
            delay: badgeHold,
            duration: badgeFade,
            ease: 'Cubic.In',
          });
        }
      },
    });

    const totalMs = sweepDur + badgeHold + badgeFade + 200;
    const guard = createAnimationGuard(
      () => undefined,
      totalMs,
      () => {
        sweepTw.stop();
        badgeTw.stop();
        sweepRect.destroy();
        badge.destroy();
      },
      (cb, ms) => window.setTimeout(cb, ms),
      (id) => window.clearTimeout(id),
    );
  }

  playBankruptTilesFlash(prevState: GameState, bankruptPlayerId: number): void {
    if (this.shouldSkipAnimations()) return;
    const speed = this.speedMultiplier;
    const dur = scaleAnimationDuration(450, speed, 100);
    const ownedIndices = BOARD_TILES.filter(
      (t) => prevState.properties[t.index]?.ownerId === bankruptPlayerId,
    ).map((t) => t.index);
    if (ownedIndices.length === 0) return;

    const overlays: Phaser.GameObjects.Rectangle[] = [];
    const tweens: Phaser.Tweens.Tween[] = [];
    for (const idx of ownedIndices) {
      const rect = TILE_RECTS[idx];
      if (!rect) continue;
      const ov = this.add.rectangle(rect.centerX, rect.centerY, rect.w - 2, rect.h - 2, 0xdc2626, 0.55);
      ov.setDepth(22);
      overlays.push(ov);
      tweens.push(
        this.tweens.add({
          targets: ov,
          alpha: { from: 0.65, to: 0 },
          duration: dur,
          ease: 'Cubic.Out',
        }),
      );
    }

    createAnimationGuard(
      () => undefined,
      dur + 180,
      () => {
        for (const tw of tweens) tw.stop();
        for (const ov of overlays) ov.destroy();
      },
      (cb, ms) => window.setTimeout(cb, ms),
      (id) => window.clearTimeout(id),
    );
  }

  playBuildAnimation(prevState: GameState, nextState: GameState, tileIndex: number): void {
    if (this.shouldSkipAnimations()) return;
    const tile = BOARD_TILES[tileIndex];
    const rect = TILE_RECTS[tileIndex];
    if (!tile || tile.kind !== 'property' || !rect || !rect.bandRect) return;

    const prevProp = prevState.properties[tileIndex];
    const nextProp = nextState.properties[tileIndex];
    if (!prevProp || !nextProp) return;

    const builtHotel = !prevProp.hasHotel && nextProp.hasHotel;
    const builtHouse = !builtHotel && nextProp.houses > prevProp.houses;
    if (!builtHotel && !builtHouse) return;

    const br = rect.bandRect;
    const speed = this.speedMultiplier;
    const mergeDur = builtHotel ? scaleAnimationDuration(220, speed, 55) : 0;
    const dropDur = scaleAnimationDuration(builtHotel ? 340 : 350, speed, 80);

    let targetX = br.x + br.w / 2;
    let targetY = br.y + br.h / 2 - 2;
    let slotTag = 'hotel';

    if (builtHouse) {
      const slotIdx = nextProp.houses - 1;
      const pos = this.getHouseSlotPosition(rect, nextProp.houses, slotIdx);
      if (!pos) return;
      targetX = pos.x;
      targetY = pos.y - 1;
      slotTag = `house_${slotIdx}`;
    }

    // Ẩn tạm icon tĩnh cùng vị trí để không thấy bóng đôi phía dưới khi đang rơi
    const hiddenObj = this.children.getAll().find(
      (obj) =>
        obj.getData('dynamicOverlay') === true &&
        obj.getData('buildTileIndex') === tileIndex &&
        obj.getData('buildSlot') === slotTag,
    ) as Phaser.GameObjects.GameObject & { setVisible?: (v: boolean) => void } | undefined;
    hiddenObj?.setVisible?.(false);

    // Tô sáng viền ô vừa xây đậm và giữ lâu hơn chút để người chơi nhận ra ngay
    const highlightColor = builtHotel ? 0xdc2626 : 0x16a34a;
    const highlightHold = scaleAnimationDuration(280, speed, 50);
    const highlightDur = scaleAnimationDuration(1200, speed, 240);
    const tileGlow = this.add.graphics();
    tileGlow.setDepth(18);
    tileGlow.fillStyle(highlightColor, 0.16);
    tileGlow.fillRoundedRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 5);
    tileGlow.lineStyle(9, highlightColor, 0.42);
    tileGlow.strokeRoundedRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 5);
    tileGlow.lineStyle(5.5, highlightColor, 1);
    tileGlow.strokeRoundedRect(rect.x + 2.5, rect.y + 2.5, rect.w - 5, rect.h - 5, 4);
    const glowTw = this.tweens.add({
      targets: tileGlow,
      alpha: { from: 1, to: 0 },
      delay: highlightHold,
      duration: highlightDur,
      ease: 'Cubic.In',
    });

    const mergeHouses: (Phaser.GameObjects.GameObject & { destroy: () => void })[] = [];
    const mergeTweens: Phaser.Tweens.Tween[] = [];
    let dropObj: (Phaser.GameObjects.GameObject & { y: number; destroy: () => void }) | null = null;
    let dropTw: Phaser.Tweens.Tween | null = null;

    const launchDrop = (): void => {
      if (guard.isFinished()) return;
      for (const mh of mergeHouses) mh.destroy();
      mergeHouses.length = 0;

      dropObj = builtHotel
        ? this.textures.exists(HOTEL_TEXTURE_KEY)
          ? this.add.image(targetX, targetY - 26, HOTEL_TEXTURE_KEY).setDisplaySize(28, 28)
          : this.add.rectangle(targetX, targetY - 26, 22, 14, 0xdc2626).setStrokeStyle(1.5, 0xffffff, 1)
        : this.textures.exists(HOUSE_TEXTURE_KEY)
          ? this.add.image(targetX, targetY - 26, HOUSE_TEXTURE_KEY).setDisplaySize(17, 17)
          : this.add.rectangle(targetX, targetY - 26, 10, 10, 0x16a34a).setStrokeStyle(1.4, 0xffffff, 1);

      (dropObj as Phaser.GameObjects.Image).setDepth(25);
      this.spawnSmokePuff(targetX, targetY + 4, builtHotel ? 8 : 6, builtHotel ? 18 : 13);

      if (builtHotel) {
        this.cameras.main.shake(scaleAnimationDuration(120, speed, 40), 0.002);
      }

      dropTw = this.tweens.add({
        targets: dropObj,
        y: targetY,
        duration: dropDur,
        ease: 'Bounce.Out',
        onComplete: () => {
          if (hiddenObj && hiddenObj.active) {
            hiddenObj.setVisible?.(true);
          }
          dropObj?.destroy();
          dropObj = null;
        },
      });
    };

    const guard = createAnimationGuard(
      () => undefined,
      Math.max(mergeDur + dropDur, highlightHold + highlightDur) + 280,
      () => {
        for (const mt of mergeTweens) mt.stop();
        for (const mh of mergeHouses) mh.destroy();
        dropTw?.stop();
        glowTw.stop();
        dropObj?.destroy();
        tileGlow.destroy();
        if (hiddenObj && hiddenObj.active) {
          hiddenObj.setVisible?.(true);
        }
      },
      (cb, ms) => window.setTimeout(cb, ms),
      (id) => window.clearTimeout(id),
    );

    // Khi nâng cao ốc: 4 nhà gom vào giữa rồi mới bùng thành cao ốc đỏ
    if (builtHotel) {
      const hasWebp = this.textures.exists(HOUSE_TEXTURE_KEY);
      for (let h = 0; h < 4; h += 1) {
        const pos = this.getHouseSlotPosition(rect, 4, h);
        if (!pos) continue;
        const houseObj = hasWebp
          ? this.add.image(pos.x, pos.y - 1, HOUSE_TEXTURE_KEY).setDisplaySize(17, 17)
          : this.add.rectangle(pos.x, pos.y - 1, 10, 10, 0x16a34a).setStrokeStyle(1.4, 0xffffff, 1);
        (houseObj as Phaser.GameObjects.Image).setDepth(24);
        mergeHouses.push(houseObj);
        mergeTweens.push(
          this.tweens.add({
            targets: houseObj,
            x: targetX,
            y: targetY,
            scale: 0.55,
            alpha: 0.45,
            duration: mergeDur,
            ease: 'Cubic.In',
            onComplete: h === 0 ? () => launchDrop() : undefined,
          }),
        );
      }
      if (mergeHouses.length === 0) {
        launchDrop();
      }
    } else {
      launchDrop();
    }
  }

  async animateDiceAndMove(
    prevState: GameState,
    nextState: GameState,
    movedPlayerId: number,
  ): Promise<void> {
    this.lastState = nextState;

    if (nextState.lastDice) {
      this.lastDiceIdle = false;
      if (this.shouldSkipAnimations()) {
        this.renderDiceValues(nextState.lastDice[0], nextState.lastDice[1], nextState.lastDice[0] === nextState.lastDice[1]);
      } else {
        await this.playDiceRollAnimation(nextState.lastDice);
      }
    }

    const fromPos = prevState.players[movedPlayerId]?.position ?? 0;
    const toPos = nextState.players[movedPlayerId]?.position ?? 0;
    const sentToJail =
      !prevState.players[movedPlayerId]?.inJail && nextState.players[movedPlayerId]?.inJail;

    if (fromPos !== toPos && this.texturesReady && !this.shouldSkipAnimations()) {
      await this.animatePlayerMove(movedPlayerId, fromPos, toPos, sentToJail);
    }

    this.redrawPropertyOverlays(nextState);
    this.redrawHighlights();
    if (this.texturesReady) {
      this.placeAllTokens(nextState);
    }
  }

  async animateMoveOnly(
    prevState: GameState,
    nextState: GameState,
    movedPlayerId: number,
  ): Promise<void> {
    this.lastState = nextState;
    const fromPos = prevState.players[movedPlayerId]?.position ?? 0;
    const toPos = nextState.players[movedPlayerId]?.position ?? 0;
    const sentToJail =
      !prevState.players[movedPlayerId]?.inJail && nextState.players[movedPlayerId]?.inJail;

    if (fromPos !== toPos && this.texturesReady && !this.shouldSkipAnimations()) {
      await this.animatePlayerMove(movedPlayerId, fromPos, toPos, sentToJail);
    }

    this.redrawPropertyOverlays(nextState);
    this.redrawHighlights();
    if (this.texturesReady) {
      this.placeAllTokens(nextState);
    }
  }

  private drawBackdrop(): void {
    const bg = this.add.graphics();
    bg.fillStyle(cssHexToNumber(this.theme.bgSkyTop, 0xd5eaf6), 0);
    bg.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    bg.fillStyle(0xb6daf0, 0.38);
    const leftBuildings = [
      [0, 650, 88, 430],
      [82, 570, 74, 510],
      [158, 690, 108, 390],
      [270, 610, 80, 470],
      [352, 660, 92, 420],
    ];
    for (const [x, y, w, h] of leftBuildings) {
      bg.fillRoundedRect(x, y, w, h, 8);
    }

    const rightBuildings = [
      [1480, 610, 86, 470],
      [1570, 675, 92, 405],
      [1666, 560, 76, 520],
      [1746, 635, 98, 445],
      [1848, 595, 72, 485],
    ];
    for (const [x, y, w, h] of rightBuildings) {
      bg.fillRoundedRect(x, y, w, h, 8);
    }
  }

  private initAmbientEffects(): void {
    const cloudDefs = [
      { x: 180, y: 120, w: 140, h: 42 },
      { x: 400, y: 210, w: 96, h: 32 },
      { x: 1620, y: 130, w: 150, h: 46 },
      { x: 1800, y: 250, w: 108, h: 34 },
    ];
    for (const def of cloudDefs) {
      const cloud = this.add.ellipse(def.x, def.y, def.w, def.h, 0xffffff, 0.55);
      cloud.setDepth(0);
      this.clouds.push(cloud);
    }

    for (let i = 0; i < 28; i += 1) {
      this.rainDrops.push({
        x: Math.random() * STAGE_WIDTH,
        y: Math.random() * STAGE_HEIGHT,
        len: 14 + Math.random() * 12,
        speed: 320 + Math.random() * 160,
        alpha: 0.14 + Math.random() * 0.12,
      });
    }
  }

  private updateAmbientEffects(dt: number): void {
    for (let i = 0; i < this.clouds.length; i += 1) {
      const cloud = this.clouds[i];
      cloud.x += (8 + i * 1.8) * dt;
      if (cloud.x > STAGE_WIDTH + 100) {
        cloud.x = -100;
      }
    }

    this.rainGraphics.clear();
    for (const drop of this.rainDrops) {
      drop.x -= drop.speed * 0.16 * dt;
      drop.y += drop.speed * dt;
      if (drop.y > STAGE_HEIGHT + 20) {
        drop.y = -20;
        drop.x = Math.random() * (STAGE_WIDTH + 220);
      }
      const inBoard =
        drop.x >= BOARD_RECT.x - 16 &&
        drop.x <= BOARD_RECT.x + BOARD_RECT.w + 16 &&
        drop.y >= BOARD_RECT.y - 16 &&
        drop.y <= BOARD_RECT.y + BOARD_RECT.h + 16;
      if (inBoard) continue;

      this.rainGraphics.lineStyle(1.3, 0xffffff, drop.alpha);
      this.rainGraphics.beginPath();
      this.rainGraphics.moveTo(drop.x, drop.y);
      this.rainGraphics.lineTo(drop.x - drop.len * 0.16, drop.y + drop.len);
      this.rainGraphics.strokePath();
    }
  }

  private drawBoardStatic(): void {
    const g = this.add.graphics();
    g.setDepth(2);

    const frameColor = cssHexToNumber(this.theme.inkOutline, 0x2b211e);
    const innerBgColor = cssHexToNumber(this.theme.surfaceBoardInner, 0xf4eedb);
    const borderColor = cssHexToNumber(this.theme.lineSoft, 0xd9cbb3);
    const ft = BOARD_FRAME_THICKNESS;

    // Bóng đổ bàn cờ
    g.fillStyle(0x2b2d42, 0.14);
    g.fillRoundedRect(
      BOARD_RECT.x - ft + 4,
      BOARD_RECT.y - ft + 6,
      BOARD_RECT.w + ft * 2,
      BOARD_RECT.h + ft * 2,
      20,
    );

    // Khung viền đậm #2B2D42 (dày 12px để gắn kẹp đánh dấu chủ đất ở mép ngoài)
    g.fillStyle(frameColor, 1);
    g.fillRoundedRect(
      BOARD_RECT.x - ft,
      BOARD_RECT.y - ft,
      BOARD_RECT.w + ft * 2,
      BOARD_RECT.h + ft * 2,
      18,
    );

    // Nền bàn cờ #FFFFFF
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(BOARD_RECT.x, BOARD_RECT.y, BOARD_RECT.w, BOARD_RECT.h, 8);

    // Lòng bàn cờ #F4FAF5
    g.fillStyle(innerBgColor, 1);
    g.fillRect(BOARD_INNER_RECT.x, BOARD_INNER_RECT.y, BOARD_INNER_RECT.w, BOARD_INNER_RECT.h);

    // Vẽ từng ô trong 40 ô
    for (const tile of BOARD_TILES) {
      const rect = TILE_RECTS[tile.index];
      g.fillStyle(getTileBgColor(tile, this.theme), 1);
      g.fillRect(rect.x, rect.y, rect.w, rect.h);

      if (tile.index === 10) {
        this.drawJailSubZones(g);
      }

      if (tile.kind === 'property' && rect.bandRect) {
        const groupColor = Phaser.Display.Color.HexStringToColor(
          PROPERTY_GROUPS[tile.group].color,
        ).color;
        g.fillStyle(groupColor, 1);
        g.fillRect(rect.bandRect.x, rect.bandRect.y, rect.bandRect.w, rect.bandRect.h);
        g.lineStyle(1.5, frameColor, 0.25);
        g.strokeRect(rect.bandRect.x, rect.bandRect.y, rect.bandRect.w, rect.bandRect.h);
      }

      g.lineStyle(1.5, borderColor, 1);
      g.strokeRect(rect.x, rect.y, rect.w, rect.h);

      this.drawTileLabels(tile, rect);
    }

    // Viền trong ngăn trung tâm bàn cờ #2B2D42
    g.lineStyle(3, frameColor, 0.9);
    g.strokeRect(BOARD_INNER_RECT.x, BOARD_INNER_RECT.y, BOARD_INNER_RECT.w, BOARD_INNER_RECT.h);

    // Tiêu đề trung tâm bàn cờ — tăng khoảng đệm trên/dưới để dấu tiếng Việt ("Ù", "Ố", "Ờ", "Ỉ", "Ồ") không bị dính hay cắt
    const cx = BOARD_INNER_RECT.x + BOARD_INNER_RECT.w / 2;
    const titleBanner = this.add.graphics();
    titleBanner.setDepth(3);
    titleBanner.fillStyle(0xffffff, 0.96);
    titleBanner.fillRoundedRect(cx - 224, BOARD_INNER_RECT.y + 18, 448, 86, 18);
    titleBanner.lineStyle(3, frameColor, 1);
    titleBanner.strokeRoundedRect(cx - 224, BOARD_INNER_RECT.y + 18, 448, 86, 18);

    titleBanner.fillStyle(0x0284c7, 0.11);
    titleBanner.fillRoundedRect(cx - 210, BOARD_INNER_RECT.y + 72, 420, 24, 8);

    this.add
      .text(cx, BOARD_INNER_RECT.y + 49, 'TRÙM PHỐ SÀI GÒN', {
        fontFamily: this.theme.fontTitle,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#2B2D42',
        padding: { left: 8, right: 8, top: 10, bottom: 6 },
      })
      .setOrigin(0.5)
      .setResolution(TEXT_RESOLUTION)
      .setDepth(4);

    this.add
      .text(cx, BOARD_INNER_RECT.y + 84, 'CỜ TỈ PHÚ TP. HỒ CHÍ MINH', {
        fontFamily: this.theme.fontBody,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#0284C7',
        padding: { left: 6, right: 6, top: 4, bottom: 4 },
      })
      .setOrigin(0.5)
      .setResolution(TEXT_RESOLUTION)
      .setDepth(4);

    // Hai chồng bài úp Cơ hội / Khí vận hai bên vùng thẻ vừa rút
    const cardCenterY = CARD_SLOT_RECT.y + CARD_SLOT_RECT.h / 2;
    this.drawDeckStack(CARD_SLOT_RECT.x - 86, cardCenterY, 'CƠ HỘI', 0xd97706, 0xfffbeb);
    this.drawDeckStack(
      CARD_SLOT_RECT.x + CARD_SLOT_RECT.w + 86,
      cardCenterY,
      'KHÍ VẬN',
      0x7c3aed,
      0xf5f3ff,
    );

    // Khung nét dịu đánh dấu vùng chờ "Thẻ vừa rút" ở giữa bàn
    const slotG = this.add.graphics();
    slotG.setDepth(3);
    slotG.fillStyle(0xffffff, 0.65);
    slotG.fillRoundedRect(CARD_SLOT_RECT.x, CARD_SLOT_RECT.y, CARD_SLOT_RECT.w, CARD_SLOT_RECT.h, 16);
    slotG.lineStyle(2, 0xcbd5e1, 1);
    slotG.strokeRoundedRect(CARD_SLOT_RECT.x, CARD_SLOT_RECT.y, CARD_SLOT_RECT.w, CARD_SLOT_RECT.h, 16);

    this.add
      .text(
        CARD_SLOT_RECT.x + CARD_SLOT_RECT.w / 2,
        cardCenterY,
        'Thẻ vừa rút sẽ hiện tại đây',
        {
          fontFamily: this.theme.fontBody,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#64748B',
          padding: { left: 4, right: 4, top: 4, bottom: 4 },
        },
      )
      .setOrigin(0.5)
      .setResolution(TEXT_RESOLUTION)
      .setDepth(3);
  }

  private drawJailSubZones(g: Phaser.GameObjects.Graphics): void {
    const { jailedRect, visitingLeftStrip, visitingBottomStrip } = getJailZoneRects();
    const visitBg = cssHexToNumber(this.theme.tileJailVisitBg, 0xefe5d1);
    const cellBg = cssHexToNumber(this.theme.tileJailCellBg, 0xfbe0dc);

    g.fillStyle(visitBg, 1);
    g.fillRect(visitingLeftStrip.x, visitingLeftStrip.y, visitingLeftStrip.w, visitingLeftStrip.h);
    g.fillRect(
      visitingBottomStrip.x,
      visitingBottomStrip.y,
      visitingBottomStrip.w,
      visitingBottomStrip.h,
    );

    g.fillStyle(cellBg, 1);
    g.fillRect(jailedRect.x, jailedRect.y, jailedRect.w, jailedRect.h);

    g.lineStyle(2, 0xdc2626, 0.25);
    for (let i = 1; i <= 4; i += 1) {
      const bx = jailedRect.x + i * (jailedRect.w / 5);
      g.beginPath();
      g.moveTo(bx, jailedRect.y + 4);
      g.lineTo(bx, jailedRect.y + jailedRect.h - 4);
      g.strokePath();
    }

    g.lineStyle(2.5, 0x2b2d42, 0.85);
    g.strokeRect(jailedRect.x, jailedRect.y, jailedRect.w, jailedRect.h);

    this.add
      .text(jailedRect.x + jailedRect.w / 2, jailedRect.y + 15, 'KẸT XE', {
        fontFamily: this.theme.fontTitle,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#DC2626',
        padding: { left: 4, right: 4, top: 4, bottom: 3 },
      })
      .setOrigin(0.5)
      .setResolution(TEXT_RESOLUTION)
      .setDepth(3);

    this.add
      .text(
        visitingBottomStrip.x + 84,
        visitingBottomStrip.y + 25,
        'ĐI NGANG',
        {
          fontFamily: this.theme.fontBody,
          fontSize: '13.5px',
          fontStyle: 'bold',
          color: '#475569',
          padding: { left: 3, right: 3, top: 3, bottom: 3 },
        },
      )
      .setOrigin(0.5)
      .setResolution(TEXT_RESOLUTION)
      .setDepth(3);

    this.pendingIcons.push({
      x: visitingLeftStrip.x + visitingLeftStrip.w / 2,
      y: visitingLeftStrip.y + 18,
      size: 18,
      icon: 'traffic',
      depth: 3,
    });
  }

  private drawDeckStack(
    cx: number,
    cy: number,
    label: string,
    borderColor: number,
    fillColor: number,
  ): void {
    const w = 132;
    const h = 152;
    const g = this.add.graphics();
    g.setDepth(3);
    g.fillStyle(0x2b2d42, 0.12);
    g.fillRoundedRect(cx - w / 2 + 4, cy - h / 2 + 5, w, h, 14);
    g.fillStyle(fillColor, 1);
    g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 14);
    g.lineStyle(3, borderColor, 0.9);
    g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 14);

    g.lineStyle(1.5, borderColor, 0.35);
    g.strokeRoundedRect(cx - w / 2 + 8, cy - h / 2 + 8, w - 16, h - 16, 10);

    this.pendingIcons.push({
      x: cx,
      y: cy - 16,
      size: 36,
      icon: label === 'CƠ HỘI' ? 'chance' : 'fate',
      depth: 4,
    });

    this.add
      .text(cx, cy + 28, label, {
        fontFamily: this.theme.fontTitle,
        fontSize: '18px',
        fontStyle: 'bold',
        color: label === 'CƠ HỘI' ? '#B45309' : '#6D28D9',
        padding: { left: 4, right: 4, top: 6, bottom: 4 },
      })
      .setOrigin(0.5)
      .setResolution(TEXT_RESOLUTION)
      .setDepth(4);
  }

  private drawTileLabels(tile: TileConfig, rect: TileRect): void {
    if (tile.index === 10) {
      return;
    }

    const zones = getTileZones(tile.index);
    const label = shortTileLabel(tile);
    const price = getTilePriceLabel(tile);
    const iconName = getTileIconName(tile);

    // Chữ luôn nằm ngang, tối đa 2 dòng, cỡ tối thiểu 14px ở 1920×1080,
    // nằm gọn trong labelRect / priceRect để 4 quân cờ không bao giờ che.
    if (rect.isCorner) {
      if (tile.index === 0) {
        const banner = this.add.graphics();
        banner.setDepth(4);
        banner.fillStyle(0x16a34a, 1);
        banner.fillRoundedRect(
          zones.labelRect.x,
          zones.labelRect.y,
          zones.labelRect.w,
          zones.labelRect.h,
          6,
        );
        banner.lineStyle(1.5, 0x2b2d42, 0.85);
        banner.strokeRoundedRect(
          zones.labelRect.x,
          zones.labelRect.y,
          zones.labelRect.w,
          zones.labelRect.h,
          6,
        );

        this.add
          .text(
            zones.labelRect.x + zones.labelRect.w / 2,
            zones.labelRect.y + zones.labelRect.h / 2 + 1,
            'XUẤT PHÁT',
            {
              fontFamily: this.theme.fontTitle,
              fontSize: '15px',
              fontStyle: 'bold',
              color: '#FFFFFF',
              padding: { left: 4, right: 4, top: 4, bottom: 4 },
            },
          )
          .setOrigin(0.5)
          .setResolution(TEXT_RESOLUTION)
          .setDepth(5);

        if (price && zones.priceRect) {
          this.add
            .text(
              zones.priceRect.x + zones.priceRect.w / 2,
              zones.priceRect.y + zones.priceRect.h / 2,
              price,
              {
                fontFamily: this.theme.fontBody,
                fontSize: '14px',
                fontStyle: 'bold',
                color: '#16A34A',
                padding: { left: 2, right: 2, top: 2, bottom: 2 },
              },
            )
            .setOrigin(0.5)
            .setResolution(TEXT_RESOLUTION)
            .setDepth(4);
        }
        return;
      }

      // Góc #20 (Công viên Tao Đàn) và #30 (Vào Trạm kẹt xe)
      if (iconName) {
        this.pendingIcons.push({
          x: rect.centerX,
          y: zones.labelRect.y + 15,
          size: 36,
          icon: iconName,
          depth: 3,
        });
      }
      this.add
        .text(rect.centerX, zones.labelRect.y + 49, label, {
          fontFamily: this.theme.fontBody,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#1E293B',
          align: 'center',
          lineSpacing: 1,
          padding: { left: 2, right: 2, top: 4, bottom: 4 },
          wordWrap: { width: zones.labelRect.w - 4 },
        })
        .setOrigin(0.5)
        .setResolution(TEXT_RESOLUTION)
        .setDepth(3);
      return;
    }

    if (rect.side === 'bottom' || rect.side === 'top') {
      const lr = zones.labelRect;
      const isProperty = tile.kind === 'property';

      if (iconName && !isProperty) {
        this.pendingIcons.push({
          x: rect.centerX,
          y: lr.y + 12,
          size: 26,
          icon: iconName,
          depth: 3,
        });
      }

      const nameY = isProperty ? lr.y + lr.h / 2 : lr.y + 43;

      this.add
        .text(rect.centerX, nameY, label, {
          fontFamily: this.theme.fontBody,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#1E293B',
          align: 'center',
          lineSpacing: 1,
          padding: { left: 2, right: 2, top: 4, bottom: 4 },
          wordWrap: { width: lr.w, useAdvancedWrap: true },
        })
        .setOrigin(0.5)
        .setResolution(TEXT_RESOLUTION)
        .setDepth(3);

      if (price && zones.priceRect) {
        this.add
          .text(rect.centerX, zones.priceRect.y + zones.priceRect.h / 2, price, {
            fontFamily: this.theme.fontBody,
            fontSize: '14px',
            fontStyle: 'bold',
            color: tile.kind === 'tax' ? '#DC2626' : '#64748B',
            padding: { left: 2, right: 2, top: 2, bottom: 2 },
          })
          .setOrigin(0.5)
          .setResolution(TEXT_RESOLUTION)
          .setDepth(3);
      }
      return;
    }

    // Cạnh trái / phải: dải trên = (biểu tượng nhỏ + tên), dải giữa = 1–4 quân cờ, dải dưới = giá
    const lr = zones.labelRect;
    const isProperty = tile.kind === 'property';
    let textCenterX = lr.x + lr.w / 2;
    let textWrapW = lr.w;

    if (iconName && !isProperty) {
      this.pendingIcons.push({
        x: lr.x + 12,
        y: lr.y + lr.h / 2,
        size: 23,
        icon: iconName,
        depth: 3,
      });
      textCenterX = lr.x + 25 + (lr.w - 25) / 2;
      textWrapW = lr.w - 25;
    }

    const hasTwoLines = label.includes('\n');
    this.add
      .text(textCenterX, lr.y + lr.h / 2 + (hasTwoLines ? 2 : 0), label, {
        fontFamily: this.theme.fontBody,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#1E293B',
        align: 'center',
        lineSpacing: 0,
        padding: { left: 2, right: 2, top: 3, bottom: 3 },
        wordWrap: { width: textWrapW, useAdvancedWrap: true },
      })
      .setOrigin(0.5)
      .setResolution(TEXT_RESOLUTION)
      .setDepth(3);

    if (price && zones.priceRect) {
      this.add
        .text(
          zones.priceRect.x + zones.priceRect.w / 2,
          zones.priceRect.y + zones.priceRect.h / 2,
          price,
          {
            fontFamily: this.theme.fontBody,
            fontSize: '14px',
            fontStyle: 'bold',
            color: tile.kind === 'tax' ? '#DC2626' : '#64748B',
            padding: { left: 2, right: 2, top: 2, bottom: 2 },
          },
        )
        .setOrigin(0.5)
        .setResolution(TEXT_RESOLUTION)
        .setDepth(3);
    }
  }

  private createDiceWidgets(): void {
    const cx = DICE_TRAY_RECT.x + DICE_TRAY_RECT.w / 2;
    this.diceCenterY = DICE_TRAY_RECT.y + DICE_TRAY_RECT.h / 2;

    this.diceTrayGraphics = this.add.graphics();
    this.diceTrayGraphics.setDepth(3);
    this.drawDiceTray();

    const die1 = this.createSingleDie(cx - 52, this.diceCenterY - 14);
    const die2 = this.createSingleDie(cx + 52, this.diceCenterY - 14);
    this.diceViews = [die1, die2];

    // Dùng Be Vietnam Pro cho dòng "Bấm để đổ (Space)" để dấu chồng tiếng Việt ("ể", "ổ") rõ nét tuyệt đối
    this.diceBadgeText = this.add
      .text(cx, this.diceCenterY + 46, 'Sẵn sàng đổ xúc xắc', {
        fontFamily: this.theme.fontBody,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#0284C7',
        padding: { left: 6, right: 6, top: 6, bottom: 6 },
      })
      .setOrigin(0.5)
      .setResolution(TEXT_RESOLUTION)
      .setDepth(6);

    const hitZone = this.add
      .zone(cx, this.diceCenterY, DICE_TRAY_RECT.w, DICE_TRAY_RECT.h)
      .setInteractive({ useHandCursor: true })
      .setDepth(7);

    hitZone.on('pointerover', () => {
      this.diceHovered = true;
      this.drawDiceTray();
    });
    hitZone.on('pointerout', () => {
      this.diceHovered = false;
      this.drawDiceTray();
    });
    hitZone.on('pointerdown', () => {
      this.callbacks.onDiceClick();
    });

    this.renderDiceValues(1, 1, false, true);
  }

  private drawDiceTray(): void {
    if (!this.diceTrayGraphics) return;
    const { x, y, w, h } = DICE_TRAY_RECT;
    const g = this.diceTrayGraphics;
    g.clear();

    g.fillStyle(0x2b2d42, this.canRoll ? 0.14 : 0.08);
    g.fillRoundedRect(x + 2, y + 5, w, h, 22);

    const fillHex = this.canRoll && this.diceHovered ? 0xf0f9ff : 0xffffff;
    g.fillStyle(fillHex, 0.98);
    g.fillRoundedRect(x, y, w, h, 22);

    if (this.canRoll) {
      const pulse = 0.55 + Math.sin(this.activePlayerPulse * 0.9) * 0.35;
      const borderColor = this.diceHovered ? 0x0369a1 : 0x0284c7;
      g.lineStyle(5, 0x38bdf8, pulse * 0.55);
      g.strokeRoundedRect(x - 3, y - 3, w + 6, h + 6, 25);
      g.lineStyle(3.5, borderColor, 1);
      g.strokeRoundedRect(x, y, w, h, 22);
    } else {
      g.lineStyle(3, 0x2b2d42, 0.78);
      g.strokeRoundedRect(x, y, w, h, 22);
    }
  }

  private createSingleDie(x: number, y: number): DiceView {
    const container = this.add.container(x, y);
    container.setDepth(6);

    const bg = this.add.graphics();
    bg.fillStyle(0x2b2d42, 0.14);
    bg.fillRoundedRect(-31, -28, 66, 66, 14);
    bg.fillStyle(0xffffff, 1);
    bg.fillRoundedRect(-33, -33, 66, 66, 14);
    bg.lineStyle(3, 0x2b2d42, 1);
    bg.strokeRoundedRect(-33, -33, 66, 66, 14);

    const pips = this.add.graphics();
    container.add([bg, pips]);
    return { container, bg, pips };
  }

  private updateDiceIdleText(): void {
    if (!this.diceBadgeText) return;
    if (this.canRoll) {
      this.diceBadgeText.setText('Bấm để đổ (Space)');
      this.diceBadgeText.setColor(this.diceHovered ? '#0369A1' : '#0284C7');
    } else {
      this.diceBadgeText.setText('Chờ lượt đổ xúc xắc');
      this.diceBadgeText.setColor('#64748B');
    }
  }

  private renderDiceValues(d1: number, d2: number, isDouble: boolean, idle = false): void {
    if (!this.diceViews) return;
    this.drawDiePips(this.diceViews[0], d1);
    this.drawDiePips(this.diceViews[1], d2);

    if (idle) {
      this.updateDiceIdleText();
    } else if (isDouble) {
      this.diceBadgeText.setText(
        this.canRoll ? `ĐÔI ${d1 + d2}! Bấm đổ tiếp` : `Tổng ${d1 + d2} • ĐÔI!`,
      );
      this.diceBadgeText.setColor('#DC2626');
    } else {
      this.diceBadgeText.setText(this.canRoll ? 'Bấm để đổ (Space)' : `Tổng ${d1 + d2}`);
      this.diceBadgeText.setColor(this.canRoll ? '#0284C7' : '#1E293B');
    }
  }

  private drawDiePips(die: DiceView, value: number): void {
    const clamped = Math.min(6, Math.max(1, value));
    const coords = DICE_PIP_LAYOUT[clamped];
    die.pips.clear();
    const pipColor = clamped === 1 || clamped === 4 ? 0xdc2626 : 0x2b2d42;
    die.pips.fillStyle(pipColor, 1);
    for (const [px, py] of coords) {
      die.pips.fillCircle(px * 15, py * 15, clamped === 1 ? 8 : 5.8);
    }
  }

  private playDiceRollAnimation(finalDice: [number, number]): Promise<void> {
    if (!this.diceViews) return Promise.resolve();
    const [d1View, d2View] = this.diceViews;
    const baseY = this.diceCenterY - 14;
    const isDouble = finalDice[0] === finalDice[1];
    this.diceBadgeText.setText('Đang đổ...');
    this.diceBadgeText.setColor('#F59E0B');

    return new Promise((resolve) => {
      let tick = 0;
      const maxTicks = 6;
      let timer: Phaser.Time.TimerEvent | null = null;
      let squashTween: Phaser.Tweens.Tween | null = null;
      let settleTween: Phaser.Tweens.Tween | null = null;

      const speed = this.speedMultiplier;
      const tickDelay = scaleAnimationDuration(50, speed, 16);
      const squashDuration = scaleAnimationDuration(130, speed, 36);
      const fallbackMs = Math.max(260, tickDelay * (maxTicks + 1) + squashDuration + 420);

      const guard = createAnimationGuard(
        () => resolve(),
        fallbackMs,
        () => {
          timer?.remove();
          squashTween?.stop();
          settleTween?.stop();
          d1View.container.setAngle(0);
          d2View.container.setAngle(0);
          d1View.container.y = baseY;
          d2View.container.y = baseY;
          d1View.container.setScale(1, 1);
          d2View.container.setScale(1, 1);
          this.renderDiceValues(finalDice[0], finalDice[1], isDouble);
        },
        (cb, ms) => window.setTimeout(cb, ms),
        (id) => window.clearTimeout(id),
      );

      timer = this.time.addEvent({
        delay: tickDelay,
        repeat: maxTicks,
        callback: () => {
          if (guard.isFinished()) return;
          tick += 1;
          if (tick <= maxTicks) {
            const progress = tick / maxTicks;
            const bounce = Math.sin(progress * Math.PI);
            const fake1 = 1 + Math.floor(Math.random() * 6);
            const fake2 = 1 + Math.floor(Math.random() * 6);
            this.drawDiePips(d1View, fake1);
            this.drawDiePips(d2View, fake2);
            // Xoay lắc ±18° theo docs/REDESIGN.md
            const angle1 = (tick % 2 === 0 ? 1 : -1) * (18 * (1 - progress * 0.35));
            const angle2 = (tick % 2 === 0 ? -1 : 1) * (18 * (1 - progress * 0.35));
            d1View.container.setAngle(angle1);
            d2View.container.setAngle(angle2);
            d1View.container.y = baseY - bounce * 28;
            d2View.container.y = baseY - bounce * 24;
            d1View.container.setScale(0.96 + bounce * 0.04, 1.04 + bounce * 0.04);
            d2View.container.setScale(0.96 + bounce * 0.04, 1.04 + bounce * 0.04);
          } else {
            timer?.remove();
            d1View.container.setAngle(0);
            d2View.container.setAngle(0);
            d1View.container.y = baseY;
            d2View.container.y = baseY;
            this.renderDiceValues(finalDice[0], finalDice[1], isDouble);
            if (isDouble) {
              this.spawnDoubleGoldFlash();
            }
            // Rơi xuống chạm khay có nén-giãn (squash & stretch) rồi trở về 1×1
            d1View.container.setScale(1.18, 0.84);
            d2View.container.setScale(1.18, 0.84);
            squashTween = this.tweens.add({
              targets: [d1View.container, d2View.container],
              scaleX: 0.96,
              scaleY: 1.05,
              duration: Math.round(squashDuration * 0.45),
              ease: 'Cubic.Out',
              onComplete: () => {
                if (guard.isFinished()) return;
                settleTween = this.tweens.add({
                  targets: [d1View.container, d2View.container],
                  scaleX: 1,
                  scaleY: 1,
                  duration: Math.round(squashDuration * 0.55),
                  ease: 'Back.Out',
                  onComplete: () => guard.finish(),
                });
              },
            });
          }
        },
      });
    });
  }

  private setupTileInteractivity(): void {
    for (const tile of BOARD_TILES) {
      const rect = TILE_RECTS[tile.index];
      const hitZone = this.add
        .zone(rect.centerX, rect.centerY, rect.w, rect.h)
        .setInteractive({ useHandCursor: true })
        .setDepth(5);

      hitZone.on('pointerover', () => {
        this.hoveredTileIndex = tile.index;
        this.redrawHighlights();
      });
      hitZone.on('pointerout', () => {
        if (this.hoveredTileIndex === tile.index) {
          this.hoveredTileIndex = null;
          this.redrawHighlights();
        }
      });
      hitZone.on('pointerdown', () => {
        this.callbacks.onTileClick(tile.index);
      });
    }
  }

  private redrawPropertyOverlays(state: GameState): void {
    this.tileOverlayGraphics.clear();
    this.tileOverlayGraphics.setDepth(4);

    this.children
      .getAll()
      .filter((obj) => obj.getData('dynamicOverlay') === true)
      .forEach((obj) => obj.destroy());

    for (const tile of BOARD_TILES) {
      const prop = state.properties[tile.index];
      if (!prop || prop.ownerId === null) continue;

      const rect = TILE_RECTS[tile.index];
      const visual = this.playerVisuals.find((v) => v.playerId === prop.ownerId);
      const ownerColorHex = visual?.character.color ?? '#0EA5E9';
      const ownerColor = Phaser.Display.Color.HexStringToColor(ownerColorHex).color;
      const ownerMark = visual?.character.ownerMark ?? String(prop.ownerId + 1);

      // Viền mảnh theo màu chủ đất sát mép trong ô (dấu hiệu phụ)
      this.tileOverlayGraphics.lineStyle(2.5, ownerColor, 0.72);
      this.tileOverlayGraphics.strokeRect(rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3);

      // Kẹp đánh dấu chủ đất nhỏ ở mép ngoài khung bàn cờ (khác hẳn kiểu quân cờ tròn!)
      const marker = getOwnerMarkerRect(tile.index);
      this.tileOverlayGraphics.fillStyle(ownerColor, 1);
      this.tileOverlayGraphics.fillRoundedRect(marker.x, marker.y, marker.w, marker.h, 4);
      this.tileOverlayGraphics.lineStyle(1.4, 0xffffff, 1);
      this.tileOverlayGraphics.strokeRoundedRect(marker.x, marker.y, marker.w, marker.h, 4);

      const markText = this.add
        .text(marker.x + marker.w / 2, marker.y + marker.h / 2 + 0.5, ownerMark, {
          fontFamily: this.theme.fontBody,
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#FFFFFF',
          padding: { top: 1, bottom: 1 },
        })
        .setOrigin(0.5)
        .setResolution(TEXT_RESOLUTION)
        .setDepth(6);
      markText.setData('dynamicOverlay', true);

      // Nếu đang thế chấp -> phủ mờ viền nhẹ + nhãn `TC` gọn ở dải màu/mép ngoài (KHÔNG đè tên, giá hay quân cờ!)
      if (prop.mortgaged) {
        this.tileOverlayGraphics.fillStyle(0x2b2d42, 0.24);
        this.tileOverlayGraphics.fillRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
        const mortRect = getMortgagedBadgeRect(tile.index);
        this.tileOverlayGraphics.fillStyle(0xdc2626, 1);
        this.tileOverlayGraphics.fillRoundedRect(mortRect.x, mortRect.y, mortRect.w, mortRect.h, 3);
        this.tileOverlayGraphics.lineStyle(1.4, 0xfef08a, 1);
        this.tileOverlayGraphics.strokeRoundedRect(mortRect.x, mortRect.y, mortRect.w, mortRect.h, 3);

        const tag = this.add
          .text(mortRect.x + mortRect.w / 2, mortRect.y + mortRect.h / 2 + 0.5, 'TC', {
            fontFamily: this.theme.fontBody,
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#FEF08A',
            padding: { top: 1, bottom: 1 },
          })
          .setOrigin(0.5)
          .setResolution(TEXT_RESOLUTION)
          .setDepth(8);
        tag.setData('dynamicOverlay', true);
      }

      // Vẽ nhà (1–4 căn WebP) hoặc cao ốc (WebP) trên dải màu
      if (tile.kind === 'property' && rect.bandRect && (prop.hasHotel || prop.houses > 0)) {
        const br = rect.bandRect;
        if (prop.hasHotel) {
          if (this.textures.exists(HOTEL_TEXTURE_KEY)) {
            const img = this.add.image(br.x + br.w / 2, br.y + br.h / 2 - 2, HOTEL_TEXTURE_KEY);
            img.setDisplaySize(28, 28);
            img.setDepth(7);
            img.setData('dynamicOverlay', true);
            img.setData('buildTileIndex', tile.index);
            img.setData('buildSlot', 'hotel');
          } else {
            this.tileOverlayGraphics.fillStyle(0xdc2626, 1);
            this.tileOverlayGraphics.fillRoundedRect(br.x + br.w / 2 - 11, br.y + br.h / 2 - 7, 22, 14, 3);
            this.tileOverlayGraphics.lineStyle(1.5, 0xffffff, 1);
            this.tileOverlayGraphics.strokeRoundedRect(br.x + br.w / 2 - 11, br.y + br.h / 2 - 7, 22, 14, 3);
          }
        } else {
          const count = prop.houses;
          const hasWebp = this.textures.exists(HOUSE_TEXTURE_KEY);
          for (let h = 0; h < count; h += 1) {
            const pos = this.getHouseSlotPosition(rect, count, h);
            if (!pos) continue;
            if (hasWebp) {
              const img = this.add.image(pos.x, pos.y - 1, HOUSE_TEXTURE_KEY);
              img.setDisplaySize(17, 17);
              img.setDepth(7);
              img.setData('dynamicOverlay', true);
              img.setData('buildTileIndex', tile.index);
              img.setData('buildSlot', `house_${h}`);
            } else {
              this.tileOverlayGraphics.fillStyle(0x16a34a, 1);
              this.tileOverlayGraphics.fillRoundedRect(pos.x - 5, pos.y - 5, 10, 10, 2);
              this.tileOverlayGraphics.lineStyle(1.4, 0xffffff, 1);
              this.tileOverlayGraphics.strokeRoundedRect(pos.x - 5, pos.y - 5, 10, 10, 2);
            }
          }
        }
      }
    }
  }

  private redrawHighlights(): void {
    this.highlightGraphics.clear();
    this.highlightGraphics.setDepth(5);

    if (this.hoveredTileIndex !== null) {
      const r = TILE_RECTS[this.hoveredTileIndex];
      this.highlightGraphics.lineStyle(3, 0x0284c7, 0.85);
      this.highlightGraphics.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
    }

    if (this.selectedTileIndex !== null) {
      const r = TILE_RECTS[this.selectedTileIndex];
      this.highlightGraphics.lineStyle(4, 0xf59e0b, 1);
      this.highlightGraphics.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    }

    if (
      this.lastState?.pendingBuyTileIndex !== null &&
      this.lastState?.pendingBuyTileIndex !== undefined
    ) {
      const r = TILE_RECTS[this.lastState.pendingBuyTileIndex];
      this.highlightGraphics.lineStyle(4, 0x16a34a, 0.95);
      this.highlightGraphics.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    }
  }

  private loadSvgTextures(): Promise<void> {
    const tasks: Promise<void>[] = [];

    tasks.push(this.loadImageTexture(CENTER_MARKET_TEXTURE_KEY, CENTER_MARKET_URL));
    tasks.push(this.loadImageTexture(HOUSE_TEXTURE_KEY, HOUSE_ICON_URL));
    tasks.push(this.loadImageTexture(HOTEL_TEXTURE_KEY, HOTEL_ICON_URL));

    for (const iconName of BOARD_ICON_NAMES) {
      const fluentKey = (iconName === 'money_wing' ? 'money_wing' : iconName) as FluentIconName;
      const src =
        FLUENT_ICONS[fluentKey] ?? iconDataUri(iconName, 48, this.theme.inkOutline);
      tasks.push(this.loadImageTexture(`${ICON_TEXTURE_PREFIX}${iconName}`, src));
    }

    for (const character of DEFAULT_CHARACTERS) {
      const key = `${TOKEN_TEXTURE_PREFIX}${character.id}`;
      tasks.push(this.loadImageTexture(key, getCharacterTokenSrc(character, 96)));
    }

    return Promise.all(tasks).then(() => undefined);
  }

  private flushPendingIcons(): void {
    for (const item of this.pendingIcons) {
      const key = `${ICON_TEXTURE_PREFIX}${item.icon}`;
      if (!this.textures.exists(key)) continue;
      const img = this.add.image(item.x, item.y, key);
      img.setDisplaySize(item.size, item.size);
      img.setDepth(item.depth);
    }
    this.pendingIcons = [];
  }

  private loadImageTexture(key: string, dataUri: string): Promise<void> {
    if (this.textures.exists(key)) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        if (!this.textures.exists(key)) {
          this.textures.addImage(key, img);
        }
        resolve();
      };
      img.onerror = () => resolve();
      img.src = dataUri;
    });
  }

  private addSkylineArtwork(): void {
    if (!this.textures.exists(CENTER_MARKET_TEXTURE_KEY)) return;
    const cx = BOARD_INNER_RECT.x + BOARD_INNER_RECT.w / 2;
    // Nằm gọn giữa banner sự kiện (đáy y=312) và khay xúc xắc (đỉnh y=527)
    const artY = BOARD_INNER_RECT.y + 266;
    const art = this.add.image(cx, artY, CENTER_MARKET_TEXTURE_KEY);
    art.setDisplaySize(202, 202);
    art.setAlpha(0.98);
    art.setDepth(2.5);
  }

  private rebuildTokens(): void {
    this.tokenContainers.forEach((c) => c.destroy());
    this.tokenContainers.clear();
    this.tokenGlows.clear();

    const baseR = BASE_TOKEN_DIAMETER / 2; // 17px -> đường kính cơ sở đúng BASE_TOKEN_DIAMETER

    for (const visual of this.playerVisuals) {
      const key = `${TOKEN_TEXTURE_PREFIX}${visual.character.id}`;
      const container = this.add.container(0, 0);
      container.setDepth(10 + visual.playerId);

      // Bóng đổ quân cờ
      const shadow = this.add.ellipse(0, baseR - 1, BASE_TOKEN_DIAMETER * 0.72, 7, 0x2b2d42, 0.34);

      // Vòng sáng báo tới lượt
      const glow = this.add.circle(0, 0, baseR + 3, 0xf59e0b, 0.35);
      glow.setStrokeStyle(2.5, 0xf59e0b, 0.95);

      // Đế / huy hiệu mở khóa theo Chiến dịch (vẫn giữ rõ mặt tròn nhân vật phía trên)
      const baseBadge = this.createTokenBaseGraphic(visual.tokenBaseId ?? 'none', baseR);

      // Viền trắng đậm cho quân cờ
      const whiteRim = this.add.circle(0, 0, baseR, 0xffffff, 1);
      whiteRim.setStrokeStyle(1.8, 0x2b2d42, 0.9);

      const innerSize = BASE_TOKEN_DIAMETER - 4;
      const sprite = this.textures.exists(key)
        ? this.add.image(0, 0, key).setDisplaySize(innerSize, innerSize)
        : this.add.circle(
            0,
            0,
            innerSize / 2,
            Phaser.Display.Color.HexStringToColor(visual.character.color).color,
          );

      const children: Phaser.GameObjects.GameObject[] = [shadow, glow];
      if (baseBadge) children.push(baseBadge);
      children.push(whiteRim, sprite);
      container.add(children);
      this.tokenContainers.set(visual.playerId, container);
      this.tokenGlows.set(visual.playerId, glow);
    }
  }

  private createTokenBaseGraphic(
    baseId: TokenBaseId,
    baseR: number,
  ): Phaser.GameObjects.Graphics | null {
    if (baseId === 'none') return null;
    const g = this.add.graphics();
    if (baseId === 'motorbike') {
      // Đế xe máy Sài Gòn: thân xanh + 2 bánh tối dưới chân dung
      g.fillStyle(0x0284c7, 1);
      g.lineStyle(1.5, 0x2b2d42, 1);
      g.fillRoundedRect(-baseR - 4, baseR - 9, (baseR + 4) * 2, 11, 5);
      g.strokeRoundedRect(-baseR - 4, baseR - 9, (baseR + 4) * 2, 11, 5);
      g.fillStyle(0x1e293b, 1);
      g.fillCircle(-baseR + 3, baseR + 2, 4);
      g.fillCircle(baseR - 3, baseR + 2, 4);
      g.fillStyle(0xfef08a, 1);
      g.fillCircle(baseR + 1, baseR - 5, 2.2);
      return g;
    }
    if (baseId === 'banh_mi') {
      // Đế xe bánh mì: khung kem ấm + sọc cam
      g.fillStyle(0xfef3c7, 1);
      g.lineStyle(1.5, 0x2b2d42, 1);
      g.fillRoundedRect(-baseR - 5, baseR - 10, (baseR + 5) * 2, 12, 4);
      g.strokeRoundedRect(-baseR - 5, baseR - 10, (baseR + 5) * 2, 12, 4);
      g.fillStyle(0xd97706, 1);
      g.fillRect(-baseR - 3, baseR - 3, (baseR + 3) * 2, 4);
      g.fillStyle(0x1e293b, 1);
      g.fillCircle(-baseR + 3, baseR + 2, 3.2);
      g.fillCircle(baseR - 3, baseR + 2, 3.2);
      return g;
    }
    if (baseId === 'canoe') {
      // Đế ca nô xanh biển + vệt sóng trắng
      g.fillStyle(0x0d9488, 1);
      g.lineStyle(1.5, 0x2b2d42, 1);
      g.beginPath();
      g.moveTo(-baseR - 6, baseR - 6);
      g.lineTo(baseR + 6, baseR - 6);
      g.lineTo(baseR + 2, baseR + 4);
      g.lineTo(-baseR - 2, baseR + 4);
      g.closePath();
      g.fillPath();
      g.strokePath();
      g.lineStyle(1.5, 0xe0f2fe, 1);
      g.beginPath();
      g.moveTo(-baseR - 2, baseR - 1);
      g.lineTo(baseR + 2, baseR - 1);
      g.strokePath();
      return g;
    }
    // gold_tower: đế tháp vàng ánh kim + 2 đỉnh vương miện nhỏ hai bên
    g.fillStyle(0xfacc15, 1);
    g.lineStyle(1.5, 0x713f12, 1);
    g.fillRoundedRect(-baseR - 5, baseR - 8, (baseR + 5) * 2, 10, 3);
    g.strokeRoundedRect(-baseR - 5, baseR - 8, (baseR + 5) * 2, 10, 3);
    g.fillStyle(0xfef08a, 1);
    g.beginPath();
    g.moveTo(-baseR - 4, baseR - 8);
    g.lineTo(-baseR - 1, baseR - 16);
    g.lineTo(-baseR + 3, baseR - 8);
    g.closePath();
    g.fillPath();
    g.strokePath();
    g.beginPath();
    g.moveTo(baseR + 4, baseR - 8);
    g.lineTo(baseR + 1, baseR - 16);
    g.lineTo(baseR - 3, baseR - 8);
    g.closePath();
    g.fillPath();
    g.strokePath();
    return g;
  }

  private placeAllTokens(state: GameState): void {
    const byTile = new Map<number, number[]>();
    for (const p of state.players) {
      if (p.bankrupt) {
        const c = this.tokenContainers.get(p.id);
        c?.setVisible(false);
        continue;
      }
      const list = byTile.get(p.position) ?? [];
      list.push(p.id);
      byTile.set(p.position, list);
    }

    byTile.forEach((playerIds, tileIndex) => {
      if (tileIndex === 10) {
        const jailedIds = playerIds.filter((pid) => state.players[pid]?.inJail);
        const visitingIds = playerIds.filter((pid) => !state.players[pid]?.inJail);

        jailedIds.forEach((pid, slotIdx) => {
          const container = this.tokenContainers.get(pid);
          if (!container) return;
          const placement = getJailTokenPlacement(slotIdx, jailedIds.length, true);
          container.setVisible(true);
          container.setScale(placement.diameter / BASE_TOKEN_DIAMETER);
          container.x = placement.x;
          container.y = placement.y;
        });

        visitingIds.forEach((pid, slotIdx) => {
          const container = this.tokenContainers.get(pid);
          if (!container) return;
          const placement = getJailTokenPlacement(slotIdx, visitingIds.length, false);
          container.setVisible(true);
          container.setScale(placement.diameter / BASE_TOKEN_DIAMETER);
          container.x = placement.x;
          container.y = placement.y;
        });
        return;
      }

      playerIds.forEach((pid, slotIdx) => {
        const container = this.tokenContainers.get(pid);
        if (!container) return;
        const placement = getTokenPlacement(tileIndex, slotIdx, playerIds.length, false);
        container.setVisible(true);
        container.setScale(placement.diameter / BASE_TOKEN_DIAMETER);
        container.x = placement.x;
        container.y = placement.y;
      });
    });
  }

  private animatePlayerMove(
    playerId: number,
    fromPos: number,
    toPos: number,
    sentToJail: boolean,
  ): Promise<void> {
    const container = this.tokenContainers.get(playerId);
    if (!container) return Promise.resolve();

    const baseScale = 0.92;
    this.animatingTokens = true;
    container.setScale(baseScale, baseScale);
    container.setDepth(25);

    if (sentToJail) {
      const startX = container.x;
      const startY = container.y;
      const dest = getJailTokenPlacement(0, 1, true);
      const speed = this.speedMultiplier;
      const jailDur = scaleAnimationDuration(420, speed, 80);
      const bounceDur = scaleAnimationDuration(110, speed, 24);
      const jailFallback = Math.max(300, jailDur + bounceDur + 400);
      return new Promise((resolve) => {
        let activeTween: Phaser.Tweens.Tween | null = null;
        let bounceTween: Phaser.Tweens.Tween | null = null;
        const guard = createAnimationGuard(
          () => resolve(),
          jailFallback,
          () => {
            activeTween?.stop();
            bounceTween?.stop();
            container.x = dest.x;
            container.y = dest.y;
            container.setScale(baseScale, baseScale);
            container.setDepth(10 + playerId);
            this.animatingTokens = false;
          },
          (cb, ms) => window.setTimeout(cb, ms),
          (id) => window.clearTimeout(id),
        );

        activeTween = this.tweens.addCounter({
          from: 0,
          to: 1,
          duration: jailDur,
          ease: 'Cubic.Out',
          onUpdate: (tween) => {
            if (guard.isFinished()) return;
            const t = tween.getValue() ?? 0;
            const arc = Math.sin(t * Math.PI) * 65;
            container.x = startX + (dest.x - startX) * t;
            container.y = startY + (dest.y - startY) * t - arc;
            container.setScale(baseScale * 0.94, baseScale * 1.08);
          },
          onComplete: () => {
            if (guard.isFinished()) return;
            this.spawnSmokePuff(dest.x, dest.y + 8, 5, 14);
            container.setScale(baseScale * 1.15, baseScale * 0.85);
            bounceTween = this.tweens.add({
              targets: container,
              scaleX: baseScale,
              scaleY: baseScale,
              duration: bounceDur,
              ease: 'Back.Out',
              onComplete: () => guard.finish(),
            });
          },
        });
      });
    }

    const path = getMovePath(fromPos, toPos);
    if (path.length === 0) {
      this.animatingTokens = false;
      return Promise.resolve();
    }

    const speed = this.speedMultiplier;
    const isLongJump = path.length > 12;
    const stepMs = scaleAnimationDuration(isLongJump ? 95 : 165, speed, 22);
    const pauseMs = scaleAnimationDuration(isLongJump ? 18 : 35, speed, 10);
    const maxDurationMs = Math.max(
      400,
      Math.min(4800, path.length * (stepMs + pauseMs) + Math.round(700 / (speed === 4 ? 2.5 : speed === 2 ? 1.6 : 1))),
    );

    return new Promise((resolve) => {
      const finalDest = getTokenPlacement(path[path.length - 1], 0, 1, false);
      let activeTween: Phaser.Tweens.Tween | null = null;
      let squashTween: Phaser.Tweens.Tween | null = null;
      let pauseTimer: Phaser.Time.TimerEvent | null = null;
      const guard = createAnimationGuard(
        () => resolve(),
        maxDurationMs,
        () => {
          activeTween?.stop();
          squashTween?.stop();
          pauseTimer?.remove();
          container.x = finalDest.x;
          container.y = finalDest.y;
          container.setScale(baseScale, baseScale);
          container.setDepth(10 + playerId);
          this.animatingTokens = false;
        },
        (cb, ms) => window.setTimeout(cb, ms),
        (id) => window.clearTimeout(id),
      );

      const runStep = (idx: number): void => {
        if (guard.isFinished()) return;
        if (idx >= path.length) {
          guard.finish();
          return;
        }
        const tileIdx = path[idx];
        const dest = getTokenPlacement(tileIdx, 0, 1, false);
        const startX = container.x;
        const startY = container.y;
        const isLastStep = idx === path.length - 1;

        activeTween = this.tweens.addCounter({
          from: 0,
          to: 1,
          duration: stepMs,
          ease: 'Quad.Out',
          onUpdate: (tween) => {
            if (guard.isFinished()) return;
            const t = tween.getValue() ?? 0;
            const arc = Math.sin(t * Math.PI);
            const hop = arc * (isLongJump ? 20 : 26);
            container.x = startX + (dest.x - startX) * t;
            container.y = startY + (dest.y - startY) * t - hop;
            container.setScale(baseScale * (1 - arc * 0.06), baseScale * (1 + arc * 0.09));
          },
          onComplete: () => {
            if (guard.isFinished()) return;
            if (tileIdx === 0) {
              this.spawnGoFlash();
            }
            // Đáp xuống nén nhẹ (scaleX: 1.15, scaleY: 0.85) kèm bụi trắng nhỏ
            container.setScale(baseScale * 1.15, baseScale * 0.85);
            this.spawnSmokePuff(dest.x, dest.y + 8, isLastStep ? 5 : 3, isLastStep ? 13 : 9);

            const settleDur = isLastStep ? Math.max(pauseMs * 2, 55) : pauseMs;
            squashTween = this.tweens.add({
              targets: container,
              scaleX: baseScale,
              scaleY: baseScale,
              duration: settleDur,
              ease: 'Quad.Out',
              onComplete: () => {
                if (guard.isFinished()) return;
                if (isLastStep) {
                  guard.finish();
                } else {
                  pauseTimer = this.time.delayedCall(Math.max(8, Math.round(pauseMs * 0.35)), () => {
                    runStep(idx + 1);
                  });
                }
              },
            });
          },
        });
      };

      runStep(0);
    });
  }
}
