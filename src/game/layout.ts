import { BOARD_TILES } from '../data';

export type TileSide = 'bottom' | 'left' | 'top' | 'right';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TileRect extends Rect {
  index: number;
  side: TileSide;
  isCorner: boolean;
  centerX: number;
  centerY: number;
  bandRect: Rect | null;
}

export interface JailZoneRects {
  /** Vùng "ĐANG KẸT" nằm góc trên bên phải của ô Trạm kẹt xe (#10). */
  jailedRect: Rect;
  /** Hai dải tạo thành lối "ĐI NGANG" hình chữ L bao quanh bên trái và đáy ô #10. */
  visitingLeftStrip: Rect;
  visitingBottomStrip: Rect;
}

export interface TileZones {
  /** Vùng chứa tên ô (và biểu tượng nhỏ nếu có). */
  labelRect: Rect;
  /** Vùng chứa giá tiền (nếu ô có hiển thị giá). */
  priceRect: Rect | null;
  /** Vùng dành riêng cho 1–4 quân cờ, không chồng lên tên ô hay giá. */
  tokenZoneRect: Rect;
  /** Vùng nhãn riêng cho ô #10 (ô "KẸT XE" và "ĐI NGANG"). */
  jailLabelRect?: Rect;
  visitLabelRect?: Rect;
  /** Nếu true: xếp 4 quân theo hàng ngang 1×4 thay vì lưới 2×2. */
  preferHorizontalRow: boolean;
}

export interface TokenPlacement {
  x: number;
  y: number;
  /** Đường kính hiển thị (đã gồm viền trắng) dùng chung cho vẽ và test va chạm. */
  diameter: number;
}

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

/**
 * Kích thước bàn cờ vuông 1034×1034 trên khung chuẩn 1920×1080:
 * 2 ô góc (130px) + 9 ô cạnh (86px) = 260 + 774 = 1034px.
 */
export const BOARD_SIZE = 1034;
export const BOARD_CORNER_SIZE = 130;
export const BOARD_EDGE_THICKNESS = 86;
export const BOARD_BAND_SIZE = 20;
export const BOARD_FRAME_THICKNESS = 12;

export const BOARD_RECT: Rect = {
  x: (STAGE_WIDTH - BOARD_SIZE) / 2, // 443
  y: 23,
  w: BOARD_SIZE,
  h: BOARD_SIZE,
};

export const BOARD_INNER_RECT: Rect = {
  x: BOARD_RECT.x + BOARD_CORNER_SIZE, // 573
  y: BOARD_RECT.y + BOARD_CORNER_SIZE, // 153
  w: BOARD_SIZE - BOARD_CORNER_SIZE * 2, // 774
  h: BOARD_SIZE - BOARD_CORNER_SIZE * 2, // 774
};

/**
 * Hai cột bên (cạnh trái/phải của bàn cờ), chừa khoảng thoáng cho viền khung 12px quanh bàn cờ.
 */
export const LEFT_PANEL_RECT: Rect = {
  x: 14,
  y: 23,
  w: 411,
  h: BOARD_SIZE,
};

export const RIGHT_PANEL_RECT: Rect = {
  x: 1495,
  y: 23,
  w: 411,
  h: BOARD_SIZE,
};

/**
 * Cụm xúc xắc bấm được ở giữa bàn cờ.
 */
export const DICE_TRAY_RECT: Rect = {
  x: BOARD_INNER_RECT.x + (BOARD_INNER_RECT.w - 300) / 2,
  y: BOARD_INNER_RECT.y + 374,
  w: 300,
  h: 148,
};

/**
 * Vùng dành riêng cho thẻ Cơ hội / Khí vận vừa rút ở phần dưới lòng bàn cờ,
 * nằm giữa hai chồng bài úp Cơ hội (trái) và Khí vận (phải).
 */
export const CARD_SLOT_RECT: Rect = {
  x: BOARD_INNER_RECT.x + (BOARD_INNER_RECT.w - 372) / 2,
  y: BOARD_INNER_RECT.y + 544,
  w: 372,
  h: 176,
};

/**
 * Đường kính cơ sở của một quân cờ (gồm cả viền trắng).
 */
export const BASE_TOKEN_DIAMETER = 34;

/**
 * Tính tọa độ pixel (trong không gian chuẩn 1920×1080) cho toàn bộ 40 ô bàn cờ
 * theo chiều kim đồng hồ bắt đầu từ ô 0 (Xuất phát) ở góc dưới bên phải.
 */
