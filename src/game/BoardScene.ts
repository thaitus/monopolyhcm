import Phaser from 'phaser';
import {
  BOARD_PALETTE,
  BOARD_TILES,
  DEFAULT_CHARACTERS,
  PROPERTY_GROUPS,
  type CharacterConfig,
  type TileConfig,
} from '../data';
import { getDecisionPlayerId, type GameState } from '../core';
import { buildCharacterSvg, buildSaigonSkylineSvg, svgToDataUri } from '../assets/svgs';
import {
  BOARD_INNER_RECT,
  BOARD_RECT,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  TILE_RECTS,
  getMovePath,
  getTokenSlotOffset,
  type TileRect,
} from './layout';

export interface PlayerVisual {
  playerId: number;
  character: CharacterConfig;
}

export interface BoardSceneCallbacks {
  onTileClick: (tileIndex: number) => void;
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
const SKYLINE_TEXTURE_KEY = 'saigon_skyline_svg';
const FONT_FAMILY = '"Segoe UI", "Be Vietnam Pro", system-ui, -apple-system, sans-serif';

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

function shortTileLabel(tile: TileConfig): string {
  switch (tile.index) {
    case 5:
      return 'Bến xe\nMiền Đông';
    case 10:
      return 'Thăm Trạm\nkẹt xe';
    case 15:
      return 'Bến xe\nMiền Tây';
    case 20:
      return 'Công viên\nTao Đàn';
    case 30:
      return 'Đi vào\nTrạm kẹt xe';
    case 34:
      return 'Chợ\nBến Thành';
    case 35:
      return 'Sân bay\nTSN';
    case 38:
      return 'Thuế\nnhà giàu';
    case 4:
      return 'Phí\ngửi xe';
    default:
      return tile.name;
  }
}

function getTileBgColor(tile: TileConfig): number {
  let hex: string = BOARD_PALETTE.tileBg;
  switch (tile.kind) {
    case 'go':
      hex = BOARD_PALETTE.goBg;
      break;
    case 'jail':
      hex = BOARD_PALETTE.jailBg;
      break;
    case 'parking':
      hex = BOARD_PALETTE.parkingBg;
      break;
    case 'go_to_jail':
      hex = BOARD_PALETTE.goToJailBg;
      break;
    case 'chance':
      hex = BOARD_PALETTE.chanceBg;
      break;
    case 'fate':
      hex = BOARD_PALETTE.fateBg;
      break;
    case 'tax':
      hex = BOARD_PALETTE.taxBg;
      break;
    case 'station':
      hex = BOARD_PALETTE.stationBg;
      break;
    case 'utility':
      hex = BOARD_PALETTE.utilityBg;
      break;
    default:
      hex = tile.index % 2 === 0 ? BOARD_PALETTE.tileBg : BOARD_PALETTE.tileAltBg;
  }
  return Phaser.Display.Color.HexStringToColor(hex).color;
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

function getTileIconEmoji(tile: TileConfig): string {
  switch (tile.kind) {
    case 'go':
      return '🏁';
    case 'jail':
      return '🚦';
    case 'parking':
      return '🌳';
    case 'go_to_jail':
      return '🚧';
    case 'chance':
      return '❓';
    case 'fate':
      return '🎴';
    case 'tax':
      return '💸';
    case 'station':
      if (tile.index === 25) return '🚆';
      if (tile.index === 35) return '✈️';
      return '🚌';
    case 'utility':
      return tile.index === 12 ? '⚡' : '💧';
    default:
      return '';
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
  private diceViews: [DiceView, DiceView] | null = null;
  private diceBadgeText!: Phaser.GameObjects.Text;
  private diceCenterY = 0;
  private lastState: GameState | null = null;
  private playerVisuals: PlayerVisual[] = DEFAULT_CHARACTERS.map((character, idx) => ({
    playerId: idx,
    character,
  }));
  private selectedTileIndex: number | null = null;
  private hoveredTileIndex: number | null = null;
  private texturesReady = false;
  private animatingTokens = false;

  constructor(callbacks: BoardSceneCallbacks) {
    super({ key: 'BoardScene' });
    this.callbacks = callbacks;
  }

  create(): void {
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
          const s = 1 + Math.sin(this.activePlayerPulse) * 0.14;
          glow.setScale(s);
          glow.setAlpha(0.75 + Math.sin(this.activePlayerPulse) * 0.25);
        } else {
          glow.setAlpha(0);
        }
      });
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

  syncStateImmediate(state: GameState): void {
    this.lastState = state;
    this.redrawPropertyOverlays(state);
    this.redrawHighlights();

    if (state.lastDice) {
      this.renderDiceValues(state.lastDice[0], state.lastDice[1], state.lastDice[0] === state.lastDice[1]);
    } else {
      this.renderDiceValues(1, 1, false, true);
    }

    if (this.texturesReady && !this.animatingTokens) {
      this.placeAllTokens(state);
    }
  }

  async animateDiceAndMove(
    prevState: GameState,
    nextState: GameState,
    movedPlayerId: number,
  ): Promise<void> {
    this.lastState = nextState;

    if (nextState.lastDice) {
      await this.playDiceRollAnimation(nextState.lastDice);
    }

    const fromPos = prevState.players[movedPlayerId]?.position ?? 0;
    const toPos = nextState.players[movedPlayerId]?.position ?? 0;
    const sentToJail =
      !prevState.players[movedPlayerId]?.inJail && nextState.players[movedPlayerId]?.inJail;

    if (fromPos !== toPos && this.texturesReady) {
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
    // Gradient nền trời Sài Gòn tươi sáng (xanh ngọc trên -> vàng nắng dịu dưới)
    bg.fillGradientStyle(0x7dd3fc, 0x7dd3fc, 0xfef3c7, 0xfde68a, 1);
    bg.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    // Dải đồi/nhà phố mờ ở xa hai bên cánh
    bg.fillStyle(0x93c5fd, 0.35);
    const leftBuildings = [
      [0, 620, 90, 460],
      [84, 540, 74, 540],
      [162, 660, 110, 420],
      [276, 590, 82, 490],
      [362, 640, 96, 440],
      [458, 560, 88, 520],
    ];
    for (const [x, y, w, h] of leftBuildings) {
      bg.fillRoundedRect(x, y, w, h, 8);
    }

    const rightBuildings = [
      [1385, 570, 86, 510],
      [1474, 650, 94, 430],
      [1572, 520, 76, 560],
      [1652, 610, 102, 470],
      [1758, 550, 84, 530],
      [1840, 635, 92, 445],
    ];
    for (const [x, y, w, h] of rightBuildings) {
      bg.fillRoundedRect(x, y, w, h, 8);
    }

    // Dải mặt đất dịu nhẹ phía dưới
    bg.fillStyle(0x86efac, 0.45);
    bg.fillRect(0, 845, STAGE_WIDTH, 235);
    bg.fillStyle(0x334155, 0.14);
    bg.fillRect(0, 875, STAGE_WIDTH, 205);
  }

  private initAmbientEffects(): void {
    // Mây hoạt hình trôi nhẹ
    const cloudDefs = [
      { x: 180, y: 120, w: 140, h: 48 },
      { x: 410, y: 210, w: 100, h: 36 },
      { x: 1580, y: 130, w: 150, h: 52 },
      { x: 1790, y: 245, w: 110, h: 38 },
    ];
    for (const def of cloudDefs) {
      const cloud = this.add.ellipse(def.x, def.y, def.w, def.h, 0xffffff, 0.45);
      cloud.setDepth(0);
      this.clouds.push(cloud);
    }

    // Vài vệt mưa chiều rất mảnh ở nền ngoài tạo không khí TP.HCM
    for (let i = 0; i < 42; i += 1) {
      this.rainDrops.push({
        x: Math.random() * STAGE_WIDTH,
        y: Math.random() * STAGE_HEIGHT,
        len: 16 + Math.random() * 14,
        speed: 380 + Math.random() * 200,
        alpha: 0.14 + Math.random() * 0.14,
      });
    }
  }

  private updateAmbientEffects(dt: number): void {
    for (let i = 0; i < this.clouds.length; i += 1) {
      const cloud = this.clouds[i];
      cloud.x += (10 + i * 2) * dt;
      if (cloud.x > STAGE_WIDTH + 100) {
        cloud.x = -100;
      }
    }

    this.rainGraphics.clear();
    for (const drop of this.rainDrops) {
      drop.x -= drop.speed * 0.18 * dt;
      drop.y += drop.speed * dt;
      if (drop.y > STAGE_HEIGHT + 20) {
        drop.y = -20;
        drop.x = Math.random() * (STAGE_WIDTH + 220);
      }
      // Tránh vẽ mưa đè lên bên trong bàn cờ cho đỡ rối mắt
      const inBoard =
        drop.x >= BOARD_RECT.x - 10 &&
        drop.x <= BOARD_RECT.x + BOARD_RECT.w + 10 &&
        drop.y >= BOARD_RECT.y - 10 &&
        drop.y <= BOARD_RECT.y + BOARD_RECT.h + 10;
      if (inBoard) continue;

      this.rainGraphics.lineStyle(1.4, 0xffffff, drop.alpha);
      this.rainGraphics.beginPath();
      this.rainGraphics.moveTo(drop.x, drop.y);
      this.rainGraphics.lineTo(drop.x - drop.len * 0.18, drop.y + drop.len);
      this.rainGraphics.strokePath();
    }
  }

  private drawBoardStatic(): void {
    const g = this.add.graphics();
    g.setDepth(2);

    // Bóng đổ bàn cờ
    g.fillStyle(0x0f172a, 0.22);
    g.fillRoundedRect(
      BOARD_RECT.x - 6,
      BOARD_RECT.y - 2,
      BOARD_RECT.w + 20,
      BOARD_RECT.h + 20,
      20,
    );

    // Khung viền đậm quanh bàn cờ
    g.fillStyle(Phaser.Display.Color.HexStringToColor(BOARD_PALETTE.boardFrame).color, 1);
    g.fillRoundedRect(
      BOARD_RECT.x - 10,
      BOARD_RECT.y - 10,
      BOARD_RECT.w + 20,
      BOARD_RECT.h + 20,
      18,
    );

    // Nền bàn cờ
    g.fillStyle(Phaser.Display.Color.HexStringToColor(BOARD_PALETTE.boardBg).color, 1);
    g.fillRoundedRect(BOARD_RECT.x, BOARD_RECT.y, BOARD_RECT.w, BOARD_RECT.h, 10);

    // Nền trung tâm bàn cờ
    g.fillStyle(Phaser.Display.Color.HexStringToColor(BOARD_PALETTE.boardInnerBg).color, 1);
    g.fillRect(BOARD_INNER_RECT.x, BOARD_INNER_RECT.y, BOARD_INNER_RECT.w, BOARD_INNER_RECT.h);

    // Vẽ từng ô trong 40 ô
    for (const tile of BOARD_TILES) {
      const rect = TILE_RECTS[tile.index];
      g.fillStyle(getTileBgColor(tile), 1);
      g.fillRect(rect.x, rect.y, rect.w, rect.h);

      // Dải màu nhóm đất (N1-N8)
      if (tile.kind === 'property' && rect.bandRect) {
        const groupColor = Phaser.Display.Color.HexStringToColor(
          PROPERTY_GROUPS[tile.group].color,
        ).color;
        g.fillStyle(groupColor, 1);
        g.fillRect(rect.bandRect.x, rect.bandRect.y, rect.bandRect.w, rect.bandRect.h);
        g.lineStyle(1.5, 0x1e293b, 0.35);
        g.strokeRect(rect.bandRect.x, rect.bandRect.y, rect.bandRect.w, rect.bandRect.h);
      }

      // Viền ô
      g.lineStyle(1.5, 0x94a3b8, 0.9);
      g.strokeRect(rect.x, rect.y, rect.w, rect.h);

      this.drawTileLabels(tile, rect);
    }

    // Viền trong ngăn trung tâm bàn cờ
    g.lineStyle(3, 0x1e293b, 0.85);
    g.strokeRect(BOARD_INNER_RECT.x, BOARD_INNER_RECT.y, BOARD_INNER_RECT.w, BOARD_INNER_RECT.h);

    // Tiêu đề trung tâm bàn cờ
    const cx = BOARD_INNER_RECT.x + BOARD_INNER_RECT.w / 2;
    const titleBanner = this.add.graphics();
    titleBanner.setDepth(3);
    titleBanner.fillStyle(0xdc2626, 1);
    titleBanner.fillRoundedRect(cx - 210, BOARD_INNER_RECT.y + 22, 420, 62, 16);
    titleBanner.lineStyle(4, 0xfef08a, 1);
    titleBanner.strokeRoundedRect(cx - 210, BOARD_INNER_RECT.y + 22, 420, 62, 16);

    this.add
      .text(cx, BOARD_INNER_RECT.y + 47, 'TRÙM PHỐ SÀI GÒN', {
        fontFamily: FONT_FAMILY,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#FEF9C3',
      })
      .setOrigin(0.5)
      .setDepth(4);

    this.add
      .text(cx, BOARD_INNER_RECT.y + 72, 'CỜ TỈ PHÚ TP. HỒ CHÍ MINH', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#FDE68A',
      })
      .setOrigin(0.5)
      .setDepth(4);

    // Hai ô bài úp Cơ hội / Khí vận cách điệu ở hai góc dưới bên trong bàn cờ
    this.drawDeckStack(cx - 196, BOARD_INNER_RECT.y + 528, 'CƠ HỘI', 0xf59e0b, 0xfffbeb);
    this.drawDeckStack(cx + 196, BOARD_INNER_RECT.y + 528, 'KHÍ VẬN', 0x7c3aed, 0xf5f3ff);
  }

  private drawDeckStack(
    cx: number,
    cy: number,
    label: string,
    borderColor: number,
    fillColor: number,
  ): void {
    const g = this.add.graphics();
    g.setDepth(3);
    g.fillStyle(0x0f172a, 0.14);
    g.fillRoundedRect(cx - 66, cy - 38, 138, 82, 12);
    g.fillStyle(fillColor, 1);
    g.fillRoundedRect(cx - 70, cy - 42, 140, 82, 12);
    g.lineStyle(3, borderColor, 1);
    g.strokeRoundedRect(cx - 70, cy - 42, 140, 82, 12);

    this.add
      .text(cx, cy - 10, label === 'CƠ HỘI' ? '❓' : '🎴', {
        fontFamily: FONT_FAMILY,
        fontSize: '26px',
      })
      .setOrigin(0.5)
      .setDepth(4);

    this.add
      .text(cx, cy + 20, label, {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: label === 'CƠ HỘI' ? '#B45309' : '#6D28D9',
      })
      .setOrigin(0.5)
      .setDepth(4);
  }

  private drawTileLabels(tile: TileConfig, rect: TileRect): void {
    const label = shortTileLabel(tile);
    const price = getTilePriceLabel(tile);
    const emoji = getTileIconEmoji(tile);

    // Chữ nhỏ + ngang rõ nét trên mọi cạnh để dễ đọc trên PC
    if (rect.isCorner) {
      if (tile.index === 0) {
        const banner = this.add.graphics();
        banner.setDepth(4);
        banner.fillStyle(0x15803d, 1);
        banner.fillRoundedRect(rect.x + 4, rect.y + 4, rect.w - 8, 23, 6);
        banner.lineStyle(1.5, 0xfef08a, 0.95);
        banner.strokeRoundedRect(rect.x + 4, rect.y + 4, rect.w - 8, 23, 6);

        this.add
          .text(rect.centerX, rect.y + 15.5, 'XUẤT PHÁT', {
            fontFamily: FONT_FAMILY,
            fontSize: '13px',
            fontStyle: 'bold',
            color: '#FEF9C3',
          })
          .setOrigin(0.5)
          .setDepth(5);

        if (price) {
          this.add
            .text(rect.centerX, rect.y + rect.h - 10, price, {
              fontFamily: FONT_FAMILY,
              fontSize: '11.5px',
              fontStyle: 'bold',
              color: '#15803D',
            })
            .setOrigin(0.5)
            .setDepth(4);
        }
        return;
      }

      if (emoji) {
        this.add
          .text(rect.centerX, rect.y + 30, emoji, {
            fontFamily: FONT_FAMILY,
            fontSize: '30px',
          })
          .setOrigin(0.5)
          .setDepth(3);
      }
      this.add
        .text(rect.centerX, rect.y + 68, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '13.5px',
          fontStyle: 'bold',
          color: '#0F172A',
          align: 'center',
          lineSpacing: 1,
          wordWrap: { width: rect.w - 10 },
        })
        .setOrigin(0.5)
        .setDepth(3);
      if (price) {
        this.add
          .text(rect.centerX, rect.y + rect.h - 15, price, {
            fontFamily: FONT_FAMILY,
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#15803D',
          })
          .setOrigin(0.5)
          .setDepth(3);
      }
      return;
    }

    if (rect.side === 'bottom' || rect.side === 'top') {
      const topPad = rect.side === 'bottom' ? 23 : 4;
      const centerTextY = topPad + (tile.kind === 'property' ? 28 : 44);
      const textWidth = rect.w - 6;

      if (emoji && tile.kind !== 'property') {
        this.add
          .text(rect.centerX, rect.y + topPad + 16, emoji, {
            fontFamily: FONT_FAMILY,
            fontSize: '21px',
          })
          .setOrigin(0.5)
          .setDepth(3);
      }

      this.add
        .text(rect.centerX, rect.y + centerTextY, label, {
          fontFamily: FONT_FAMILY,
          fontSize: label.length > 10 ? '10.5px' : '11.5px',
          fontStyle: 'bold',
          color: '#0F172A',
          align: 'center',
          lineSpacing: 0,
          wordWrap: { width: textWidth, useAdvancedWrap: true },
        })
        .setOrigin(0.5)
        .setDepth(3);

      if (price) {
        const priceY =
          rect.side === 'bottom'
            ? rect.y + rect.h - 14
            : rect.y + rect.h - 32;
        this.add
          .text(rect.centerX, priceY, price, {
            fontFamily: FONT_FAMILY,
            fontSize: '11px',
            fontStyle: 'bold',
            color: tile.kind === 'tax' ? '#BE123C' : '#334155',
          })
          .setOrigin(0.5)
          .setDepth(3);
      }
      return;
    }

    // Cạnh trái / phải: ngang 117px, cao 70px -> chữ ngang cực kỳ dễ đọc!
    const innerPadLeft = rect.side === 'right' ? 22 : 6;
    const contentW = rect.w - 28;
    const contentCenterX = rect.x + innerPadLeft + contentW / 2;

    if (emoji && tile.kind !== 'property') {
      this.add
        .text(contentCenterX, rect.y + 13, emoji, {
          fontFamily: FONT_FAMILY,
          fontSize: '15px',
        })
        .setOrigin(0.5)
        .setDepth(3);
    }

    const nameY =
      tile.kind === 'property'
        ? rect.y + (price ? 26 : rect.h / 2)
        : rect.y + (price ? 36 : 42);

    this.add
      .text(contentCenterX, nameY, label, {
        fontFamily: FONT_FAMILY,
        fontSize: label.length > 10 ? '9.8px' : '11px',
        fontStyle: 'bold',
        color: '#0F172A',
        align: 'center',
        lineSpacing: -1,
        wordWrap: { width: contentW, useAdvancedWrap: true },
      })
      .setOrigin(0.5)
      .setDepth(3);

    if (price) {
      this.add
        .text(contentCenterX, rect.y + rect.h - 10, price, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          fontStyle: 'bold',
          color: tile.kind === 'tax' ? '#BE123C' : '#334155',
        })
        .setOrigin(0.5)
        .setDepth(3);
    }
  }

  private createDiceWidgets(): void {
    const cx = BOARD_INNER_RECT.x + BOARD_INNER_RECT.w / 2;
    this.diceCenterY = BOARD_INNER_RECT.y + 522;

    // Nền khay xúc xắc ở giữa dưới của lòng bàn cờ
    const tray = this.add.graphics();
    tray.setDepth(3);
    tray.fillStyle(0xffffff, 0.92);
    tray.fillRoundedRect(cx - 104, this.diceCenterY - 52, 208, 110, 18);
    tray.lineStyle(3, 0x0ea5e9, 0.85);
    tray.strokeRoundedRect(cx - 104, this.diceCenterY - 52, 208, 110, 18);

    const die1 = this.createSingleDie(cx - 44, this.diceCenterY - 12);
    const die2 = this.createSingleDie(cx + 44, this.diceCenterY - 12);
    this.diceViews = [die1, die2];

    this.diceBadgeText = this.add
      .text(cx, this.diceCenterY + 39, 'Sẵn sàng đổ xúc xắc', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#0369A1',
      })
      .setOrigin(0.5)
      .setDepth(6);

    this.renderDiceValues(1, 1, false, true);
  }

  private createSingleDie(x: number, y: number): DiceView {
    const container = this.add.container(x, y);
    container.setDepth(6);

    const bg = this.add.graphics();
    bg.fillStyle(0x0f172a, 0.16);
    bg.fillRoundedRect(-29, -26, 62, 62, 13);
    bg.fillStyle(0xffffff, 1);
    bg.fillRoundedRect(-31, -31, 62, 62, 13);
    bg.lineStyle(3, 0x1e293b, 1);
    bg.strokeRoundedRect(-31, -31, 62, 62, 13);

    const pips = this.add.graphics();
    container.add([bg, pips]);
    return { container, bg, pips };
  }

  private renderDiceValues(d1: number, d2: number, isDouble: boolean, idle = false): void {
    if (!this.diceViews) return;
    this.drawDiePips(this.diceViews[0], d1);
    this.drawDiePips(this.diceViews[1], d2);

    if (idle) {
      this.diceBadgeText.setText('Sẵn sàng đổ xúc xắc');
      this.diceBadgeText.setColor('#475569');
    } else if (isDouble) {
      this.diceBadgeText.setText(`Tổng ${d1 + d2} • ĐÔI! 🎉`);
      this.diceBadgeText.setColor('#DC2626');
    } else {
      this.diceBadgeText.setText(`Tổng ${d1 + d2}`);
      this.diceBadgeText.setColor('#0369A1');
    }
  }

  private drawDiePips(die: DiceView, value: number): void {
    const clamped = Math.min(6, Math.max(1, value));
    const coords = DICE_PIP_LAYOUT[clamped];
    die.pips.clear();
    const pipColor = clamped === 1 || clamped === 4 ? 0xdc2626 : 0x0f172a;
    die.pips.fillStyle(pipColor, 1);
    for (const [px, py] of coords) {
      die.pips.fillCircle(px * 14, py * 14, clamped === 1 ? 7.5 : 5.5);
    }
  }

  private playDiceRollAnimation(finalDice: [number, number]): Promise<void> {
    if (!this.diceViews) return Promise.resolve();
    const [d1View, d2View] = this.diceViews;
    const baseY = this.diceCenterY - 12;
    this.diceBadgeText.setText('Đang đổ...');
    this.diceBadgeText.setColor('#D97706');

    return new Promise((resolve) => {
      let tick = 0;
      const maxTicks = 8;
      const timer = this.time.addEvent({
        delay: 48,
        repeat: maxTicks,
        callback: () => {
          tick += 1;
          if (tick <= maxTicks) {
            const fake1 = 1 + Math.floor(Math.random() * 6);
            const fake2 = 1 + Math.floor(Math.random() * 6);
            this.drawDiePips(d1View, fake1);
            this.drawDiePips(d2View, fake2);
            d1View.container.setAngle((Math.random() - 0.5) * 44);
            d2View.container.setAngle((Math.random() - 0.5) * 44);
            d1View.container.y = baseY - Math.sin((tick / maxTicks) * Math.PI) * 26;
            d2View.container.y = baseY - Math.sin((tick / maxTicks) * Math.PI) * 22;
          } else {
            timer.remove();
            d1View.container.setAngle(0);
            d2View.container.setAngle(0);
            d1View.container.y = baseY;
            d2View.container.y = baseY;
            this.renderDiceValues(
              finalDice[0],
              finalDice[1],
              finalDice[0] === finalDice[1],
            );
            this.tweens.add({
              targets: [d1View.container, d2View.container],
              scale: { from: 1.22, to: 1 },
              duration: 180,
              ease: 'Back.Out',
              onComplete: () => resolve(),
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

    // Xóa các nhãn thế chấp cũ nếu có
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

      // Viền màu chủ sở hữu sát cạnh ô
      this.tileOverlayGraphics.lineStyle(4, ownerColor, 0.95);
      this.tileOverlayGraphics.strokeRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);

      // Chấm huy hiệu chủ sở hữu ở góc ô
      const badgeX = rect.side === 'left' ? rect.x + 12 : rect.x + rect.w - 11;
      const badgeY = rect.side === 'top' ? rect.y + 12 : rect.y + rect.h - 12;
      this.tileOverlayGraphics.fillStyle(ownerColor, 1);
      this.tileOverlayGraphics.fillCircle(badgeX, badgeY, 6.5);
      this.tileOverlayGraphics.lineStyle(1.5, 0xffffff, 1);
      this.tileOverlayGraphics.strokeCircle(badgeX, badgeY, 6.5);

      // Nếu đang thế chấp -> phủ mờ + chữ TC
      if (prop.mortgaged) {
        this.tileOverlayGraphics.fillStyle(0x0f172a, 0.45);
        this.tileOverlayGraphics.fillRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
        const tag = this.add
          .text(rect.centerX, rect.centerY, 'THẾ CHẤP', {
            fontFamily: FONT_FAMILY,
            fontSize: '9.5px',
            fontStyle: 'bold',
            color: '#FEF08A',
            backgroundColor: '#991B1B',
            padding: { x: 4, y: 2 },
          })
          .setOrigin(0.5)
          .setDepth(5);
        tag.setData('dynamicOverlay', true);
      }

      // Vẽ nhà (1-4 căn xanh lá) hoặc cao ốc (đỏ cam) trên dải màu
      if (tile.kind === 'property' && rect.bandRect && (prop.hasHotel || prop.houses > 0)) {
        const br = rect.bandRect;
        if (prop.hasHotel) {
          this.tileOverlayGraphics.fillStyle(0xdc2626, 1);
          this.tileOverlayGraphics.fillRoundedRect(
            br.x + br.w / 2 - 9,
            br.y + br.h / 2 - 7,
            18,
            14,
            3,
          );
          this.tileOverlayGraphics.lineStyle(1.5, 0xfef08a, 1);
          this.tileOverlayGraphics.strokeRoundedRect(
            br.x + br.w / 2 - 9,
            br.y + br.h / 2 - 7,
            18,
            14,
            3,
          );
        } else {
          const isHorizontal = rect.side === 'top' || rect.side === 'bottom';
          const count = prop.houses;
          const step = 12;
          const start = -((count - 1) * step) / 2;
          for (let h = 0; h < count; h += 1) {
            const hx = br.x + br.w / 2 + (isHorizontal ? start + h * step : 0);
            const hy = br.y + br.h / 2 + (isHorizontal ? 0 : start + h * step);
            this.tileOverlayGraphics.fillStyle(0x16a34a, 1);
            this.tileOverlayGraphics.fillRoundedRect(hx - 4.5, hy - 4.5, 9, 9, 2);
            this.tileOverlayGraphics.lineStyle(1.2, 0xffffff, 1);
            this.tileOverlayGraphics.strokeRoundedRect(hx - 4.5, hy - 4.5, 9, 9, 2);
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
      this.highlightGraphics.lineStyle(3, 0x0ea5e9, 0.9);
      this.highlightGraphics.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
    }

    if (this.selectedTileIndex !== null) {
      const r = TILE_RECTS[this.selectedTileIndex];
      this.highlightGraphics.lineStyle(4, 0xf59e0b, 1);
      this.highlightGraphics.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    }

    if (this.lastState?.pendingBuyTileIndex !== null && this.lastState?.pendingBuyTileIndex !== undefined) {
      const r = TILE_RECTS[this.lastState.pendingBuyTileIndex];
      this.highlightGraphics.lineStyle(4, 0x10b981, 0.95);
      this.highlightGraphics.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    }
  }

  private loadSvgTextures(): Promise<void> {
    const tasks: Promise<void>[] = [];

    tasks.push(this.loadImageTexture(SKYLINE_TEXTURE_KEY, svgToDataUri(buildSaigonSkylineSvg())));

    for (const character of DEFAULT_CHARACTERS) {
      const key = `${TOKEN_TEXTURE_PREFIX}${character.id}`;
      tasks.push(this.loadImageTexture(key, svgToDataUri(buildCharacterSvg(character, 68))));
    }

    return Promise.all(tasks).then(() => undefined);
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
    if (!this.textures.exists(SKYLINE_TEXTURE_KEY)) return;
    const cx = BOARD_INNER_RECT.x + BOARD_INNER_RECT.w / 2;
    const art = this.add.image(cx, BOARD_INNER_RECT.y + 278, SKYLINE_TEXTURE_KEY);
    art.setDisplaySize(574, 306);
    art.setDepth(3);

    // Viền bo nhẹ quanh tranh
    const frame = this.add.graphics();
    frame.setDepth(4);
    frame.lineStyle(3, 0x0f172a, 0.25);
    frame.strokeRoundedRect(cx - 287, BOARD_INNER_RECT.y + 125, 574, 306, 18);
  }

  private rebuildTokens(): void {
    this.tokenContainers.forEach((c) => c.destroy());
    this.tokenContainers.clear();
    this.tokenGlows.clear();

    for (const visual of this.playerVisuals) {
      const key = `${TOKEN_TEXTURE_PREFIX}${visual.character.id}`;
      const container = this.add.container(0, 0);
      container.setDepth(10 + visual.playerId);

      const shadow = this.add.ellipse(0, 15, 22, 8, 0x0f172a, 0.35);
      const glow = this.add.circle(
        0,
        0,
        19,
        Phaser.Display.Color.HexStringToColor(visual.character.color).color,
        0.5,
      );
      glow.setStrokeStyle(3, 0xfef08a, 1);

      const sprite = this.textures.exists(key)
        ? this.add.image(0, 0, key).setDisplaySize(33, 33)
        : this.add.circle(
            0,
            0,
            14,
            Phaser.Display.Color.HexStringToColor(visual.character.color).color,
          );

      container.add([shadow, glow, sprite]);
      this.tokenContainers.set(visual.playerId, container);
      this.tokenGlows.set(visual.playerId, glow);
    }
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
      const rect = TILE_RECTS[tileIndex];
      const tokenScale = tileIndex === 0 && playerIds.length >= 2 ? 0.85 : 1;
      playerIds.forEach((pid, slotIdx) => {
        const container = this.tokenContainers.get(pid);
        if (!container) return;
        container.setVisible(true);
        container.setScale(tokenScale);
        const offset = getTokenSlotOffset(slotIdx, playerIds.length, tileIndex);
        container.x = rect.centerX + offset.dx;
        container.y = rect.centerY + offset.dy;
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

    this.animatingTokens = true;
    container.setScale(1);
    container.setDepth(25);

    if (sentToJail) {
      const startX = container.x;
      const startY = container.y;
      const dest = TILE_RECTS[toPos];
      return new Promise((resolve) => {
        this.tweens.addCounter({
          from: 0,
          to: 1,
          duration: 420,
          ease: 'Cubic.Out',
          onUpdate: (tween) => {
            const t = tween.getValue() ?? 0;
            const arc = Math.sin(t * Math.PI) * 65;
            container.x = startX + (dest.centerX - startX) * t;
            container.y = startY + (dest.centerY - startY) * t - arc;
          },
          onComplete: () => {
            container.setDepth(10 + playerId);
            this.animatingTokens = false;
            resolve();
          },
        });
      });
    }

    const path = getMovePath(fromPos, toPos);
    if (path.length === 0) {
      this.animatingTokens = false;
      return Promise.resolve();
    }

    const stepMs = path.length > 12 ? 75 : 125;

    return new Promise((resolve) => {
      const runStep = (idx: number): void => {
        if (idx >= path.length) {
          container.setDepth(10 + playerId);
          this.animatingTokens = false;
          resolve();
          return;
        }
        const tileRect = TILE_RECTS[path[idx]];
        const startX = container.x;
        const startY = container.y;
        const targetX = tileRect.centerX;
        const targetY = tileRect.centerY;

        this.tweens.addCounter({
          from: 0,
          to: 1,
          duration: stepMs,
          ease: 'Quad.InOut',
          onUpdate: (tween) => {
            const t = tween.getValue() ?? 0;
            const hop = Math.sin(t * Math.PI) * 18;
            container.x = startX + (targetX - startX) * t;
            container.y = startY + (targetY - startY) * t - hop;
          },
          onComplete: () => {
            runStep(idx + 1);
          },
        });
      };

      runStep(0);
    });
  }
}
