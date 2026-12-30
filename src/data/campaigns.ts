import type { AiDifficulty, AiPersonalityId } from './aiProfiles';
import type { PropertyGroupId } from './propertyGroups';
import type { CharacterSkillId } from './skills';

export type CampaignChapterId =
  | 'c1_suburbs'
  | 'c2_cholon'
  | 'c3_riverside'
  | 'c4_downtown';

export const CAMPAIGN_CHAPTER_IDS: readonly CampaignChapterId[] = [
  'c1_suburbs',
  'c2_cholon',
  'c3_riverside',
  'c4_downtown',
] as const;

export interface CampaignDialogueLine {
  speaker: string;
  text: string;
}

export interface CampaignOpponentConfig {
  skillId: Exclude<CharacterSkillId, 'player_main'>;
  personality: AiPersonalityId;
  difficulty: AiDifficulty;
}

export interface CampaignWinRequirement {
  /** Số nhóm màu đầy đủ tối thiểu cần sở hữu (nếu có). */
  minFullGroups?: number;
  /** Yêu cầu sở hữu đủ nhóm `group` HOẶC ít nhất `minStations` Bến/Ga/Sân bay. */
  requiredGroupOrStations?: {
    group: PropertyGroupId;
    minStations: number;
  };
  /** Số cao ốc tối thiểu cần sở hữu (nếu có). */
  minHotels?: number;
  /**
   * Nếu `true`: mốc tài sản + Hạng 1 chỉ xét khi hết `maxRounds` (trước đó vẫn thắng ngay nếu loại hết đối thủ).
   */
  requireRank1AtTimeout?: boolean;
}

export interface CampaignChapterSpecialRule {
  startingCash: number;
  passGoBonusMultiplier: number;
  buildCostMultiplier: number;
  groupBuildCostMultipliers: Partial<Record<PropertyGroupId, number>>;
  rentMultiplier: number;
  groupRentMultipliers: Partial<Record<PropertyGroupId, number>>;
  stationRentMultiplier: number;
  utilityRentMultiplier: number;
  taxMultiplier: number;
  /** Khoảng cách giữa các sự kiện thành phố (mặc định 5 vòng; C3 là 4 vòng). */
  eventIntervalRounds?: number;
  /** Số thẻ mưu kế phát sẵn đầu ván cho mỗi người (C4 là 1). */
  startingTacticCards?: number;
  skillsEnabled: boolean;
  eventsEnabled: boolean;
  tacticsEnabled: boolean;
}

export interface CampaignChapterConfig {
  id: CampaignChapterId;
  chapterNumber: 1 | 2 | 3 | 4;
  name: string;
  title: string;
  storySummary: string;
  specialRuleName: string;
  specialRuleDescription: string;
  winConditionSummary: string;
  targetNetWorth: number;
  maxRounds: number;
  targetWinRate: number;
  winRequirement: CampaignWinRequirement;
  opponents: readonly CampaignOpponentConfig[];
  rules: CampaignChapterSpecialRule;
  introDialogue: readonly CampaignDialogueLine[];
  winDialogue: readonly CampaignDialogueLine[];
  loseDialogue: readonly CampaignDialogueLine[];
}

export const CAMPAIGN_ESTIMATION = {
  /** Ước tính số phút cho 1 vòng chơi ở tốc độ 1× (khoảng ~40 giây/vòng). */
  minutesPerRoundAt1x: 0.65,
} as const;

