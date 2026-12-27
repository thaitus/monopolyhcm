import { describe, expect, it } from 'vitest';
import {
  BOARD_FRAME_THICKNESS,
  BOARD_INNER_RECT,
  BOARD_RECT,
  CARD_SLOT_RECT,
  DICE_TRAY_RECT,
  LEFT_PANEL_RECT,
  RIGHT_PANEL_RECT,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  TILE_RECTS,
  computeStageFit,
  getJailTokenPlacement,
  getJailTokenPosition,
  getJailZoneRects,
  getMortgagedBadgeRect,
  getMovePath,
  getOwnerMarkerRect,
  getTileZones,
  getTokenPlacement,
  getTokenSlotOffset,
  type Rect,
} from '../src/game/layout';

function rectsOverlap(a: Rect, b: Rect): boolean {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return ox > 0 && oy > 0;
}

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

  it('bàn cờ cao khoảng 1000–1040 px và không chồng lấn hai cột bên', () => {
    expect(BOARD_RECT.h).toBeGreaterThanOrEqual(1000);
    expect(BOARD_RECT.h).toBeLessThanOrEqual(1040);
    expect(BOARD_RECT.w).toBe(BOARD_RECT.h);

    // Hai cột bên nằm gọn trong khung 1920×1080 và cách bàn cờ
    expect(LEFT_PANEL_RECT.x).toBeGreaterThanOrEqual(0);
    expect(LEFT_PANEL_RECT.x + LEFT_PANEL_RECT.w).toBeLessThan(BOARD_RECT.x);
    expect(RIGHT_PANEL_RECT.x).toBeGreaterThan(BOARD_RECT.x + BOARD_RECT.w);
    expect(RIGHT_PANEL_RECT.x + RIGHT_PANEL_RECT.w).toBeLessThanOrEqual(STAGE_WIDTH);
    expect(LEFT_PANEL_RECT.y + LEFT_PANEL_RECT.h).toBeLessThanOrEqual(STAGE_HEIGHT);
    expect(RIGHT_PANEL_RECT.y + RIGHT_PANEL_RECT.h).toBeLessThanOrEqual(STAGE_HEIGHT);
  });

  it('ô Trạm kẹt xe tách riêng vùng "đang kẹt" và lối "đi ngang"', () => {
    const jailTile = TILE_RECTS[10];
    const { jailedRect, visitingLeftStrip, visitingBottomStrip } = getJailZoneRects();

    expect(jailedRect.x).toBeGreaterThanOrEqual(jailTile.x);
    expect(jailedRect.y).toBeGreaterThanOrEqual(jailTile.y);
    expect(jailedRect.x + jailedRect.w).toBeLessThanOrEqual(jailTile.x + jailTile.w);
    expect(jailedRect.y + jailedRect.h).toBeLessThanOrEqual(jailTile.y + jailTile.h);

    // Ô đang kẹt không chồng với dải đi ngang bên trái và đáy
    const overlapLeftX =
      Math.min(jailedRect.x + jailedRect.w, visitingLeftStrip.x + visitingLeftStrip.w) -
      Math.max(jailedRect.x, visitingLeftStrip.x);
    const overlapLeftY =
      Math.min(jailedRect.y + jailedRect.h, visitingLeftStrip.y + visitingLeftStrip.h) -
      Math.max(jailedRect.y, visitingLeftStrip.y);
    expect(overlapLeftX > 0 && overlapLeftY > 0).toBe(false);

    const overlapBottomX =
      Math.min(jailedRect.x + jailedRect.w, visitingBottomStrip.x + visitingBottomStrip.w) -
      Math.max(jailedRect.x, visitingBottomStrip.x);
    const overlapBottomY =
      Math.min(jailedRect.y + jailedRect.h, visitingBottomStrip.y + visitingBottomStrip.h) -
      Math.max(jailedRect.y, visitingBottomStrip.y);
    expect(overlapBottomX > 0 && overlapBottomY > 0).toBe(false);

    // Quân đang kẹt nằm trong jailedRect, quân đi ngang nằm ngoài jailedRect
    for (let i = 0; i < 4; i += 1) {
      const jailedPos = getJailTokenPosition(i, 4, true);
      expect(jailedPos.x).toBeGreaterThan(jailedRect.x);
      expect(jailedPos.x).toBeLessThan(jailedRect.x + jailedRect.w);
      expect(jailedPos.y).toBeGreaterThan(jailedRect.y);
      expect(jailedPos.y).toBeLessThan(jailedRect.y + jailedRect.h);

      const visitPos = getJailTokenPosition(i, 4, false);
      const insideJailed =
        visitPos.x > jailedRect.x &&
        visitPos.x < jailedRect.x + jailedRect.w &&
        visitPos.y > jailedRect.y &&
        visitPos.y < jailedRect.y + jailedRect.h;
      expect(insideJailed).toBe(false);
    }
  });

  it('cụm xúc xắc và vùng thẻ vừa rút nằm gọn trong lòng bàn cờ và không chồng nhau', () => {
    for (const r of [DICE_TRAY_RECT, CARD_SLOT_RECT]) {
      expect(r.x).toBeGreaterThanOrEqual(BOARD_INNER_RECT.x);
      expect(r.y).toBeGreaterThanOrEqual(BOARD_INNER_RECT.y);
      expect(r.x + r.w).toBeLessThanOrEqual(BOARD_INNER_RECT.x + BOARD_INNER_RECT.w);
      expect(r.y + r.h).toBeLessThanOrEqual(BOARD_INNER_RECT.y + BOARD_INNER_RECT.h);
    }

    const ox =
      Math.min(DICE_TRAY_RECT.x + DICE_TRAY_RECT.w, CARD_SLOT_RECT.x + CARD_SLOT_RECT.w) -
      Math.max(DICE_TRAY_RECT.x, CARD_SLOT_RECT.x);
    const oy =
      Math.min(DICE_TRAY_RECT.y + DICE_TRAY_RECT.h, CARD_SLOT_RECT.y + CARD_SLOT_RECT.h) -
      Math.max(DICE_TRAY_RECT.y, CARD_SLOT_RECT.y);
    expect(ox > 0 && oy > 0).toBe(false);
  });

  it('cả 40 ô: 1–4 quân cờ không bao giờ che tên ô, giá tiền hay chồng lên nhau', () => {
    for (let tileIndex = 0; tileIndex < 40; tileIndex += 1) {
      const tileRect = TILE_RECTS[tileIndex];
      const zones = getTileZones(tileIndex);
      const marker = getOwnerMarkerRect(tileIndex);

      // Kẹp chủ đất đặt ở mép ngoài khung bàn cờ, không đè tên ô, giá tiền hay vùng quân cờ
      expect(marker.x).toBeGreaterThanOrEqual(BOARD_RECT.x - BOARD_FRAME_THICKNESS);
      expect(marker.y).toBeGreaterThanOrEqual(BOARD_RECT.y - BOARD_FRAME_THICKNESS);
      expect(marker.x + marker.w).toBeLessThanOrEqual(
        BOARD_RECT.x + BOARD_RECT.w + BOARD_FRAME_THICKNESS,
      );
      expect(marker.y + marker.h).toBeLessThanOrEqual(
        BOARD_RECT.y + BOARD_RECT.h + BOARD_FRAME_THICKNESS,
      );
      expect(rectsOverlap(marker, zones.labelRect), `tile ${tileIndex} marker vs label`).toBe(
        false,
      );
      if (zones.priceRect) {
        expect(rectsOverlap(marker, zones.priceRect), `tile ${tileIndex} marker vs price`).toBe(
          false,
        );
      }
      expect(
        rectsOverlap(marker, zones.tokenZoneRect),
        `tile ${tileIndex} marker vs tokenZone`,
      ).toBe(false);

      // Nhãn THẾ CHẤP (`TC`) không đè tên ô, giá, vùng quân cờ hay kẹp chủ sở hữu
      const mort = getMortgagedBadgeRect(tileIndex);
      expect(rectsOverlap(mort, zones.labelRect), `tile ${tileIndex} mort vs label`).toBe(false);
      if (zones.priceRect) {
        expect(rectsOverlap(mort, zones.priceRect), `tile ${tileIndex} mort vs price`).toBe(false);
      }
      expect(rectsOverlap(mort, zones.tokenZoneRect), `tile ${tileIndex} mort vs tokenZone`).toBe(false);
      expect(rectsOverlap(mort, marker), `tile ${tileIndex} mort vs ownerMarker`).toBe(false);

      // Kiểm tra mọi trường hợp có 1, 2, 3, hoặc 4 quân cờ trên ô
      for (let count = 1; count <= 4; count += 1) {
        const modes = tileIndex === 10 ? [true, false] : [false];
        for (const inJail of modes) {
          const placedRects: Rect[] = [];
          for (let slot = 0; slot < count; slot += 1) {
            const p =
              tileIndex === 10
                ? getJailTokenPlacement(slot, count, inJail)
                : getTokenPlacement(tileIndex, slot, count, false);
            const box: Rect = {
              x: p.x - p.diameter / 2,
              y: p.y - p.diameter / 2,
              w: p.diameter,
              h: p.diameter,
            };

            // Quân cờ phải nằm gọn trong ô bàn cờ
            expect(box.x, `tile ${tileIndex} count=${count} inJail=${inJail} slot=${slot} left`).toBeGreaterThanOrEqual(tileRect.x);
            expect(box.y, `tile ${tileIndex} count=${count} inJail=${inJail} slot=${slot} top`).toBeGreaterThanOrEqual(tileRect.y);
            expect(box.x + box.w, `tile ${tileIndex} count=${count} inJail=${inJail} slot=${slot} right`).toBeLessThanOrEqual(tileRect.x + tileRect.w);
            expect(box.y + box.h, `tile ${tileIndex} count=${count} inJail=${inJail} slot=${slot} bottom`).toBeLessThanOrEqual(tileRect.y + tileRect.h);

            // Không đè lên tên ô hoặc giá tiền
            expect(
              rectsOverlap(box, zones.labelRect),
              `tile ${tileIndex} count=${count} inJail=${inJail} slot=${slot} overlaps label`,
            ).toBe(false);
            if (zones.priceRect) {
              expect(
                rectsOverlap(box, zones.priceRect),
                `tile ${tileIndex} count=${count} inJail=${inJail} slot=${slot} overlaps price`,
              ).toBe(false);
            }
            if (zones.jailLabelRect) {
              expect(
                rectsOverlap(box, zones.jailLabelRect),
                `tile 10 inJail=${inJail} slot=${slot} overlaps jailLabel`,
              ).toBe(false);
            }
            if (zones.visitLabelRect) {
              expect(
                rectsOverlap(box, zones.visitLabelRect),
                `tile 10 inJail=${inJail} slot=${slot} overlaps visitLabel`,
              ).toBe(false);
            }

            // Không đè lên dấu chủ đất
            expect(
              rectsOverlap(box, marker),
              `tile ${tileIndex} count=${count} slot=${slot} overlaps owner marker`,
            ).toBe(false);

            placedRects.push(box);
          }

          // Không có 2 quân cờ nào chồng lên nhau
          for (let i = 0; i < placedRects.length; i += 1) {
            for (let j = i + 1; j < placedRects.length; j += 1) {
              expect(
                rectsOverlap(placedRects[i], placedRects[j]),
                `tile ${tileIndex} count=${count} inJail=${inJail} tokens ${i}&${j} overlap`,
              ).toBe(false);
            }
          }
        }
      }
    }
  });
});
