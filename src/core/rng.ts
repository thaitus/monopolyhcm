export interface RngState {
  seed: number;
  state: number;
}

/**
 * Tạo trạng thái PRNG Mulberry32 có thể tuần tự hóa để lưu vào file save.
 */
export function createRngState(seed: number): RngState {
  const normalized = seed >>> 0;
  return {
    seed: normalized,
    state: normalized,
  };
}

/**
 * Sinh số nguyên 32-bit không dấu và trả về trạng thái kế tiếp (không mutate input).
 */
export function nextUint32(rng: RngState): { value: number; rng: RngState } {
  const nextState = (rng.state + 0x6d2b79f5) >>> 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = (t ^ (t >>> 14)) >>> 0;
  return {
    value,
    rng: {
      seed: rng.seed,
      state: nextState,
    },
  };
}

/**
 * Sinh số thực trong [0, 1).
 */
export function nextFloat(rng: RngState): { value: number; rng: RngState } {
  const step = nextUint32(rng);
  return {
    value: step.value / 0x100000000,
    rng: step.rng,
  };
}

/**
 * Sinh số nguyên trong đoạn [min, max].
 */
export function nextInt(rng: RngState, min: number, max: number): { value: number; rng: RngState } {
  if (max < min) {
    throw new Error(`Khoảng ngẫu nhiên không hợp lệ: [${min}, ${max}]`);
  }
  const span = max - min + 1;
  const step = nextFloat(rng);
  return {
    value: min + Math.floor(step.value * span),
    rng: step.rng,
  };
}

/**
 * Đổ 2 xúc xắc 6 mặt bằng PRNG có seed.
 */
export function rollDice(rng: RngState): {
  dice: [number, number];
  total: number;
  isDouble: boolean;
  rng: RngState;
} {
  const first = nextInt(rng, 1, 6);
  const second = nextInt(first.rng, 1, 6);
  const dice: [number, number] = [first.value, second.value];
  return {
    dice,
    total: dice[0] + dice[1],
    isDouble: dice[0] === dice[1],
    rng: second.rng,
  };
}

/**
 * Xáo trộn mảng theo Fisher-Yates bằng PRNG có seed (không mutate mảng gốc).
 */
export function shuffleWithRng<T>(
  rng: RngState,
  items: readonly T[],
): { items: T[]; rng: RngState } {
  const result = items.slice();
  let currentRng = rng;
  for (let i = result.length - 1; i > 0; i -= 1) {
    const pick = nextInt(currentRng, 0, i);
    currentRng = pick.rng;
    const j = pick.value;
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return {
    items: result,
    rng: currentRng,
  };
}
