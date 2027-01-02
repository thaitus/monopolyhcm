export type TacticRarity = 'blue' | 'purple' | 'pink' | 'red' | 'gold';

export type TacticCardId =
  | 'half_rent'
  | 'step_adjust'
  | 'defer_debt'
  | 'tax_free'
  | 'instant_cash_100'
  | 'free_rent'
  | 'go_to_station'
  | 'choose_dice'
  | 'free_house'
  | 'free_land';

export const TACTIC_RARITY_ORDER: readonly TacticRarity[] = [
  'blue',
  'purple',
  'pink',
  'red',
  'gold',
] as const;

export interface TacticRarityConfig {
  id: TacticRarity;
  name: string;
  /** Trọng số trên thang 10.000 (7992 = 79,92%). */
  weight: number;
  ratePercent: number;
  color: string;
  glowColor: string;
  bgTint: string;
  /** Thứ tự giá trị tương đối cho AI ưu tiên giữ/đổi. */
  tierRank: number;
}

export const TACTIC_RARITIES: Record<TacticRarity, TacticRarityConfig> = {
  blue: {
    id: 'blue',
    name: 'Xanh',
    weight: 7992,
    ratePercent: 79.92,
    color: '#2563EB',
    glowColor: 'rgba(37, 99, 235, 0.55)',
    bgTint: '#EFF6FF',
    tierRank: 1,
  },
  purple: {
    id: 'purple',
    name: 'Tím',
    weight: 1598,
    ratePercent: 15.98,
    color: '#7C3AED',
    glowColor: 'rgba(124, 58, 237, 0.58)',
    bgTint: '#F5F3FF',
    tierRank: 2,
  },
  pink: {
    id: 'pink',
    name: 'Hồng',
    weight: 320,
    ratePercent: 3.2,
    color: '#EC4899',
    glowColor: 'rgba(236, 72, 153, 0.6)',
    bgTint: '#FDF2F8',
    tierRank: 3,
  },
  red: {
    id: 'red',
    name: 'Đỏ',
    weight: 64,
    ratePercent: 0.64,
    color: '#DC2626',
    glowColor: 'rgba(220, 38, 38, 0.65)',
    bgTint: '#FEF2F2',
    tierRank: 4,
  },
  gold: {
    id: 'gold',
    name: 'Vàng',
    weight: 26,
    ratePercent: 0.26,
    color: '#EAB308',
    glowColor: 'rgba(234, 179, 8, 0.72)',
    bgTint: '#FEFCE8',
    tierRank: 5,
  },
};

export const TACTIC_CARDS_BY_RARITY: Record<TacticRarity, readonly TacticCardId[]> = {
  blue: ['half_rent', 'step_adjust', 'defer_debt'],
  purple: ['tax_free', 'instant_cash_100'],
  pink: ['free_rent', 'go_to_station'],
  red: ['choose_dice', 'free_house'],
  gold: ['free_land'],
};

export const TACTIC_CARD_IDS: readonly TacticCardId[] = [
  'half_rent',
  'step_adjust',
  'defer_debt',
  'tax_free',
  'instant_cash_100',
  'free_rent',
  'go_to_station',
  'choose_dice',
  'free_house',
  'free_land',
] as const;

export const TACTIC_RULES = {
  /** Số thẻ mưu kế tối đa mỗi người chơi giữ cùng lúc. */
  maxCards: 3,
  /** Số vòng hoãn nợ của thẻ Hoãn nợ. */
  deferDebtRounds: 2,
  /** Hệ số giảm tiền thuê khi dùng thẻ Giảm nửa tiền thuê (trả 50%). */
  halfRentMultiplier: 0.5,
  /** Số tiền cộng ngay của lá Nhận 100 tr. */
  instantCashAmount: 100,
  /** Tổng trọng số mở hòm (10.000 = 100,00%). */
  crateTotalWeight: 10000,
  /** Độ dài dải thẻ quay hòm kiểu CS2. */
  crateReelLength: 42,
  /** Chỉ số ô trúng thưởng cố định trên dải quay. */
  crateWinIndex: 34,
  /** Thời lượng quay chậm dần ở tốc độ 1× (ms). */
  crateSpinDurationMs: 6000,
} as const;

export interface TacticCardConfig {
  id: TacticCardId;
  rarity: TacticRarity;
  name: string;
  shortName: string;
  icon: string;
  description: string;
  usageHint: string;
  /** Có thể kích hoạt chủ động từ nút/thẻ trong lượt chơi hay không. */
  activeUsable?: boolean;
}

