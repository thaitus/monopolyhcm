import type { CampaignChapterId } from './campaigns';

export type AchievementId =
  // 6 gốc đã duyệt
  | 'landlord_warm_hands'
  | 'auction_king'
  | 'smooth_merchant'
  | 'capital_juggler'
  | 'skyscraper_tycoon'
  | 'saigon_boss'
  // 12 lấy từ bảng đề xuất
  | 'first_game'
  | 'rookie_buyer'
  | 'campaign_c1'
  | 'saigon_resident'
  | 'auction_hunter'
  | 'skill_master'
  | 'tactic_master'
  | 'transit_baron'
  | 'real_estate_mogul'
  | 'beat_three_hard'
  | 'traffic_jam_king'
  | 'triple_doubles_curse'
  // 2 ẩn mới
  | 'bankrupt_first'
  | 'comeback_king';

export type AchievementDifficulty = 'easy' | 'medium' | 'hard' | 'fun';

export interface AchievementConfig {
  id: AchievementId;
  name: string;
  description: string;
  icon: string;
  difficulty: AchievementDifficulty;
  hidden: boolean;
  progressMax?: number;
  progressUnit?: string;
  isOriginalSix?: boolean;
}

export const ACHIEVEMENTS: readonly AchievementConfig[] = [
  // 6 gốc đã duyệt
  {
    id: 'landlord_warm_hands',
    name: 'Chủ Trọ Mát Tay',
    description: 'Đủ 1 nhóm màu và xây căn nhà đầu tiên trên nhóm đó trong 1 ván.',
    icon: '🏠',
    difficulty: 'medium',
    hidden: false,
    isOriginalSix: true,
  },
  {
    id: 'auction_king',
    name: 'Vua Đấu Giá',
    description: 'Thắng 3 phiên đấu giá trong cùng 1 ván.',
    icon: '🔨',
    difficulty: 'medium',
    hidden: false,
    progressMax: 3,
    progressUnit: 'phiên',
    isOriginalSix: true,
  },
  {
    id: 'smooth_merchant',
    name: 'Thương Gia Khéo Miệng',
    description: 'Hoàn tất 1 giao dịch đổi đất thành công với AI.',
    icon: '🤝',
    difficulty: 'easy',
    hidden: false,
    isOriginalSix: true,
  },
  {
    id: 'capital_juggler',
    name: 'Bậc Thầy Xoay Vốn',
    description: 'Từng thế chấp đất hoặc dùng thẻ Hoãn nợ mà vẫn thắng ván đó.',
    icon: '💸',
    difficulty: 'hard',
    hidden: false,
    isOriginalSix: true,
  },
  {
    id: 'skyscraper_tycoon',
    name: 'Đại Gia Cao Ốc',
    description: 'Sở hữu 3 cao ốc cùng lúc trong 1 ván.',
    icon: '🏙️',
    difficulty: 'hard',
    hidden: false,
    progressMax: 3,
    progressUnit: 'cao ốc',
    isOriginalSix: true,
  },
  {
    id: 'saigon_boss',
    name: 'Trùm Phố Sài Gòn',
    description: 'Thắng cả 4 chương Chiến dịch.',
    icon: '👑',
    difficulty: 'hard',
    hidden: false,
    progressMax: 4,
    progressUnit: 'chương',
    isOriginalSix: true,
  },

  // 12 lấy từ bảng đề xuất
  {
    id: 'first_game',
    name: 'Ván đầu tiên',
    description: 'Hoàn tất 1 ván đấu (thắng hoặc thua).',
    icon: '🎲',
    difficulty: 'easy',
    hidden: false,
  },
  {
    id: 'rookie_buyer',
    name: 'Chủ đất tập sự',
    description: 'Mua thành công ô đất đầu tiên.',
    icon: '📍',
    difficulty: 'easy',
    hidden: false,
  },
  {
    id: 'campaign_c1',
    name: 'Chinh phục Ngoại Thành',
    description: 'Thắng Chiến dịch Chương 1 (Khởi Nghiệp Ngoại Thành).',
    icon: '🌿',
    difficulty: 'medium',
    hidden: false,
  },
  {
    id: 'saigon_resident',
    name: 'Cư dân Sài Gòn',
    description: 'Hoàn tất tổng cộng 5 ván đấu.',
    icon: '☕',
    difficulty: 'easy',
    hidden: false,
    progressMax: 5,
    progressUnit: 'ván',
  },
  {
    id: 'auction_hunter',
    name: 'Thợ săn đấu giá',
    description: 'Thắng tổng cộng 10 phiên đấu giá.',
    icon: '🎯',
    difficulty: 'medium',
    hidden: false,
    progressMax: 10,
    progressUnit: 'phiên',
  },
  {
    id: 'skill_master',
    name: 'Chiến thần kỹ năng',
    description: 'Dùng kỹ năng chủ động của nhân vật tổng cộng 15 lần.',
    icon: '⚡',
    difficulty: 'medium',
    hidden: false,
    progressMax: 15,
    progressUnit: 'lần',
  },
  {
    id: 'tactic_master',
    name: 'Bậc thầy mưu kế',
    description: 'Dùng đủ cả 3 loại thẻ mưu kế (½ thuê, ±1 bước, Hoãn nợ).',
    icon: '🃏',
    difficulty: 'medium',
    hidden: false,
    progressMax: 3,
    progressUnit: 'loại',
  },
  {
    id: 'transit_baron',
    name: 'Ông trùm giao thông',
    description: 'Sở hữu cả 4 ô Bến xe / Ga / Sân bay trong cùng 1 ván.',
    icon: '🚆',
    difficulty: 'medium',
    hidden: false,
    progressMax: 4,
    progressUnit: 'trạm',
  },
  {
    id: 'real_estate_mogul',
    name: 'Đại gia bất động sản',
    description: 'Kết thúc ván với tổng tài sản đạt từ 6.000 triệu trở lên.',
    icon: '💎',
    difficulty: 'hard',
    hidden: false,
  },
  {
    id: 'beat_three_hard',
    name: 'Đả bại ba cao thủ',
    description: 'Thắng 1 ván Chơi tự do trước 3 AI mức Khó.',
    icon: '🔥',
    difficulty: 'hard',
    hidden: false,
  },

  // 4 thành tích ẩn ("???")
  {
    id: 'traffic_jam_king',
    name: 'Vua kẹt xe',
    description: 'Bị vào Trạm kẹt xe 3 lần trong cùng 1 ván.',
    icon: '🚦',
    difficulty: 'fun',
    hidden: true,
  },
  {
    id: 'triple_doubles_curse',
    name: 'Vận xui đeo bám',
    description: 'Đổ đôi 3 lần liên tiếp và bị đẩy thẳng vào Trạm kẹt xe.',
    icon: '🌀',
    difficulty: 'fun',
    hidden: true,
  },
  {
    id: 'bankrupt_first',
    name: 'Trắng Tay',
    description: 'Bị phá sản lần đầu tiên.',
    icon: '🥲',
    difficulty: 'fun',
    hidden: true,
  },
  {
    id: 'comeback_king',
    name: 'Lật Kèo',
    description: 'Thắng ván sau khi tiền mặt từng tụt xuống dưới 50 triệu.',
    icon: '🚀',
    difficulty: 'hard',
    hidden: true,
  },
];

