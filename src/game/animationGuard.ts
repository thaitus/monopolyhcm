export type AnimationSpeed = 1 | 2 | 4;

/** Hệ số chia thời lượng hoạt ảnh theo docs/REDESIGN.md (1× = 1, 2× = 1.6, 4× = 2.5). */
export function getSpeedDivisor(speed: AnimationSpeed): number {
  if (speed === 2) return 1.6;
  if (speed === 4) return 2.5;
  return 1;
}

/** Tính thời lượng đã co dãn theo tốc độ 1×/2×/4×. */
export function scaleAnimationDuration(
  baseMs: number,
  speed: AnimationSpeed,
  minMs = 16,
): number {
  return Math.max(minMs, Math.round(baseMs / getSpeedDivisor(speed)));
}

/** Kiểm tra người dùng có bật giảm chuyển động trong hệ điều hành/trình duyệt không. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Đảm bảo nút tốc độ (1×/2×/4×) và nút Bỏ qua KHÔNG bao giờ sáng cùng lúc kể cả khi nạp file lưu. */
export function getSpeedButtonStates(
  speedMultiplier: AnimationSpeed,
  skipAnimations: boolean,
): { activeSpeed: AnimationSpeed | null; skipActive: boolean } {
  if (skipAnimations) {
    return { activeSpeed: null, skipActive: true };
  }
  return { activeSpeed: speedMultiplier, skipActive: false };
}

/** Nội suy số tiền chạy dần theo tiến độ t ∈ [0, 1]. */
export function interpolateCashValue(from: number, to: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return Math.round(from + (to - from) * clamped);
}

export interface AnimationGuard {
  /** Trả về true nếu hiệu ứng đã kết thúc (do hoàn tất bình thường hoặc do timeout). */
  isFinished: () => boolean;
  /** Kết thúc hiệu ứng đúng một lần: hủy timeout dự phòng, dọn timer/tween và gọi onFinish. */
  finish: () => void;
}

/**
 * Bộ bảo vệ chạy đúng một lần cho hoạt ảnh Phaser (xúc xắc, di chuyển quân cờ).
 * Đảm bảo nếu requestAnimationFrame/tween bị treo ở tab nền thì promise vẫn hoàn tất
 * sau `timeoutMs`, hủy timer/tween cũ và không bao giờ chạy callback kết thúc hai lần.
 */
export function createAnimationGuard(
  onFinish: () => void,
  timeoutMs: number,
  onCleanup?: () => void,
  schedule: (cb: () => void, ms: number) => ReturnType<typeof setTimeout> = setTimeout,
  cancel: (id: ReturnType<typeof setTimeout>) => void = clearTimeout,
): AnimationGuard {
  let finished = false;
  let timerId: ReturnType<typeof setTimeout> | null = null;

  const finish = (): void => {
    if (finished) return;
    finished = true;
    if (timerId !== null) {
      cancel(timerId);
      timerId = null;
    }
    onCleanup?.();
    onFinish();
  };

  timerId = schedule(finish, Math.max(0, timeoutMs));

  return {
    isFinished: () => finished,
    finish,
  };
}
