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