export function computeTileRects(): TileRect[] {
  const bx = BOARD_RECT.x;
  const by = BOARD_RECT.y;
  const c = BOARD_CORNER_SIZE;
  const e = BOARD_EDGE_THICKNESS;
  const rects: TileRect[] = [];

  for (let i = 0; i < 40; i += 1) {
    let x = 0;
    let y = 0;
    let w = 0;
    let h = 0;
    let side: TileSide = 'bottom';
    let isCorner = false;
    let bandRect: Rect | null = null;

    if (i === 0) {
      x = bx + c + 9 * e;
      y = by + c + 9 * e;
      w = c;
      h = c;
      side = 'bottom';
      isCorner = true;
    } else if (i >= 1 && i <= 9) {
      const offset = 9 - i;
      x = bx + c + offset * e;
      y = by + c + 9 * e;
      w = e;
      h = c;
      side = 'bottom';
      bandRect = { x, y, w, h: BOARD_BAND_SIZE };
    } else if (i === 10) {
      x = bx;
      y = by + c + 9 * e;
      w = c;
      h = c;
      side = 'left';
      isCorner = true;
    } else if (i >= 11 && i <= 19) {
      const offset = 19 - i;
      x = bx;
      y = by + c + offset * e;
      w = c;
      h = e;
      side = 'left';
      bandRect = { x: x + w - BOARD_BAND_SIZE, y, w: BOARD_BAND_SIZE, h };
    } else if (i === 20) {
      x = bx;
      y = by;
      w = c;
      h = c;
      side = 'top';
      isCorner = true;
    } else if (i >= 21 && i <= 29) {
      const offset = i - 21;
      x = bx + c + offset * e;
      y = by;
      w = e;
      h = c;
      side = 'top';
      bandRect = { x, y: y + h - BOARD_BAND_SIZE, w, h: BOARD_BAND_SIZE };
    } else if (i === 30) {
      x = bx + c + 9 * e;
      y = by;
      w = c;
      h = c;
      side = 'right';
      isCorner = true;
    } else {
      const offset = i - 31;
      x = bx + c + 9 * e;
      y = by + c + offset * e;
      w = c;
      h = e;
      side = 'right';
      bandRect = { x, y, w: BOARD_BAND_SIZE, h };
    }

    rects.push({
      index: i,
      side,
      isCorner,
      x,
      y,
      w,
      h,
      centerX: x + w / 2,
      centerY: y + h / 2,
      bandRect,
    });
  }

  return rects;
}

export const TILE_RECTS: readonly TileRect[] = computeTileRects();

/**
 * Tách ô Trạm kẹt xe (#10) thành vùng "đang kẹt" (trong) và lối "đi ngang" (ngoài).
 */
export function getJailZoneRects(): JailZoneRects {
  const r = TILE_RECTS[10];
  const cellSize = 84;
  const corridor = r.w - cellSize; // 46px
  return {
    jailedRect: {
      x: r.x + corridor,
      y: r.y,
      w: cellSize,
      h: cellSize,
    },
    visitingLeftStrip: {
      x: r.x,
      y: r.y,
      w: corridor,
      h: r.h,
    },
    visitingBottomStrip: {
      x: r.x,
      y: r.y + cellSize,
      w: r.w,
      h: corridor,
    },
  };
}

/**
 * Chia rõ 3 vùng KHÔNG chồng lấn bên trong mỗi ô (nhãn/biểu tượng, vùng quân cờ, giá tiền)
 * để đảm bảo dù có 4 quân cùng đứng một ô cũng không bao giờ che chữ hay giá.
 */