export const ACHIEVEMENT_MAP: Record<AchievementId, AchievementConfig> = ACHIEVEMENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AchievementId, AchievementConfig>,
);

export type TokenBaseId = 'none' | 'motorbike' | 'banh_mi' | 'canoe' | 'gold_tower';

export interface TokenBaseConfig {
  id: TokenBaseId;
  name: string;
  description: string;
  unlockChapterId: CampaignChapterId | null;
  unlockLabel: string;
  accentColor: string;
}

export const TOKEN_BASES: readonly TokenBaseConfig[] = [
  {
    id: 'none',
    name: 'Mặc định',
    description: 'Vòng tròn viền trắng cổ điển.',
    unlockChapterId: null,
    unlockLabel: 'Mở sẵn',
    accentColor: '#94A3B8',
  },
  {
    id: 'motorbike',
    name: 'Đế Xe máy',
    description: 'Đế xe máy Sài Gòn nhỏ gắn dưới mặt nhân vật.',
    unlockChapterId: 'c1_suburbs',
    unlockLabel: 'Thắng Chương 1',
    accentColor: '#0284C7',
  },
  {
    id: 'banh_mi',
    name: 'Đế Xe bánh mì',
    description: 'Huy hiệu xe bánh mì giòn rụm viền kem ấm.',
    unlockChapterId: 'c2_cholon',
    unlockLabel: 'Thắng Chương 2',
    accentColor: '#D97706',
  },
  {
    id: 'canoe',
    name: 'Đế Ca nô',
    description: 'Đế ca nô xanh biển kèm vệt sóng sông Sài Gòn.',
    unlockChapterId: 'c3_riverside',
    unlockLabel: 'Thắng Chương 3',
    accentColor: '#0D9488',
  },
  {
    id: 'gold_tower',
    name: 'Đế Tháp vàng',
    description: 'Đế tháp vàng ánh kim vinh danh Trùm Phố.',
    unlockChapterId: 'c4_downtown',
    unlockLabel: 'Thắng Chương 4',
    accentColor: '#EAB308',
  },
];

export const TOKEN_BASE_IDS: readonly TokenBaseId[] = TOKEN_BASES.map((t) => t.id);

export type TutorialTipId =
  | 'roll_dice'
  | 'buy_and_auction'
  | 'group_and_build'
  | 'mortgage_and_trade'
  | 'saigon_features';

export interface TutorialTipConfig {
  id: TutorialTipId;
  title: string;
  body: string;
  icon: string;
}

export const TUTORIAL_TIPS: readonly TutorialTipConfig[] = [
  {
    id: 'roll_dice',
    title: 'Đổ xúc xắc',
    body: 'Bấm nút Đổ xúc xắc, cụm xúc xắc giữa bàn hoặc phím Space để di chuyển. Ra đôi được đổ tiếp!',
    icon: '🎲',
  },
  {
    id: 'buy_and_auction',
    title: 'Mua đất & Đấu giá',
    body: 'Đất trống mua theo giá niêm yết. Nếu bạn bỏ qua, cả bàn sẽ đấu giá để tranh ô đất đó.',
    icon: '🔨',
  },
  {
    id: 'group_and_build',
    title: 'Nhóm màu & Xây nhà',
    body: 'Gom đủ cả nhóm màu để tiền thuê ×2 và mở quyền xây nhà (tối đa 4 nhà rồi đến cao ốc).',
    icon: '🏠',
  },
  {
    id: 'mortgage_and_trade',
    title: 'Thế chấp & Đổi đất',
    body: 'Thiếu tiền có thể thế chấp đất (nhận 50% giá) hoặc đổi đất với AI để hoàn thiện nhóm màu.',
    icon: '🤝',
  },
  {
    id: 'saigon_features',
    title: 'Tính năng Sài Gòn',
    body: 'Chú ý Sự kiện thành phố giữa bàn, kỹ năng chủ động (hồi 8 vòng) và thẻ mưu kế khi qua Xuất phát.',
    icon: '🌟',
  },
];

export const TUTORIAL_TIP_MAP: Record<TutorialTipId, TutorialTipConfig> = TUTORIAL_TIPS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TutorialTipId, TutorialTipConfig>,
);
