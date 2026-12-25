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

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

/**
 * Kích thước bàn cờ vuông 864×864:
 * 2 ô góc (117px) + 9 ô cạnh (70px) = 234 + 630 = 864px.
 */
export const BOARD_SIZE = 864;
export const BOARD_CORNER_SIZE = 117;
export const BOARD_EDGE_THICKNESS = 70;
export const BOARD_BAND_SIZE = 19;

export const BOARD_RECT: Rect = {
  x: (STAGE_WIDTH - BOARD_SIZE) / 2, // 528
  y: 16,
  w: BOARD_SIZE,
  h: BOARD_SIZE,
};

export const BOARD_INNER_RECT: Rect = {
  x: BOARD_RECT.x + BOARD_CORNER_SIZE,
  y: BOARD_RECT.y + BOARD_CORNER_SIZE,
  w: BOARD_SIZE - BOARD_CORNER_SIZE * 2,
  h: BOARD_SIZE - BOARD_CORNER_SIZE * 2,
};

export const LEFT_PANEL_RECT: Rect = {
  x: 18,
  y: 16,
  w: 492,
  h: 864,
};

export const RIGHT_PANEL_RECT: Rect = {
  x: BOARD_RECT.x + BOARD_SIZE + 18, // 1410
  y: 16,
  w: 492,
  h: 864,
};

export const BOTTOM_BAR_RECT: Rect = {
  x: 18,
  y: BOARD_RECT.y + BOARD_SIZE + 12, // 892
  w: STAGE_WIDTH - 36, // 1884
  h: 172,
};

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
      // Góc dưới phải: Xuất phát
      x = bx + c + 9 * e;
      y = by + c + 9 * e;
      w = c;
      h = c;
      side = 'bottom';
      isCorner = true;
    } else if (i >= 1 && i <= 9) {
      // Cạnh dưới đi sang trái
      const offset = 9 - i;
      x = bx + c + offset * e;
      y = by + c + 9 * e;
      w = e;
      h = c;
      side = 'bottom';
      bandRect = { x, y, w, h: BOARD_BAND_SIZE };
    } else if (i === 10) {
      // Góc dưới trái: Thăm Trạm kẹt xe
      x = bx;
      y = by + c + 9 * e;
      w = c;
      h = c;
      side = 'left';
      isCorner = true;
    } else if (i >= 11 && i <= 19) {
      // Cạnh trái đi lên trên
      const offset = 19 - i;
      x = bx;
      y = by + c + offset * e;
      w = c;
      h = e;
      side = 'left';
      bandRect = { x: x + w - BOARD_BAND_SIZE, y, w: BOARD_BAND_SIZE, h };
    } else if (i === 20) {
      // Góc trên trái: Công viên Tao Đàn
      x = bx;
      y = by;
      w = c;
      h = c;
      side = 'top';
      isCorner = true;
    } else if (i >= 21 && i <= 29) {
      // Cạnh trên đi sang phải
      const offset = i - 21;
      x = bx + c + offset * e;
      y = by;
      w = e;
      h = c;
      side = 'top';
      bandRect = { x, y: y + h - BOARD_BAND_SIZE, w, h: BOARD_BAND_SIZE };
    } else if (i === 30) {
      // Góc trên phải: Đi vào Trạm kẹt xe
      x = bx + c + 9 * e;
      y = by;
      w = c;
      h = c;
      side = 'right';
      isCorner = true;
    } else {
      // 31..39: Cạnh phải đi xuống dưới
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
 * Độ lệch nhỏ để 4 quân cờ không đè lên nhau khi đứng chung một ô.
 * Riêng ô Xuất phát (tileIndex = 0) chừa hẳn vùng trên cho băng-rôn "XUẤT PHÁT"
 * và vùng đáy cho dòng "+200 tr".
 */
export function getTokenSlotOffset(
  playerSlot: number,
  totalOnTile: number,
  tileIndex?: number,
): { dx: number; dy: number } {
  if (tileIndex === 0) {
    if (totalOnTile <= 1) {
      return { dx: 0, dy: 4 };
    }
    if (totalOnTile === 2) {
      return playerSlot === 0 ? { dx: -20, dy: 4 } : { dx: 20, dy: 4 };
    }
    const goOffsets = [
      { dx: -20, dy: -10 },
      { dx: 20, dy: -10 },
      { dx: -20, dy: 21 },
      { dx: 20, dy: 21 },
    ];
    return goOffsets[playerSlot % goOffsets.length];
  }

  if (totalOnTile <= 1) {
    return { dx: 0, dy: 0 };
  }
  if (totalOnTile === 2) {
    return playerSlot === 0 ? { dx: -15, dy: 0 } : { dx: 15, dy: 0 };
  }
  const offsets = [
    { dx: -16, dy: -13 },
    { dx: 16, dy: -13 },
    { dx: -16, dy: 13 },
    { dx: 16, dy: 13 },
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

  // Nếu là thẻ đi lùi ngắn (ví dụ lùi 3 bước), đi lùi từng ô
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