export const CAMPAIGN_CHAPTERS: Record<CampaignChapterId, CampaignChapterConfig> = {
  c1_suburbs: {
    id: 'c1_suburbs',
    chapterNumber: 1,
    name: 'Ngoại thành',
    title: 'Chương 1: Khởi Nghiệp Ngoại Thành',
    storySummary:
      'Cầm vốn nhỏ ra vùng ven Củ Chi – Nhà Bè – Hóc Môn lập nghiệp, học cách mua đất và xây dãy trọ đầu tiên.',
    specialRuleName: 'Khởi nghiệp vùng ven',
    specialRuleDescription:
      'Tắt Kỹ năng, Sự kiện, Mưu kế. Bàn 3 người (2 AI Dễ); vốn đầu 1.800 tr, qua Xuất phát +250 tr; giảm 20% giá xây nhóm N1, N2.',
    winConditionSummary:
      'Đạt Tổng tài sản mục tiêu + đủ ít nhất 1 nhóm màu trong giới hạn vòng (hoặc loại hết đối thủ).',
    targetNetWorth: 3600,
    maxRounds: 55,
    targetWinRate: 0.64,
    winRequirement: {
      minFullGroups: 1,
    },
    opponents: [
      { skillId: 'chu_tu', personality: 'chu_tu', difficulty: 'easy' },
      { skillId: 'co_sau', personality: 'co_sau', difficulty: 'easy' },
    ],
    rules: {
      startingCash: 1800,
      passGoBonusMultiplier: 1.25,
      buildCostMultiplier: 1,
      groupBuildCostMultipliers: {
        N1: 0.8,
        N2: 0.8,
      },
      rentMultiplier: 1,
      groupRentMultipliers: {},
      stationRentMultiplier: 1,
      utilityRentMultiplier: 1,
      taxMultiplier: 1,
      skillsEnabled: false,
      eventsEnabled: false,
      tacticsEnabled: false,
    },
    introDialogue: [
      {
        speaker: 'Cô Sáu Đất Vàng',
        text: 'Mới ra nghề mà dám vô khu ngoại thành gom đất hả con? Để cô coi bản lĩnh tới đâu!',
      },
      {
        speaker: 'Minh Sài Gòn',
        text: 'Đất vùng ven dễ xây dãy trọ lắm cô ơi, con đi từ từ mà chắc!',
      },
    ],
    winDialogue: [
      {
        speaker: 'Minh Sài Gòn',
        text: 'Khu ngoại thành đã ổn áp rồi, giờ thẳng tiến về Chợ Lớn thôi!',
      },
    ],
    loseDialogue: [
      {
        speaker: 'Chú Tư Tính Toán',
        text: 'Vốn mỏng thì phải tính kỹ dòng tiền nghe con. Làm lại ván nữa cho quen nhịp!',
      },
    ],
  },

  c2_cholon: {
    id: 'c2_cholon',
    chapterNumber: 2,
    name: 'Chợ Lớn',
    title: 'Chương 2: Thương Trường Chợ Lớn',
    storySummary:
      'Tiến vào khu buôn sỉ Quận 8 – Quận 6 – Chợ Lớn, nơi các thương gia tung tuyệt kỹ tranh tuyến bến xe.',
    specialRuleName: 'Buôn sỉ tranh tuyến',
    specialRuleDescription:
      'Chỉ mở Kỹ năng nhân vật (tắt Sự kiện, Mưu kế). Vốn đầu 1.500 tr; tiền thuê 4 Bến/Ga/Sân bay và nhóm N4 tăng +25%.',
    winConditionSummary:
      'Đạt Tổng tài sản mục tiêu + (đủ nhóm N4 hoặc sở hữu ≥ 3 Bến/Ga/Sân bay) trong giới hạn vòng (hoặc loại hết đối thủ).',
    targetNetWorth: 4000,
    maxRounds: 85,
    targetWinRate: 0.38,
    winRequirement: {
      requiredGroupOrStations: {
        group: 'N4',
        minStations: 3,
      },
    },
    opponents: [
      { skillId: 'chu_tu', personality: 'chu_tu', difficulty: 'normal' },
      { skillId: 'co_sau', personality: 'co_sau', difficulty: 'normal' },
      { skillId: 'anh_bay', personality: 'anh_bay', difficulty: 'easy' },
    ],
    rules: {
      startingCash: 1500,
      passGoBonusMultiplier: 1,
      buildCostMultiplier: 1,
      groupBuildCostMultipliers: {},
      rentMultiplier: 1,
      groupRentMultipliers: {
        N4: 1.25,
      },
      stationRentMultiplier: 1.25,
      utilityRentMultiplier: 1,
      taxMultiplier: 1,
      skillsEnabled: true,
      eventsEnabled: false,
      tacticsEnabled: false,
    },
    introDialogue: [
      {
        speaker: 'Chú Tư Tính Toán',
        text: 'Vô Chợ Lớn là không có chuyện mua đại đâu nghen, ở đây ai cũng biết tính từng đồng!',
      },
      {
        speaker: 'Anh Bảy Liều',
        text: 'Tuyến bến xe với khu Chợ Lớn đang đắt khách lắm, tranh sớm mới có ăn!',
      },
    ],
    winDialogue: [
      {
        speaker: 'Minh Sài Gòn',
        text: 'Chợ Lớn gật đầu rồi! Tiếp theo là đất ven sông Sài Gòn.',
      },
    ],
    loseDialogue: [
      {
        speaker: 'Cô Sáu Đất Vàng',
        text: 'Ở Chợ Lớn chậm một bước là người ta gom hết bến xe với khu N4 mất tiêu rồi đó!',
      },
    ],
  },

  c3_riverside: {
    id: 'c3_riverside',
    chapterNumber: 3,
    name: 'Bờ sông Sài Gòn',
    title: 'Chương 3: Dậy Sóng Bờ Sông',
    storySummary:
      'Khu đô thị Thảo Điền – Thủ Thiêm – Phú Mỹ Hưng sốt giá giữa mùa triều cường và tin mở Metro.',
    specialRuleName: 'Sốt đất ven sông',
    specialRuleDescription:
      'Mở Kỹ năng + Sự kiện thành phố (tắt Mưu kế). Sự kiện dày hơn mỗi 4 vòng (báo trước 1 vòng); tiền thuê nhóm N5, N6 tăng +20%.',
    winConditionSummary:
      'Đạt Tổng tài sản mục tiêu + sở hữu ít nhất 1 Cao ốc trong giới hạn vòng (hoặc loại hết đối thủ).',
    targetNetWorth: 5000,
    maxRounds: 85,
    targetWinRate: 0.31,
    winRequirement: {
      minHotels: 1,
    },
    opponents: [
      { skillId: 'anh_bay', personality: 'anh_bay', difficulty: 'hard' },
      { skillId: 'co_sau', personality: 'co_sau', difficulty: 'normal' },
      { skillId: 'chu_tu', personality: 'chu_tu', difficulty: 'normal' },
    ],
    rules: {
      startingCash: 1500,
      passGoBonusMultiplier: 1,
      buildCostMultiplier: 1,
      groupBuildCostMultipliers: {},
      rentMultiplier: 1,
      groupRentMultipliers: {
        N5: 1.2,
        N6: 1.2,
      },
      stationRentMultiplier: 1,
      utilityRentMultiplier: 1,
      taxMultiplier: 1,
      eventIntervalRounds: 4,
      skillsEnabled: true,
      eventsEnabled: true,
      tacticsEnabled: false,
    },
    introDialogue: [
      {
        speaker: 'Anh Bảy Liều',
        text: 'Đất ven sông mát rượi mà giá nóng hừng hực luôn! Xây được cao ốc ở đây mới gọi là chịu chơi.',
      },
      {
        speaker: 'Minh Sài Gòn',
        text: 'Sự kiện đổ về dồn dập nhưng mình canh đúng nhịp là lên cao ốc được ngay!',
      },
    ],
    winDialogue: [
      {
        speaker: 'Minh Sài Gòn',
        text: 'Cả dải ven sông đã có cao ốc của mình. Chỉ còn ải cuối cùng — Đại Chiến Trung Tâm!',
      },
    ],
    loseDialogue: [
      {
        speaker: 'Chú Tư Tính Toán',
        text: 'Sự kiện thành phố quay nhanh quá, lần sau giữ quỹ dự phòng dày hơn nghen.',
      },
    ],
  },

  c4_downtown: {
    id: 'c4_downtown',
    chapterNumber: 4,
    name: 'Trung tâm',
    title: 'Chương 4: Đại Chiến Trung Tâm',
    storySummary:
      'Đêm chung kết trên đại lộ Đồng Khởi – Nguyễn Huệ – Bến Thành tranh ngôi Trùm Phố trước 3 đại gia.',
    specialRuleName: 'Đất vàng Quận Nhất',
    specialRuleDescription:
      'Mở đủ Kỹ năng + Sự kiện + Thẻ mưu kế. Vốn đầu 1.600 tr, mỗi người có sẵn 1 Thẻ mưu kế; tiền thuê N7, N8 và 2 ô Thuế tăng +25%.',
    winConditionSummary:
      'Loại cả 3 đối thủ, hoặc đứng Hạng 1 với Tổng tài sản đạt mục tiêu khi hết giới hạn vòng.',
    targetNetWorth: 5500,
    maxRounds: 60,
    targetWinRate: 0.19,
    winRequirement: {
      requireRank1AtTimeout: true,
    },
    opponents: [
      { skillId: 'co_sau', personality: 'co_sau', difficulty: 'hard' },
      { skillId: 'chu_tu', personality: 'chu_tu', difficulty: 'hard' },
      { skillId: 'anh_bay', personality: 'anh_bay', difficulty: 'hard' },
    ],
    rules: {
      startingCash: 1600,
      passGoBonusMultiplier: 1,
      buildCostMultiplier: 1,
      groupBuildCostMultipliers: {},
      rentMultiplier: 1,
      groupRentMultipliers: {
        N7: 1.25,
        N8: 1.25,
      },
      stationRentMultiplier: 1,
      utilityRentMultiplier: 1,
      taxMultiplier: 1.25,
      startingTacticCards: 1,
      skillsEnabled: true,
      eventsEnabled: true,
      tacticsEnabled: true,
    },
    introDialogue: [
      {
        speaker: 'Cô Sáu Đất Vàng',
        text: 'Tới được tới đây là giỏi lắm rồi đó. Nhưng đất Đồng Khởi, Nguyễn Huệ không dễ nuốt đâu nghen!',
      },
      {
        speaker: 'Chú Tư Tính Toán',
        text: 'Thuế trung tâm nặng tay lắm, tính sai một nước là trắng tay liền.',
      },
    ],
    winDialogue: [
      {
        speaker: 'Minh Sài Gòn',
        text: 'Từ hẻm nhỏ ngoại thành tới đại lộ Nguyễn Huệ — mình chính thức là Trùm Phố Sài Gòn!',
      },
    ],
    loseDialogue: [
      {
        speaker: 'Anh Bảy Liều',
        text: 'Quận Nhất đúng là khốc liệt thiệt! Nghỉ xíu rồi quay lại phục thù đi!',
      },
    ],
  },
};
