import { describe, expect, it } from 'vitest';
import {
  BOARD_RECT,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  TILE_RECTS,
  computeStageFit,
  getMovePath,
  getTokenSlotOffset,
} from '../src/game/layout';

describe('Layout bàn cờ 1920×1080 tỉ lệ 16:9', () => {
  it('tạo đủ 40 ô nằm gọn trong khung bàn cờ vuông ở chính giữa', () => {
    expect(TILE_RECTS).toHaveLength(40);
    for (let i = 0; i < 40; i += 1) {
      const r = TILE_RECTS[i];
      expect(r.index).toBe(i);
      expect(r.w).toBeGreaterThan(0);
      expect(r.h).toBeGreaterThan(0);
      expect(r.x).toBeGreaterThanOrEqual(BOARD_RECT.x);
      expect(r.y).toBeGreaterThanOrEqual(BOARD_RECT.y);
      expect(r.x + r.w).toBeLessThanOrEqual(BOARD_RECT.x + BOARD_RECT.w);
      expect(r.y + r.h).toBeLessThanOrEqual(BOARD_RECT.y + BOARD_RECT.h);
    }

    // Kiểm tra 4 ô góc đúng vị trí chiều kim đồng hồ
    expect(TILE_RECTS[0].isCorner).toBe(true);
    expect(TILE_RECTS[10].isCorner).toBe(true);
    expect(TILE_RECTS[20].isCorner).toBe(true);
    expect(TILE_RECTS[30].isCorner).toBe(true);

    // Xuất phát ở góc dưới phải, Trạm kẹt xe ở góc dưới trái
    expect(TILE_RECTS[0].x).toBeGreaterThan(TILE_RECTS[10].x);
    expect(TILE_RECTS[0].y).toBe(TILE_RECTS[10].y);
    // Công viên Tao Đàn ở góc trên trái, Đi vào Trạm kẹt xe ở góc trên phải
    expect(TILE_RECTS[20].x).toBe(TILE_RECTS[10].x);
    expect(TILE_RECTS[20].y).toBeLessThan(TILE_RECTS[10].y);
    expect(TILE_RECTS[30].x).toBe(TILE_RECTS[0].x);
    expect(TILE_RECTS[30].y).toBe(TILE_RECTS[20].y);
  });

  it('không có hai ô nào đè lên nhau', () => {
    for (let i = 0; i < TILE_RECTS.length; i += 1) {
      for (let j = i + 1; j < TILE_RECTS.length; j += 1) {
        const a = TILE_RECTS[i];
        const b = TILE_RECTS[j];
        const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        expect(overlapX > 0 && overlapY > 0).toBe(false);
      }
    }
  });

  it('tính đúng đường đi từng ô kể cả khi qua Xuất phát hoặc đi lùi 3 bước', () => {
    expect(getMovePath(0, 4)).toEqual([1, 2, 3, 4]);
    expect(getMovePath(38, 2)).toEqual([39, 0, 1, 2]);
    expect(getMovePath(7, 4)).toEqual([6, 5, 4]);
    expect(getMovePath(1, 39)).toEqual([0, 39]);
    expect(getMovePath(5, 5)).toEqual([]);
  });

  it('tách 4 quân cờ không trùng tọa độ khi đứng chung ô', () => {
    const offsets = [0, 1, 2, 3].map((slot) => getTokenSlotOffset(slot, 4));
    const unique = new Set(offsets.map((o) => `${o.dx},${o.dy}`));
    expect(unique.size).toBe(4);
  });

  it('chữ "XUẤT PHÁT" và "+200 tr" không bị 4 quân cờ che và 4 quân không chồng nhau trên ô #0', () => {
    const go = TILE_RECTS[0];
    // Băng-rôn "XUẤT PHÁT" ở phía trên ô (y+4..y+27), dòng "+200 tr" ở sát đáy (y+99..y+113)
    const goLabelRect = { x: go.x + 4, y: go.y + 4, w: go.w - 8, h: 24 };
    const bonusLabelRect = { x: go.x + 4, y: go.y + go.h - 18, w: go.w - 8, h: 16 };
    const tokenSize = 28;
    const tokenRadius = tokenSize / 2;
    const tokenRects = [];

    for (let slot = 0; slot < 4; slot += 1) {
      const offset = getTokenSlotOffset(slot, 4, 0);
      const cx = go.centerX + offset.dx;
      const cy = go.centerY + offset.dy;
      const tokenRect = {
        x: cx - tokenRadius,
        y: cy - tokenRadius,
        w: tokenSize,
        h: tokenSize,
      };
      tokenRects.push(tokenRect);

      const overlapGoLabelX =
        Math.min(tokenRect.x + tokenRect.w, goLabelRect.x + goLabelRect.w) -
        Math.max(tokenRect.x, goLabelRect.x);
      const overlapGoLabelY =
        Math.min(tokenRect.y + tokenRect.h, goLabelRect.y + goLabelRect.h) -
        Math.max(tokenRect.y, goLabelRect.y);
      expect(overlapGoLabelX > 0 && overlapGoLabelY > 0).toBe(false);

      const overlapBonusX =
        Math.min(tokenRect.x + tokenRect.w, bonusLabelRect.x + bonusLabelRect.w) -
        Math.max(tokenRect.x, bonusLabelRect.x);
      const overlapBonusY =
        Math.min(tokenRect.y + tokenRect.h, bonusLabelRect.y + bonusLabelRect.h) -
        Math.max(tokenRect.y, bonusLabelRect.y);
      expect(overlapBonusX > 0 && overlapBonusY > 0).toBe(false);
    }

    // 4 quân cờ không được chồng lấn lên nhau
    for (let i = 0; i < tokenRects.length; i += 1) {
      for (let j = i + 1; j < tokenRects.length; j += 1) {
        const a = tokenRects[i];
        const b = tokenRects[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        expect(ox > 0 && oy > 0).toBe(false);
      }
    }
  });

  it('giữ đúng tỉ lệ 16:9 khi co giãn ở 1920×1080 và cửa sổ thu nhỏ', () => {
    const full = computeStageFit(1920, 1080);
    expect(full.scale).toBe(1);
    expect(full.width).toBe(STAGE_WIDTH);
    expect(full.height).toBe(STAGE_HEIGHT);
    expect(full.left).toBe(0);
    expect(full.top).toBe(0);

    const small = computeStageFit(1024, 768);
    expect(Math.abs(small.width / small.height - 16 / 9)).toBeLessThan(0.001);
    expect(small.width).toBeLessThanOrEqual(1024);
    expect(small.height).toBeLessThanOrEqual(768);
    expect(small.left).toBeGreaterThanOrEqual(0);
    expect(small.top).toBeGreaterThan(0);

    const ultraWide = computeStageFit(2560, 1080);
    expect(Math.abs(ultraWide.width / ultraWide.height - 16 / 9)).toBeLessThan(0.001);
    expect(ultraWide.left).toBeGreaterThan(0);
    expect(ultraWide.top).toBe(0);
  });
});