export function getTileZones(tileIndex: number): TileZones {
  const r = TILE_RECTS[tileIndex];
  const tile = BOARD_TILES[tileIndex];
  const hasPrice =
    tile.kind === 'property' ||
    tile.kind === 'station' ||
    tile.kind === 'utility' ||
    tile.kind === 'tax' ||
    tile.kind === 'go';

  if (tileIndex === 0) {
    // Góc dưới phải: Xuất phát
    return {
      labelRect: { x: r.x + 5, y: r.y + 4, w: r.w - 10, h: 25 },
      priceRect: { x: r.x + 12, y: r.y + r.h - 21, w: r.w - 24, h: 18 },
      tokenZoneRect: { x: r.x + 10, y: r.y + 33, w: r.w - 20, h: 72 },
      preferHorizontalRow: false,
    };
  }

  if (tileIndex === 10) {
    const { jailedRect, visitingBottomStrip } = getJailZoneRects();
    return {
      labelRect: { x: jailedRect.x + 4, y: jailedRect.y + 4, w: jailedRect.w - 8, h: 20 },
      priceRect: null,
      tokenZoneRect: { x: jailedRect.x + 4, y: jailedRect.y + 26, w: jailedRect.w - 8, h: 54 },
      jailLabelRect: { x: jailedRect.x + 4, y: jailedRect.y + 4, w: jailedRect.w - 8, h: 20 },
      visitLabelRect: {
        x: visitingBottomStrip.x + 42,
        y: visitingBottomStrip.y + 14,
        w: visitingBottomStrip.w - 46,
        h: 22,
      },
      preferHorizontalRow: false,
    };
  }

  if (r.isCorner) {
    // Ô #20 (Công viên Tao Đàn) và #30 (Vào Trạm kẹt xe): biểu tượng + tên trên, 4 quân ở dưới
    return {
      labelRect: { x: r.x + 4, y: r.y + 4, w: r.w - 8, h: 64 },
      priceRect: null,
      tokenZoneRect: { x: r.x + 6, y: r.y + 72, w: r.w - 12, h: 54 },
      preferHorizontalRow: true,
    };
  }

  if (r.side === 'bottom') {
    const topStart = tile.kind === 'property' ? BOARD_BAND_SIZE + 2 : 3;
    const labelBottom = tile.kind === 'property' ? r.y + 62 : r.y + 61;
    return {
      labelRect: { x: r.x + 2, y: r.y + topStart, w: r.w - 4, h: labelBottom - (r.y + topStart) },
      priceRect: hasPrice ? { x: r.x + 4, y: r.y + r.h - 21, w: r.w - 8, h: 18 } : null,
      tokenZoneRect: { x: r.x + 3, y: r.y + 64, w: r.w - 6, h: 43 },
      preferHorizontalRow: false,
    };
  }

  if (r.side === 'top') {
    const isProperty = tile.kind === 'property';
    if (isProperty) {
      return {
        labelRect: { x: r.x + 2, y: r.y + 3, w: r.w - 4, h: 38 },
        priceRect: { x: r.x + 4, y: r.y + 88, w: r.w - 8, h: 18 },
        tokenZoneRect: { x: r.x + 3, y: r.y + 43, w: r.w - 6, h: 43 },
        preferHorizontalRow: false,
      };
    }
    return {
      labelRect: { x: r.x + 2, y: r.y + 3, w: r.w - 4, h: 58 },
      priceRect: hasPrice ? { x: r.x + 4, y: r.y + r.h - 21, w: r.w - 8, h: 18 } : null,
      tokenZoneRect: { x: r.x + 3, y: r.y + 64, w: r.w - 6, h: 43 },
      preferHorizontalRow: false,
    };
  }

  // Cạnh trái & cạnh phải: rộng 106px usable, cao 86px
  // Dải trên: tên (+ biểu tượng nếu không phải property)
  // Dải giữa: 1–4 quân cờ xếp hàng ngang 1×4 (cao 22px, không đè tên hay giá)
  // Dải dưới: giá tiền
  const contentX = r.side === 'right' ? r.x + BOARD_BAND_SIZE + 2 : r.x + 2;
  const contentW = r.w - BOARD_BAND_SIZE - 4; // 106px
  return {
    labelRect: { x: contentX, y: r.y + 3, w: contentW, h: 34 },
    priceRect: hasPrice ? { x: contentX + 2, y: r.y + r.h - 20, w: contentW - 4, h: 17 } : null,
    tokenZoneRect: { x: contentX + 2, y: r.y + 40, w: contentW - 4, h: 24 },
    preferHorizontalRow: true,
  };
}

/**
 * Vị trí tâm & đường kính của từng quân cờ trong vùng an toàn của ô Trạm kẹt xe (#10).
 */
