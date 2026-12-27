export type TacticCardId = 'half_rent' | 'step_adjust' | 'defer_debt';

export const TACTIC_CARD_IDS: readonly TacticCardId[] = [
  'half_rent',
  'step_adjust',
  'defer_debt',
] as const;

export const TACTIC_RULES = {
  /** Số thẻ mưu kế tối đa mỗi người chơi giữ cùng lúc. */
  maxCards: 3,
  /** Số vòng hoãn nợ của thẻ Hoãn nợ. */
  deferDebtRounds: 2,
  /** Hệ số giảm tiền thuê khi dùng thẻ Giảm nửa tiền thuê (trả 50%). */
  halfRentMultiplier: 0.5,
} as const;

export interface TacticCardConfig {
  id: TacticCardId;
  name: string;
  shortName: string;
  icon: string;
  description: string;
  usageHint: string;
}

export const TACTIC_CARDS: Record<TacticCardId, TacticCardConfig> = {
  half_rent: {
    id: 'half_rent',
    name: 'Giảm nửa tiền thuê',
    shortName: '½ Thuê',
    icon: '🛡️',
    description: 'Giảm 50% tiền thuê phải trả cho 1 lần dừng vào đất, bến/ga hoặc tiện ích của đối thủ.',
    usageHint: 'Tự hỏi khi dừng vào ô phải trả thuê',
  },
  step_adjust: {
    id: 'step_adjust',
    name: 'Chỉnh ±1 bước',
    shortName: '±1 Bước',
    icon: '🧭',
    description: 'Sau khi đổ xúc xắc và trước khi quân cờ di chuyển, được đi ít hơn hoặc nhiều hơn 1 bước.',
    usageHint: 'Dùng sau khi đổ xúc xắc, trước khi di chuyển',
  },
  defer_debt: {
    id: 'defer_debt',
    name: 'Hoãn nợ 2 vòng',
    shortName: 'Hoãn nợ',
    icon: '⏰',
    description:
      'Hoãn 1 khoản nợ hiện tại thêm 2 vòng. Trong lúc nợ hoãn chưa trả: không được mua đất hay xây nhà. Đến hạn không trả được sẽ phá sản.',
    usageHint: 'Dùng khi đang mắc nợ (mỗi lúc chỉ hoãn 1 khoản)',
  },
};
