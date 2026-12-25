export type PropertyGroupId = 'N1' | 'N2' | 'N3' | 'N4' | 'N5' | 'N6' | 'N7' | 'N8';

export interface PropertyGroupConfig {
  id: PropertyGroupId;
  name: string;
  color: string;
  price: number;
  housePrice: number;
  /** Tiền thuê: [đất trống, 1 nhà, 2 nhà, 3 nhà, 4 nhà, cao ốc] (triệu) */
  rents: readonly [number, number, number, number, number, number];
}

export const PROPERTY_GROUPS: Record<PropertyGroupId, PropertyGroupConfig> = {
  N1: {
    id: 'N1',
    name: 'Vùng ven xanh',
    color: '#9C6644',
    price: 60,
    housePrice: 50,
    rents: [4, 20, 60, 150, 280, 400],
  },
  N2: {
    id: 'N2',
    name: 'Cửa ngõ Tây Bắc',
    color: '#38BDF8',
    price: 100,
    housePrice: 50,
    rents: [8, 40, 100, 270, 400, 550],
  },
  N3: {
    id: 'N3',
    name: 'Khu sân bay',
    color: '#F472B6',
    price: 140,
    housePrice: 100,
    rents: [12, 55, 160, 450, 620, 750],
  },
  N4: {
    id: 'N4',
    name: 'Chợ Lớn',
    color: '#FB923C',
    price: 180,
    housePrice: 100,
    rents: [15, 70, 200, 550, 750, 950],
  },
  N5: {
    id: 'N5',
    name: 'Nội thành sôi động',
    color: '#EF4444',
    price: 220,
    housePrice: 150,
    rents: [20, 90, 260, 700, 880, 1050],
  },
  N6: {
    id: 'N6',
    name: 'Đô thị ven sông',
    color: '#EAB308',
    price: 260,
    housePrice: 150,
    rents: [24, 110, 330, 800, 980, 1150],
  },
  N7: {
    id: 'N7',
    name: 'Phố du lịch',
    color: '#22C55E',
    price: 300,
    housePrice: 200,
    rents: [28, 130, 390, 900, 1100, 1300],
  },
  N8: {
    id: 'N8',
    name: 'Trung tâm vàng',
    color: '#3B5BDB',
    price: 380,
    housePrice: 200,
    rents: [45, 200, 550, 1300, 1600, 1900],
  },
};
