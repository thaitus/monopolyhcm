import { PROPERTY_GROUPS, type PropertyGroupId } from './propertyGroups';
import { GAME_RULES } from './rules';

export type TileKind =
  | 'go'
  | 'property'
  | 'station'
  | 'utility'
  | 'chance'
  | 'fate'
  | 'tax'
  | 'jail'
  | 'parking'
  | 'go_to_jail';

export interface BaseTileConfig {
  index: number;
  name: string;
  kind: TileKind;
}

export interface PropertyTileConfig extends BaseTileConfig {
  kind: 'property';
  group: PropertyGroupId;
  price: number;
  housePrice: number;
  rents: readonly [number, number, number, number, number, number];
}

export interface StationTileConfig extends BaseTileConfig {
  kind: 'station';
  price: number;
}

export interface UtilityTileConfig extends BaseTileConfig {
  kind: 'utility';
  price: number;
}

export interface TaxTileConfig extends BaseTileConfig {
  kind: 'tax';
  amount: number;
}

export interface SimpleTileConfig extends BaseTileConfig {
  kind: 'go' | 'chance' | 'fate' | 'jail' | 'parking' | 'go_to_jail';
}

export type TileConfig =
  | PropertyTileConfig
  | StationTileConfig
  | UtilityTileConfig
  | TaxTileConfig
  | SimpleTileConfig;

function propertyTile(index: number, name: string, group: PropertyGroupId): PropertyTileConfig {
  const cfg = PROPERTY_GROUPS[group];
  return {
    index,
    name,
    kind: 'property',
    group,
    price: cfg.price,
    housePrice: cfg.housePrice,
    rents: cfg.rents,
  };
}

function stationTile(index: number, name: string): StationTileConfig {
  return {
    index,
    name,
    kind: 'station',
    price: GAME_RULES.stationPrice,
  };
}

function utilityTile(index: number, name: string): UtilityTileConfig {
  return {
    index,
    name,
    kind: 'utility',
    price: GAME_RULES.utilityPrice,
  };
}

export const BOARD_TILES: readonly TileConfig[] = [
  { index: 0, name: 'Xuất phát', kind: 'go' },
  propertyTile(1, 'Củ Chi', 'N1'),
  { index: 2, name: 'Khí vận', kind: 'fate' },
  propertyTile(3, 'Nhà Bè', 'N1'),
  { index: 4, name: 'Phí gửi xe', kind: 'tax', amount: 200 },
  stationTile(5, 'Bến xe Miền Đông'),
  propertyTile(6, 'Hóc Môn', 'N2'),
  { index: 7, name: 'Cơ hội', kind: 'chance' },
  propertyTile(8, 'Quận 12', 'N2'),
  propertyTile(9, 'Bình Tân', 'N2'),

  { index: 10, name: 'Thăm Trạm kẹt xe', kind: 'jail' },
  propertyTile(11, 'Gò Vấp', 'N3'),
  utilityTile(12, 'Điện lực'),
  propertyTile(13, 'Tân Bình', 'N3'),
  propertyTile(14, 'Tân Phú', 'N3'),
  stationTile(15, 'Bến xe Miền Tây'),
  propertyTile(16, 'Quận 8', 'N4'),
  { index: 17, name: 'Khí vận', kind: 'fate' },
  propertyTile(18, 'Quận 6', 'N4'),
  propertyTile(19, 'Chợ Lớn', 'N4'),

  { index: 20, name: 'Công viên Tao Đàn', kind: 'parking' },
  propertyTile(21, 'Bình Thạnh', 'N5'),
  { index: 22, name: 'Cơ hội', kind: 'chance' },
  propertyTile(23, 'Phú Nhuận', 'N5'),
  propertyTile(24, 'Quận 10', 'N5'),
  stationTile(25, 'Ga Sài Gòn'),
  propertyTile(26, 'Thảo Điền', 'N6'),
  propertyTile(27, 'Thủ Thiêm', 'N6'),
  utilityTile(28, 'Cấp nước'),
  propertyTile(29, 'Phú Mỹ Hưng', 'N6'),

  { index: 30, name: 'Đi vào Trạm kẹt xe', kind: 'go_to_jail' },
  propertyTile(31, 'Hồ Con Rùa', 'N7'),
  propertyTile(32, 'Bùi Viện', 'N7'),
  { index: 33, name: 'Khí vận', kind: 'fate' },
  propertyTile(34, 'Chợ Bến Thành', 'N7'),
  stationTile(35, 'Sân bay Tân Sơn Nhất'),
  { index: 36, name: 'Cơ hội', kind: 'chance' },
  propertyTile(37, 'Đồng Khởi', 'N8'),
  { index: 38, name: 'Thuế nhà giàu', kind: 'tax', amount: 100 },
  propertyTile(39, 'Nguyễn Huệ', 'N8'),
];