export function getJailTokenPlacement(
  slotIndex: number,
  totalInZone: number,
  inJail: boolean,
): TokenPlacement {
  const { jailedRect, visitingLeftStrip, visitingBottomStrip } = getJailZoneRects();
  if (inJail) {
    const zone = {
      x: jailedRect.x + 4,
      y: jailedRect.y + 26,
      w: jailedRect.w - 8,
      h: jailedRect.h - 30,
    };
    const cx = zone.x + zone.w / 2;
    const cy = zone.y + zone.h / 2;
    if (totalInZone <= 1) return { x: cx, y: cy, diameter: 30 };
    if (totalInZone === 2) {
      return { x: cx + (slotIndex === 0 ? -17 : 17), y: cy, diameter: 28 };
    }
    const d = 22;
    const dx = 14;
    const dy = 13;
    const offsets = [
      { ox: -dx, oy: -dy },
      { ox: dx, oy: -dy },
      { ox: -dx, oy: dy },
      { ox: dx, oy: dy },
    ];
    const off = offsets[slotIndex % offsets.length];
    return { x: cx + off.ox, y: cy + off.oy, diameter: d };
  }

  // Người đi ngang: xếp gọn dọc mép ngoài bên trái + góc dưới trái (không đè lên đèn giao thông hay "ĐI NGANG")
  const visitSlots: TokenPlacement[] = [
    { x: visitingLeftStrip.x + 23, y: visitingLeftStrip.y + 42, diameter: 20 },
    { x: visitingLeftStrip.x + 23, y: visitingLeftStrip.y + 66, diameter: 20 },
    { x: visitingLeftStrip.x + 23, y: visitingLeftStrip.y + 90, diameter: 20 },
    { x: visitingBottomStrip.x + 23, y: visitingBottomStrip.y + 30, diameter: 20 },
  ];
  return visitSlots[slotIndex % visitSlots.length];
}

/**
 * Tương thích ngược cho code/test cũ gọi getJailTokenPosition.
 */
export function getJailTokenPosition(
  slotIndex: number,
  totalInZone: number,
  inJail: boolean,
): { x: number; y: number } {
  const p = getJailTokenPlacement(slotIndex, totalInZone, inJail);
  return { x: p.x, y: p.y };
}

/**
 * Tính vị trí tâm & đường kính cho từng quân cờ trên MỌI ô (0..39),
 * đảm bảo không bao giờ chồng lên tên ô, giá tiền hay quân cờ khác (kể cả khi đủ 4 quân).
 */
export function getTokenPlacement(
  tileIndex: number,
  slotIndex: number,
  totalOnTile: number,
  inJail = false,
): TokenPlacement {
  if (tileIndex === 10) {
    return getJailTokenPlacement(slotIndex, totalOnTile, inJail);
  }

  const zones = getTileZones(tileIndex);
  const z = zones.tokenZoneRect;
  const cx = z.x + z.w / 2;
  const cy = z.y + z.h / 2;
  const count = Math.max(1, Math.min(4, totalOnTile));

  if (zones.preferHorizontalRow) {
    // Hàng ngang 1×N gọn gàng (dùng cho cạnh trái/phải và góc #20/#30)
    const gap = count >= 4 ? 4 : 6;
    const maxDByWidth = (z.w - gap * (count - 1)) / count;
    const maxDByHeight = z.h;
    const diameter = Math.floor(Math.min(BASE_TOKEN_DIAMETER, 26, maxDByWidth, maxDByHeight));
    const step = diameter + gap;
    const startX = cx - ((count - 1) * step) / 2;
    return {
      x: startX + (slotIndex % count) * step,
      y: cy,
      diameter,
    };
  }

  if (count === 1) {
    const diameter = Math.floor(Math.min(BASE_TOKEN_DIAMETER, z.w - 4, z.h - 2));
    return { x: cx, y: cy, diameter };
  }

  if (count === 2) {
    const gap = 4;
    const diameter = Math.floor(Math.min(30, (z.w - gap) / 2, z.h - 2));
    const offset = (diameter + gap) / 2;
    return { x: cx + (slotIndex === 0 ? -offset : offset), y: cy, diameter };
  }

  // 3–4 quân: lưới 2×2 gọn gàng trong vùng an toàn
  const gapX = 4;
  const gapY = 2;
  const maxD = Math.min((z.w - gapX) / 2, (z.h - gapY) / 2, 28);
  const diameter = Math.floor(maxD);
  const offX = (diameter + gapX) / 2;
  const offY = (diameter + gapY) / 2;
  const grid = [
    { ox: -offX, oy: -offY },
    { ox: offX, oy: -offY },
    { ox: -offX, oy: offY },
    { ox: offX, oy: offY },
  ];
  const cell = grid[slotIndex % grid.length];
  return { x: cx + cell.ox, y: cy + cell.oy, diameter };
}

/**
 * Vị trí nhãn thế chấp nhỏ (`TC`) đặt gọn trên dải màu của ô đất (hoặc dải mép trên/trái của bến xe/tiện ích)
 * để KHÔNG BAO GIỜ đè lên tên ô, giá tiền hay 1–4 quân cờ.
 */
