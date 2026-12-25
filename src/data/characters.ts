export interface CharacterConfig {
  id: string;
  defaultName: string;
  roleTitle: string;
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
    color: '#F97316',
    accentColor: '#FFEDD5',
    hatColor: '#DC2626',
    skinColor: '#F2BC94',
    tagline: 'Liều ăn nhiều, xây cao ốc liền tay!',
    avatarVariant: 'anh_bay',
  },
] as const;

export const BOARD_PALETTE = {
  skyTop: '#7DD3FC',
  skyBottom: '#FEF3C7',
  sunsetGlow: '#FDE68A',
  boardFrame: '#1E293B',
  boardBg: '#FFFBEB',
  boardInnerBg: '#ECFDF5',
  tileBg: '#FFFFFF',
  tileAltBg: '#FFFDF5',
  tileBorder: '#CBD5E1',
  goBg: '#DCFCE7',
  jailBg: '#FEE2E2',
  parkingBg: '#E0F2FE',
  goToJailBg: '#FFEDD5',
  chanceBg: '#FEF3C7',
  fateBg: '#EDE9FE',
  taxBg: '#FFE4E6',
  stationBg: '#F1F5F9',
  utilityBg: '#E0F2FE',
  mortgagedOverlay: 'rgba(15, 23, 42, 0.55)',
} as const;
