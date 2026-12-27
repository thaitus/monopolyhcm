import type { PropertyGroupId } from './propertyGroups';

export type CityEventId =
  | 'flood'
  | 'land_fever'
  | 'metro_open'
  | 'flower_festival'
  | 'tourism_boom'
  | 'night_market';

export const EVENT_RULES = {
  /** Cứ mỗi 5 vòng có 1 sự kiện thành phố (vòng 5, 10, 15, ...). */
  intervalRounds: 5,
  /** Mỗi sự kiện kéo dài đúng 2 vòng (ví dụ 5–6, 10–11, ...). */
  durationRounds: 2,
  /** Báo trước 1 vòng trước khi sự kiện diễn ra (ví dụ vòng 4 báo cho vòng 5). */
  warningRoundsAhead: 1,
} as const;

export interface CityEventConfig {
  id: CityEventId;
  name: string;
  icon: string;
  /** Mô tả ngắn gọn ảnh hưởng để hiện trên banner & log */
  effectSummary: string;
  /** Mô tả chi tiết hơn cho tooltip/log */
  description: string;
  /** true nếu sự kiện cần chọn ngẫu nhiên 1 nhóm đất N1–N8 bằng PRNG */
  needsTargetGroup?: boolean;
  /** Các nhóm màu bị ảnh hưởng cố định (nếu có) */
  targetGroups?: readonly PropertyGroupId[];
  /** Hệ số nhân tiền thuê (ví dụ 0.5, 1.5, 2.0) */
  rentMultiplier?: number;
  /** Áp dụng nhân tiền thuê cho tất cả bến/ga/sân bay */
  affectsStations?: boolean;
  /** Hệ số nhân giá xây nhà/cao ốc (ví dụ 1.3) */
  buildCostMultiplier?: number;
  /** Tỉ lệ giảm giá mua đất trống mới (ví dụ 0.15) */
  buyDiscountRate?: number;
  /** Trần giảm giá mua đất trống (triệu) */
  buyDiscountMax?: number;
}

export const CITY_EVENT_IDS: readonly CityEventId[] = [
  'flood',
  'land_fever',
  'metro_open',
  'flower_festival',
  'tourism_boom',
  'night_market',
] as const;

export const CITY_EVENTS: Record<CityEventId, CityEventConfig> = {
  flood: {
    id: 'flood',
    name: 'Ngập đường',
    icon: '🌧️',
    effectSummary: 'Nhóm đất bị ngập giảm 50% tiền thuê',
    description: 'Triều cường và mưa chiều gây ngập cục bộ, tiền thuê nhóm đất chịu ảnh hưởng giảm 50%.',
    needsTargetGroup: true,
    rentMultiplier: 0.5,
  },
  land_fever: {
    id: 'land_fever',
    name: 'Sốt đất',
    icon: '🏗️',
    effectSummary: 'Giá xây nhà & cao ốc tăng +30%',
    description: 'Vật liệu và nhân công khan hiếm, chi phí xây dựng tăng 30% (giá bán nhà vẫn tính 50% gốc).',
    buildCostMultiplier: 1.3,
  },
  metro_open: {
    id: 'metro_open',
    name: 'Mở tuyến Metro',
    icon: '🚇',
    effectSummary: 'Tiền thuê bến xe, ga & sân bay ×2',
    description: 'Hạ tầng giao thông kết nối đồng bộ, lượng khách tăng vọt khiến tiền thuê bến/ga/sân bay nhân đôi.',
    affectsStations: true,
    rentMultiplier: 2,
  },
  flower_festival: {
    id: 'flower_festival',
    name: 'Lễ hội đường hoa',
    icon: '🌸',
    effectSummary: 'Khu trung tâm (N7, N8) tăng +50% tiền thuê',
    description: 'Dòng người đổ về phố đi bộ và khu trung tâm, tiền thuê nhóm N7 và N8 tăng thêm 50%.',
    targetGroups: ['N7', 'N8'],
    rentMultiplier: 1.5,
  },
  tourism_boom: {
    id: 'tourism_boom',
    name: 'Cao điểm du lịch',
    icon: '🎉',
    effectSummary: 'Nội thành & ven sông (N5, N6) tăng +35% tiền thuê',
    description: 'Khách du lịch lưu trú đông đúc, tiền thuê nhóm N5 và N6 tăng thêm 35%.',
    targetGroups: ['N5', 'N6'],
    rentMultiplier: 1.35,
  },
  night_market: {
    id: 'night_market',
    name: 'Khuyến mãi phố đêm',
    icon: '🏮',
    effectSummary: 'Mua đất trống giảm 15% (tối đa 50 tr)',
    description: 'Thành phố kích cầu giao thương, người chơi mua đất trống được giảm 15% (tối đa 50 triệu).',
    buyDiscountRate: 0.15,
    buyDiscountMax: 50,
  },
};