export function getMortgagedBadgeRect(tileIndex: number): Rect {
  const r = TILE_RECTS[tileIndex];
  const tile = BOARD_TILES[tileIndex];
  if (tile?.kind === 'property' && r.bandRect) {
    // Ô đất thường: đặt gọn trên dải màu nhóm đất (cùng vùng không chứa chữ/giá/quân cờ)
    const br = r.bandRect;
    return {
      x: br.x + (br.w - Math.min(br.w - 2, 24)) / 2,
      y: br.y + (br.h - Math.min(br.h - 2, 16)) / 2,
      w: Math.min(br.w - 2, 24),
      h: Math.min(br.h - 2, 16),
    };
  }
  // Bến/ga/sân bay & tiện ích (không có bandRect): đặt kẹp nhỏ cạnh bên kẹp chủ sở hữu trên mép ngoài
  if (r.side === 'bottom') {
    return { x: r.centerX + 14, y: r.y + r.h - 2, w: 22, h: 13 };
  }
  if (r.side === 'top') {
    return { x: r.centerX + 14, y: r.y - 11, w: 22, h: 13 };
  }
  if (r.side === 'left') {
    return { x: r.x - 11, y: r.centerY + 14, w: 13, h: 22 };
  }
  return { x: r.x + r.w - 2, y: r.centerY + 14, w: 13, h: 22 };
}

/**
 * Vị trí kẹp đánh dấu chủ sở hữu nhỏ đặt hẳn ở MÉP NGOÀI (trên viền khung bàn cờ)
 * để hoàn toàn tách biệt với quân cờ, tên ô và giá tiền.
 */
export function getOwnerMarkerRect(tileIndex: number): Rect {
  const r = TILE_RECTS[tileIndex];
  if (r.side === 'bottom') {
    return { x: r.centerX - 11, y: r.y + r.h - 2, w: 22, h: 13 };
  }
  if (r.side === 'top') {
    return { x: r.centerX - 11, y: r.y - 11, w: 22, h: 13 };
  }
  if (r.side === 'left') {
    return { x: r.x - 11, y: r.centerY - 11, w: 13, h: 22 };
  }
  return { x: r.x + r.w - 2, y: r.centerY - 11, w: 13, h: 22 };
}

/**
 * Độ lệch nhỏ để 4 quân cờ không đè lên nhau khi đứng chung một ô (giữ để tương thích test cũ).
 */
export function getTokenSlotOffset(
  playerSlot: number,
  totalOnTile: number,
  tileIndex?: number,
): { dx: number; dy: number } {
  if (tileIndex !== undefined) {
    const r = TILE_RECTS[tileIndex];
    const p = getTokenPlacement(tileIndex, playerSlot, totalOnTile, false);
    return { dx: p.x - r.centerX, dy: p.y - r.centerY };
  }

  if (totalOnTile <= 1) return { dx: 0, dy: 0 };
  if (totalOnTile === 2) return playerSlot === 0 ? { dx: -16, dy: 0 } : { dx: 16, dy: 0 };
  const offsets = [
    { dx: -17, dy: -14 },
    { dx: 17, dy: -14 },
    { dx: -17, dy: 14 },
    { dx: 17, dy: 14 },
  ];
  return offsets[playerSlot % offsets.length];
}

/**
 * Trả về danh sách các ô trung gian khi quân cờ di chuyển từ `fromIndex` đến `toIndex`
 * theo đúng chiều trên bàn cờ (tối đa 40 bước).
 */
export function getMovePath(fromIndex: number, toIndex: number): number[] {
  const from = ((fromIndex % 40) + 40) % 40;
  const to = ((toIndex % 40) + 40) % 40;
  if (from === to) return [];

  const forwardSteps = (to - from + 40) % 40;
  const backwardSteps = (from - to + 40) % 40;

  const steps: number[] = [];
  if (backwardSteps <= 4 && backwardSteps < forwardSteps) {
    for (let s = 1; s <= backwardSteps; s += 1) {
      steps.push((from - s + 40) % 40);
    }
    return steps;
  }

  for (let s = 1; s <= forwardSteps; s += 1) {
    steps.push((from + s) % 40);
  }
  return steps;
}

/**
 * Tính khung chữ nhật co giãn vừa khít viewport và luôn giữ tỉ lệ 16:9.
 */
export function computeStageFit(viewportWidth: number, viewportHeight: number): {
  width: number;
  height: number;
  left: number;
  top: number;
  scale: number;
} {
  const safeW = Math.max(1, viewportWidth);
  const safeH = Math.max(1, viewportHeight);
  const scale = Math.min(safeW / STAGE_WIDTH, safeH / STAGE_HEIGHT);
  const width = STAGE_WIDTH * scale;
  const height = STAGE_HEIGHT * scale;
  return {
    width,
    height,
    left: (safeW - width) / 2,
    top: (safeH - height) / 2,
    scale,
  };
}