export const TACTIC_CARDS: Record<TacticCardId, TacticCardConfig> = {
  half_rent: {
    id: 'half_rent',
    rarity: 'blue',
    name: 'Giảm nửa tiền thuê',
    shortName: '½ Thuê',
    icon: '🛡️',
    description: 'Giảm 50% tiền thuê phải trả cho 1 lần dừng vào ô của đối thủ.',
    usageHint: 'Tự hỏi khi phải trả tiền thuê',
  },
  step_adjust: {
    id: 'step_adjust',
    rarity: 'blue',
    name: 'Chỉnh ±1 bước',
    shortName: '±1 Bước',
    icon: '🧭',
    description: 'Sau khi đổ xúc xắc và trước khi di chuyển, được đi ít hoặc nhiều hơn 1 bước.',
    usageHint: 'Tự hỏi sau khi đổ xúc xắc',
  },
  defer_debt: {
    id: 'defer_debt',
    rarity: 'blue',
    name: 'Hoãn nợ 2 vòng',
    shortName: 'Hoãn nợ',
    icon: '⏰',
    description:
      'Hoãn 1 khoản nợ thêm 2 vòng. Đang nợ hoãn không được mua đất hay xây nhà; quá hạn không trả sẽ phá sản.',
    usageHint: 'Dùng trong hộp Xử lý nợ',
  },
  tax_free: {
    id: 'tax_free',
    rarity: 'purple',
    name: 'Miễn thuế 1 lần',
    shortName: 'Miễn thuế',
    icon: '🧾',
    description: 'Tự động miễn 100% tiền thuế khi dừng vào Phí gửi xe hoặc Thuế nhà giàu.',
    usageHint: 'Tự kích hoạt khi dừng ô Thuế',
  },
  instant_cash_100: {
    id: 'instant_cash_100',
    rarity: 'purple',
    name: 'Nhận 100 tr',
    shortName: '+100 tr',
    icon: '💰',
    description: 'Nhận ngay 100 triệu tiền mặt từ ngân hàng.',
    usageHint: 'Dùng chủ động trong lượt hoặc khi xử lý nợ',
    activeUsable: true,
  },
  free_rent: {
    id: 'free_rent',
    rarity: 'pink',
    name: 'Miễn tiền thuê 1 lần',
    shortName: '0đ Thuê',
    icon: '✨',
    description: 'Miễn 100% tiền thuê phải trả cho 1 lần dừng vào ô của đối thủ.',
    usageHint: 'Tự hỏi khi phải trả tiền thuê',
  },
  go_to_station: {
    id: 'go_to_station',
    rarity: 'pink',
    name: 'Đi tới bến bất kỳ',
    shortName: 'Tới Bến',
    icon: '🚌',
    description: 'Di chuyển tới bất kỳ Bến xe, Ga Sài Gòn hoặc Sân bay Tân Sơn Nhất (qua Xuất phát vẫn nhận thưởng).',
    usageHint: 'Dùng chủ động trước hoặc sau khi đổ xúc xắc',
    activeUsable: true,
  },
  choose_dice: {
    id: 'choose_dice',
    rarity: 'red',
    name: 'Tự chọn tổng xúc xắc',
    shortName: 'Chọn Xúc Xắc',
    icon: '🎲',
    description: 'Chọn chính xác tổng từ 2 đến 12 bước thay cho lượt đổ xúc xắc (không tính đổ đôi).',
    usageHint: 'Dùng trước khi đổ xúc xắc',
    activeUsable: true,
  },
  free_house: {
    id: 'free_house',
    rarity: 'red',
    name: 'Xây 1 nhà miễn phí',
    shortName: 'Xây 0đ',
    icon: '🏠',
    description: 'Xây miễn phí 1 căn nhà hoặc nâng lên cao ốc (vẫn tuân thủ luật xây đều và kho ngân hàng).',
    usageHint: 'Dùng chủ động khi đủ nhóm màu',
    activeUsable: true,
  },
  free_land: {
    id: 'free_land',
    rarity: 'gold',
    name: 'Lấy đất trống miễn phí',
    shortName: 'Đất 0đ',
    icon: '👑',
    description: 'Sở hữu ngay 1 ô đất, bến/ga hoặc tiện ích đang trống bất kỳ trên bàn cờ mà không mất tiền.',
    usageHint: 'Dùng chủ động trước hoặc sau khi đổ xúc xắc',
    activeUsable: true,
  },
};
