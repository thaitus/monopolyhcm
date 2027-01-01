import { describe, expect, it, vi } from 'vitest';
import {
  createAnimationGuard,
  getSpeedButtonStates,
  getSpeedDivisor,
  interpolateCashValue,
  scaleAnimationDuration,
} from '../src/game/animationGuard';
import { getMovePath, getTokenPlacement } from '../src/game/layout';

describe('Bảo vệ timeout hoạt ảnh BoardScene (tránh treo khi rAF ngừng)', () => {
  it('tự hoàn tất đúng 1 lần khi timeout, dọn timer/tween cũ và bỏ qua callback trễ', () => {
    vi.useFakeTimers();
    try {
      let stoppedTween = 0;
      let finishCount = 0;
      let snappedPosition = { x: 0, y: 0 };

      const fromPos = 7;
      const toPos = 5;
      const path = getMovePath(fromPos, toPos);
      const finalDest = getTokenPlacement(path[path.length - 1], 0, 1, false);
      expect(path[path.length - 1]).toBe(toPos);

      const guard = createAnimationGuard(
        () => {
          finishCount += 1;
        },
        900,
        () => {
          stoppedTween += 1;
          snappedPosition = { x: finalDest.x, y: finalDest.y };
        },
      );

      // Giả lập tab nền: tween không chạy, 900ms trôi qua -> timeout tự kết thúc
      expect(guard.isFinished()).toBe(false);
      vi.advanceTimersByTime(900);

      expect(guard.isFinished()).toBe(true);
      expect(stoppedTween).toBe(1);
      expect(finishCount).toBe(1);
      // Quân cờ được đặt đúng vị trí đích theo src/core (ô toPos)
      expect(snappedPosition).toEqual({ x: finalDest.x, y: finalDest.y });

      // Giả lập tab sáng lại: callback cũ từ Phaser tween/timer bắn muộn -> KHÔNG chạy lần 2
      guard.finish();
      expect(stoppedTween).toBe(1);
      expect(finishCount).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('khi hoạt ảnh xong trước timeout thì hủy fallback, không kích hoạt lặp lại', () => {
    vi.useFakeTimers();
    try {
      let cleanupCount = 0;
      let finishCount = 0;

      const guard = createAnimationGuard(
        () => {
          finishCount += 1;
        },
        900,
        () => {
          cleanupCount += 1;
        },
      );

      vi.advanceTimersByTime(300);
      guard.finish();
      expect(guard.isFinished()).toBe(true);
      expect(cleanupCount).toBe(1);
      expect(finishCount).toBe(1);

      // Thời gian vượt quá 900ms -> timeout đã hủy, không gọi lại
      vi.advanceTimersByTime(2000);
      expect(cleanupCount).toBe(1);
      expect(finishCount).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('tính hệ số tốc độ 1×/2×/4× đúng REDESIGN (1 / 1.6 / 2.5) và nội suy số tiền chạy dần', () => {
    expect(getSpeedDivisor(1)).toBe(1);
    expect(getSpeedDivisor(2)).toBe(1.6);
    expect(getSpeedDivisor(4)).toBe(2.5);

    expect(scaleAnimationDuration(750, 1)).toBe(750);
    expect(scaleAnimationDuration(750, 2)).toBe(Math.round(750 / 1.6));
    expect(scaleAnimationDuration(750, 4)).toBe(Math.round(750 / 2.5));
    expect(scaleAnimationDuration(10, 4, 20)).toBe(20);

    expect(interpolateCashValue(1500, 1200, 0)).toBe(1500);
    expect(interpolateCashValue(1500, 1200, 0.5)).toBe(1350);
    expect(interpolateCashValue(1500, 1200, 1)).toBe(1200);
    expect(interpolateCashValue(1500, 1200, 1.5)).toBe(1200);
    expect(interpolateCashValue(1500, 1200, -0.2)).toBe(1500);
  });

  it('nút tốc độ (1×/2×/4×) và nút Bỏ qua không bao giờ sáng cùng lúc khi nạp file lưu', () => {
    expect(getSpeedButtonStates(4, true)).toEqual({ activeSpeed: null, skipActive: true });
    expect(getSpeedButtonStates(2, true)).toEqual({ activeSpeed: null, skipActive: true });
    expect(getSpeedButtonStates(4, false)).toEqual({ activeSpeed: 4, skipActive: false });
    expect(getSpeedButtonStates(1, false)).toEqual({ activeSpeed: 1, skipActive: false });
  });
});
