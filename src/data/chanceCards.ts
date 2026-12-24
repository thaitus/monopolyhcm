export type DeckType = 'chance' | 'fate';

export type CardEffect =
  | { type: 'move_to'; tileIndex: number; awardPassGo: boolean }
  | { type: 'move_relative'; delta: number }
  | { type: 'nearest_station'; rentMultiplier: number }
  | { type: 'nearest_utility'; rentMultiplier: number }
  | { type: 'gain_cash'; amount: number }
  | { type: 'pay_cash'; amount: number }
  | { type: 'pay_each_player'; amount: number }
  | { type: 'collect_from_each_player'; amount: number }
  | { type: 'repairs'; perHouse: number; perHotel: number }
  | { type: 'go_to_jail' }
  | { type: 'jail_free_card' };

export interface CardConfig {
  id: string;
  deck: DeckType;
  title: string;
  description: string;
  effect: CardEffect;
}

export const CHANCE_CARDS: readonly CardConfig[] = [
  {
    id: 'chance_01',
    deck: 'chance',
    title: 'Đón bình minh bến sông',
    description: 'Di chuyển thẳng về Xuất phát và nhận 200 triệu.',
    effect: { type: 'move_to', tileIndex: 0, awardPassGo: true },
  },
  {
    id: 'chance_02',
    deck: 'chance',
    title: 'Dạo phố đi bộ tối cuối tuần',
    description: 'Tiến thẳng đến Nguyễn Huệ.',
    effect: { type: 'move_to', tileIndex: 39, awardPassGo: true },
  },
  {
    id: 'chance_03',
    deck: 'chance',
    title: 'Săn đặc sản Chợ Bến Thành',
    description: 'Tiến đến Chợ Bến Thành. Nếu đi qua Xuất phát, nhận 200 triệu.',
    effect: { type: 'move_to', tileIndex: 34, awardPassGo: true },
  },
  {
    id: 'chance_04',
    deck: 'chance',
    title: 'Hẹn bạn uống trà đá Gò Vấp',
    description: 'Tiến đến Gò Vấp. Nếu đi qua Xuất phát, nhận 200 triệu.',
    effect: { type: 'move_to', tileIndex: 11, awardPassGo: true },
  },
  {
    id: 'chance_05',
    deck: 'chance',
    title: 'Chạy sô liên tỉnh',
    description: 'Đi đến bến, ga hoặc sân bay gần nhất. Nếu có chủ, trả gấp đôi tiền thuê.',
    effect: { type: 'nearest_station', rentMultiplier: 2 },
  },
  {
    id: 'chance_06',
    deck: 'chance',
    title: 'Đi chuyến xe buýt nhanh',
    description: 'Đi đến bến, ga hoặc sân bay gần nhất. Trả tiền thuê bình thường nếu có chủ.',
    effect: { type: 'nearest_station', rentMultiplier: 1 },
  },
  {
    id: 'chance_07',
    deck: 'chance',
    title: 'Kiểm tra đồng hồ điện nước',
    description: 'Đi đến Điện lực hoặc Cấp nước gần nhất. Nếu có chủ, đổ 2 xúc xắc và trả × 10.',
    effect: { type: 'nearest_utility', rentMultiplier: 10 },
  },
  {
    id: 'chance_08',
    deck: 'chance',
    title: 'Gặp hẻm cụt đang sửa cống',
    description: 'Quay ngược xe lại 3 bước.',
    effect: { type: 'move_relative', delta: -3 },
  },
  {
    id: 'chance_09',
    deck: 'chance',
    title: 'Xe bánh mì bán cháy hàng',
    description: 'Buổi sáng đông khách bất ngờ, nhận 50 triệu từ ngân hàng.',
    effect: { type: 'gain_cash', amount: 50 },
  },
  {
    id: 'chance_10',
    deck: 'chance',
    title: 'Cà phê sữa đá lên xu hướng',
    description: 'Quán vỉa hè được giới trẻ rủ nhau check-in, nhận 150 triệu.',
    effect: { type: 'gain_cash', amount: 150 },
  },
  {
    id: 'chance_11',
    deck: 'chance',
    title: 'Kẹt cứng ngã tư giờ tan tầm',
    description: 'Đi thẳng vào Trạm kẹt xe. Không qua Xuất phát, không nhận 200 triệu.',
    effect: { type: 'go_to_jail' },
  },
  {
    id: 'chance_12',
    deck: 'chance',
    title: 'Hẻm tắt quen thuộc',
    description: 'Giữ thẻ này để thoát khỏi Trạm kẹt xe miễn phí bất cứ lúc nào.',
    effect: { type: 'jail_free_card' },
  },
  {
    id: 'chance_13',
    deck: 'chance',
    title: 'Gia cố mái tôn mùa mưa',
    description: 'Trả 25 triệu cho mỗi nhà và 100 triệu cho mỗi cao ốc bạn sở hữu.',
    effect: { type: 'repairs', perHouse: 25, perHotel: 100 },
  },
  {
    id: 'chance_14',
    deck: 'chance',
    title: 'Nộp phạt đi lấn làn',
    description: 'Vội quá lỡ lấn vạch giờ cao điểm, trả ngân hàng 15 triệu.',
    effect: { type: 'pay_cash', amount: 15 },
  },
  {
    id: 'chance_15',
    deck: 'chance',
    title: 'Khao hội bạn chầu ốc vỉa hè',
    description: 'Trả mỗi người chơi khác 50 triệu.',
    effect: { type: 'pay_each_player', amount: 50 },
  },
  {
    id: 'chance_16',
    deck: 'chance',
    title: 'Đón hàng ở Bến xe Miền Đông',
    description: 'Di chuyển đến Bến xe Miền Đông. Nếu đi qua Xuất phát, nhận 200 triệu.',
    effect: { type: 'move_to', tileIndex: 5, awardPassGo: true },
  },
];
