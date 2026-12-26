export type CharacterSkillId = 'player_main' | 'co_sau' | 'chu_tu' | 'anh_bay';

export const SKILL_CHARACTER_IDS: readonly CharacterSkillId[] = [
  'player_main',
  'co_sau',
  'chu_tu',
  'anh_bay',
] as const;

export const SKILL_RULES = {
  cooldownRounds: 8,
} as const;

export interface CharacterSkillData {
  id: CharacterSkillId;
  characterName: string;
  passiveName: string;
  passiveDescription: string;
  activeName: string;
  activeDescription: string;
}

export const CHARACTER_SKILLS = {
  player_main: {
    id: 'player_main',
    characterName: 'Minh Sài Gòn',
    passiveName: 'Săn hẻm sớm',
    passiveDescription:
      'Qua Xuất phát nhận phiếu giảm 15% (tối đa 45 tr) cho 1 lần mua đất trống; hết hạn cuối vòng kế tiếp.',
    activeName: 'Bắt xe buýt nhanh',
    activeDescription:
      'Thay cho đổ xúc xắc, đi thẳng đến bến/ga/sân bay gần nhất phía trước (vẫn nhận +200 tr nếu qua Xuất phát).',
    buyDiscountRate: 0.15,
    buyDiscountMax: 45,
    voucherDurationRounds: 1,
  },
  co_sau: {
    id: 'co_sau',
    characterName: 'Cô Sáu Đất Vàng',
    passiveName: 'Mát tay gom lô',
    passiveDescription: 'Tiền thuê các ô thuộc nhóm màu đã sở hữu đủ tăng thêm +10%.',
    activeName: 'Chốt deal giá hời',
    activeDescription:
      'Khi quyết định mua đất trống, giảm 25% giá niêm yết ô đó (tối đa 80 tr) để mua ngay.',
    monopolyRentBonusRate: 0.1,
    buyDiscountRate: 0.25,
    buyDiscountMax: 80,
  },
  chu_tu: {
    id: 'chu_tu',
    characterName: 'Chú Tư Tính Toán',
    passiveName: 'Cân đối sổ sách',
    passiveDescription:
      'Miễn lãi 10% khi chuộc đất thế chấp, giảm 15% tiền thuế, giảm 10% tiền thuê phải trả ở bến/ga/sân bay và tiện ích.',
    activeName: 'Kiểm toán thu hồi',
    activeDescription:
      'Thu ngay +30 tr mỗi ô bến/ga/sân bay và tiện ích đang sở hữu (tối thiểu 60 tr, tối đa 180 tr).',
    waiveUnmortgageInterest: true,
    taxDiscountRate: 0.15,
    stationUtilityRentDiscountRate: 0.1,
    perStationUtilityCash: 30,
    minCash: 60,
    maxCash: 180,
  },
  anh_bay: {
    id: 'anh_bay',
    characterName: 'Anh Bảy Liều',
    passiveName: 'Đội thợ quen',
    passiveDescription:
      'Giảm 10% giá xây nhà/cao ốc (bán nhà vẫn hoàn 50% theo giá gốc chuẩn).',
    activeName: 'Tất tay một phen',
    activeDescription:
      'Đang kẹt xe: thoát kẹt miễn phí. Ngoài kẹt xe: nhận +1 lượt đổ xúc xắc thưởng trong lượt này.',
    buildDiscountRate: 0.1,
  },
} as const;
