export interface CharacterConfig {
  id: string;
  defaultName: string;
  roleTitle: string;
  /** Ký hiệu ngắn trên dấu chủ đất ở mép ngoài ô (tránh nhầm màu). */
  ownerMark: string;
  color: string;
  accentColor: string;
  hatColor: string;
  skinColor: string;
  tagline: string;
  avatarVariant: 'player' | 'co_sau' | 'chu_tu' | 'anh_bay';
}

export const DEFAULT_CHARACTERS: readonly CharacterConfig[] = [
  {
    id: 'player_main',
    defaultName: 'Minh Sài Gòn',
    roleTitle: 'Nhà đầu tư trẻ',
    ownerMark: 'M',
    color: '#0EA5E9',
    accentColor: '#E0F2FE',
    hatColor: '#F59E0B',
    skinColor: '#FCD5B5',
    tagline: 'Chậm mà chắc, gom phố đẹp!',
    avatarVariant: 'player',
  },
  {
    id: 'co_sau',
    defaultName: 'Cô Sáu Đất Vàng',
    roleTitle: 'Bà trùm gom nhóm',
    ownerMark: '6',
    color: '#EC4899',
    accentColor: '#FCE7F3',
    hatColor: '#FBBF24',
    skinColor: '#FDE0C8',
    tagline: 'Mấy lô đẹp để Cô Sáu hốt nha!',
    avatarVariant: 'co_sau',
  },
  {
    id: 'chu_tu',
    defaultName: 'Chú Tư Tính Toán',
    roleTitle: 'Bậc thầy giữ vốn',
    ownerMark: '4',
    color: '#10B981',
    accentColor: '#D1FAE5',
    hatColor: '#1E293B',
    skinColor: '#F5C6A5',
    tagline: 'Tính kỹ từng đồng, ăn chắc mặc bền.',
    avatarVariant: 'chu_tu',
  },
  {
    id: 'anh_bay',
    defaultName: 'Anh Bảy Liều',
    roleTitle: 'Tay chơi tất tay',
    ownerMark: '7',
    color: '#F97316',
    accentColor: '#FFEDD5',
    hatColor: '#DC2626',
    skinColor: '#F2BC94',
    tagline: 'Liều ăn nhiều, xây cao ốc liền tay!',
    avatarVariant: 'anh_bay',
  },
] as const;

export const BOARD_PALETTE = {
  skyTop: '#DCEEF8',
  skyBottom: '#DCEEF8',
  sunsetGlow: '#E8F4FA',
  boardFrame: '#2B2D42',
  boardBg: '#FFFFFF',
  boardInnerBg: '#F4FAF5',
  tileBg: '#FFFFFF',
  tileAltBg: '#FFFFFF',
  tileBorder: '#CBD5E1',
  goBg: '#ECFDF5',
  jailBg: '#F8FAFC',
  jailCellBg: '#FEE2E2',
  jailVisitBg: '#F1F5F9',
  parkingBg: '#F0F9FF',
  goToJailBg: '#FFF7ED',
  chanceBg: '#FFFBEB',
  fateBg: '#F5F3FF',
  taxBg: '#FEF2F2',
  stationBg: '#F8FAFC',
  utilityBg: '#F0F9FF',
  mortgagedOverlay: 'rgba(43, 45, 66, 0.45)',
} as const;
