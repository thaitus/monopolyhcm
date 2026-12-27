export type AiPersonalityId = 'co_sau' | 'chu_tu' | 'anh_bay';

export type AiDifficulty = 'easy' | 'normal' | 'hard';

export type AiExpression = 'neutral' | 'happy' | 'smug' | 'worried' | 'angry' | 'excited';

export type AiDialogueTrigger =
  | 'roll'
  | 'buy'
  | 'decline'
  | 'auction_bid'
  | 'auction_win'
  | 'build'
  | 'mortgage'
  | 'rent_paid'
  | 'rent_received'
  | 'jail_stay'
  | 'jail_leave'
  | 'trade_propose'
  | 'trade_accept'
  | 'trade_reject'
  | 'skill'
  | 'bankrupt'
  | 'win';

export interface AiPersonalityProfile {
  id: AiPersonalityId;
  displayName: string;
  /** Hệ số ưu tiên nhóm màu thường */
  propertyWeight: number;
  /** Hệ số ưu tiên bến xe, ga, sân bay */
  stationWeight: number;
  /** Hệ số ưu tiên điện lực, cấp nước */
  utilityWeight: number;
  /** Hệ số cộng thêm khi sắp đủ nhóm màu */
  monopolyCompletionWeight: number;
  /** Hệ số cộng thêm khi chặn đối thủ đủ nhóm màu */
  opponentBlockWeight: number;
  /** Hệ số trả giá tối đa so với định giá khi đấu giá */
  auctionAggression: number;
  /** Ngưỡng lời/lỗ tối thiểu để mua trực tiếp (tỉ lệ so với giá niêm yết) */
  buyValueRatio: number;
  /** Hệ số quỹ dự phòng cơ bản */
  reserveMultiplier: number;
  /** Tiền mặt dự phòng tối thiểu (triệu) */
  baseReserveCash: number;
  /** Tiền mặt giữ lại sau khi xây nhà (triệu) */
  buildReserveCash: number;
  /** Có sẵn sàng thế chấp đất lẻ không thuộc nhóm đủ để lấy tiền xây nhà không */
  allowMortgageToBuild: boolean;
  /** Giá trị lợi nhuận ròng tối thiểu để đồng ý giao dịch (tỉ lệ % của tổng tài sản trao đổi) */
  tradeAcceptThreshold: number;
  /** Mức độ ép giá khi tự đề nghị giao dịch (>1 nghĩa là đòi lời nhiều hơn) */
  tradeOfferGreed: number;
  /** Số lượt tối đa chấp nhận ở lại Trạm kẹt xe khi bàn cờ nguy hiểm */
  preferredJailStayDangerRent: number;
}

export interface AiDifficultyConfig {
  id: AiDifficulty;
  label: string;
  /** Biên độ nhiễu định giá (±tỉ lệ), giúp mức Dễ đánh thiếu ổn định hơn */
  valuationNoise: number;
  /** Hệ số áp dụng logic chặn đối thủ */
  blockAwareness: number;
  /** Hệ số áp dụng tính tiền thuê nguy hiểm phía trước */
  dangerLookaheadWeight: number;
  /** Xác suất (0..1) cân nhắc đề nghị đổi đất trong một lượt */
  tradeProposalChance: number;
  /** Cho phép chiến thuật ở lại Trạm kẹt xe cuối ván */
  useStrategicJail: boolean;
  /** Số bước phía trước tối đa để dò tiền thuê nguy hiểm */
  lookaheadSteps: number;
  /** Độ trễ suy nghĩ trên giao diện (ms) */
  uiDelayMs: number;
}

export const AI_PERSONALITY_IDS: readonly AiPersonalityId[] = [
  'co_sau',
  'chu_tu',
  'anh_bay',
] as const;

export const AI_PROFILES: Record<AiPersonalityId, AiPersonalityProfile> = {
  co_sau: {
    id: 'co_sau',
    displayName: 'Cô Sáu Đất Vàng',
    propertyWeight: 1.05,
    stationWeight: 0.94,
    utilityWeight: 0.86,
    monopolyCompletionWeight: 1.48,
    opponentBlockWeight: 1.24,
    auctionAggression: 1.18,
    buyValueRatio: 0.80,
    reserveMultiplier: 0.96,
    baseReserveCash: 165,
    buildReserveCash: 175,
    allowMortgageToBuild: false,
    tradeAcceptThreshold: 1.05,
    tradeOfferGreed: 1.10,
    preferredJailStayDangerRent: 320,
  },
  chu_tu: {
    id: 'chu_tu',
    displayName: 'Chú Tư Tính Toán',
    propertyWeight: 1.02,
    stationWeight: 1.26,
    utilityWeight: 1.16,
    monopolyCompletionWeight: 1.32,
    opponentBlockWeight: 1.28,
    auctionAggression: 1.12,
    buyValueRatio: 0.72,
    reserveMultiplier: 1.08,
    baseReserveCash: 195,
    buildReserveCash: 205,
    allowMortgageToBuild: false,
    tradeAcceptThreshold: 1.09,
    tradeOfferGreed: 1.14,
    preferredJailStayDangerRent: 240,
  },
  anh_bay: {
    id: 'anh_bay',
    displayName: 'Anh Bảy Liều',
    propertyWeight: 1.03,
    stationWeight: 1.02,
    utilityWeight: 0.88,
    monopolyCompletionWeight: 1.24,
    opponentBlockWeight: 1.02,
    auctionAggression: 1.14,
    buyValueRatio: 0.76,
    reserveMultiplier: 0.70,
    baseReserveCash: 110,
    buildReserveCash: 95,
    allowMortgageToBuild: true,
    tradeAcceptThreshold: 0.98,
    tradeOfferGreed: 1.04,
    preferredJailStayDangerRent: 460,
  },
};

export const AI_DIFFICULTIES: Record<AiDifficulty, AiDifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Dễ',
    valuationNoise: 0.55,
    blockAwareness: 0.0,
    dangerLookaheadWeight: 0.15,
    tradeProposalChance: 0.04,
    useStrategicJail: false,
    lookaheadSteps: 4,
    uiDelayMs: 650,
  },
  normal: {
    id: 'normal',
    label: 'Thường',
    valuationNoise: 0.24,
    blockAwareness: 0.50,
    dangerLookaheadWeight: 0.55,
    tradeProposalChance: 0.20,
    useStrategicJail: true,
    lookaheadSteps: 8,
    uiDelayMs: 520,
  },
  hard: {
    id: 'hard',
    label: 'Khó',
    valuationNoise: 0.0,
    blockAwareness: 1.05,
    dangerLookaheadWeight: 0.25,
    tradeProposalChance: 0.70,
    useStrategicJail: true,
    lookaheadSteps: 12,
    uiDelayMs: 420,
  },
};

/**
 * Xác suất tương đối (tổng ~100%) dừng tại từng ô trên bàn cờ 40 ô
 * (tính sẵn từ phân phối 2 xúc xắc + ô 30 về Trạm kẹt xe ô 10 + thẻ Cơ hội/Khí vận).
 * Dùng cho định giá tài sản, không đọc thẻ úp hay RNG ván đấu.
 */
export const TILE_LANDING_PROBABILITIES: readonly number[] = [
  0.0309, // 0  Xuất phát
  0.0213, // 1  Củ Chi
  0.0188, // 2  Khí vận
  0.0216, // 3  Nhà Bè
  0.0233, // 4  Phí gửi xe
  0.0297, // 5  Bến xe Miền Đông
  0.0226, // 6  Hóc Môn
  0.0086, // 7  Cơ hội
  0.0232, // 8  Quận 12
  0.0230, // 9  Bình Tân
  0.0589, // 10 Trạm kẹt xe (gồm cả ghé thăm)
  0.0270, // 11 Gò Vấp
  0.0260, // 12 Điện lực
  0.0237, // 13 Tân Bình
  0.0246, // 14 Tân Phú
  0.0289, // 15 Bến xe Miền Tây
  0.0279, // 16 Quận 8
  0.0236, // 17 Khí vận
  0.0293, // 18 Quận 6
  0.0309, // 19 Chợ Lớn
  0.0288, // 20 Công viên Tao Đàn
  0.0283, // 21 Bình Thạnh
  0.0104, // 22 Cơ hội
  0.0273, // 23 Phú Nhuận
  0.0318, // 24 Quận 10
  0.0306, // 25 Ga Sài Gòn
  0.0270, // 26 Thảo Điền
  0.0268, // 27 Thủ Thiêm
  0.0281, // 28 Cấp nước
  0.0258, // 29 Phú Mỹ Hưng
  0.0000, // 30 Đi vào Trạm kẹt xe (chuyển ngay về ô 10)
  0.0268, // 31 Hồ Con Rùa
  0.0262, // 32 Bùi Viện
  0.0230, // 33 Khí vận
  0.0250, // 34 Chợ Bến Thành
  0.0243, // 35 Sân bay Tân Sơn Nhất
  0.0086, // 36 Cơ hội
  0.0218, // 37 Đồng Khởi
  0.0217, // 38 Thuế nhà giàu
  0.0263, // 39 Nguyễn Huệ
];

/**
 * Tham số cân bằng chung cho mô hình định giá & hành vi AI.
 */
export const AI_TUNING = {
  expectedRollsPerTurn: 1.18,
  /** Số vòng hoàn vốn mục tiêu để quy đổi ROI thành giá trị */
  targetPaybackRounds: 16,
  /** Hệ số thưởng khi có thể hoàn tất nhóm màu ngay lập tức */
  completeMonopolyBonus: 0.75,
  /** Hệ số thưởng khi đã giữ 1 ô trong nhóm (2 ô hoặc 3 ô) */
  partialGroupBonusPerOwned: 0.22,
  /** Hệ số thưởng khi chặn đối thủ hoàn tất nhóm màu */
  blockOpponentMonopolyBonus: 0.48,
  /** Điểm thưởng khi chặn đối thủ gom đủ bến xe (đã có ≥2 trạm) */
  blockOpponentStationBonus: 0.2,
  /** Giá trị quy đổi cho mỗi thẻ thoát kẹt xe khi định giá giao dịch (triệu) */
  jailFreeCardValue: 55,
  /** Số lần đề nghị giao dịch tối đa mỗi lượt của một AI */
  maxTradeProposalsPerTurn: 1,
  /** Số hành động quản lý tài sản tối đa mỗi lượt để tránh vòng lặp */
  maxManagementActionsPerTurn: 18,
  /** Hệ số an toàn khi dùng tiền mặt xây nhà (chỉ xây nếu còn >= reserve) */
  unmortgageBufferRatio: 1.15,
  /** Tỉ lệ phạt khi bán/thế chấp đất thuộc nhóm đang gom */
  breakGroupPenalty: 1.4,
  /** Hệ số cân bằng định giá tối đa trong đấu giá (tránh trả lố vô lý) */
  auctionHardCapMultiplier: 2.35,
  /** Ngưỡng tối đa số vòng cho chế độ mô phỏng cân bằng (theo quyết định đã chốt) */
  simulationMaxRounds: 500,
  /** Số bước tối đa mỗi ván mô phỏng để chống lặp vô hạn */
  simulationMaxStepsPerGame: 25000,
  /** Giới hạn giá trị hợp lý của 1 giao dịch để tính ngưỡng lời */
  minTradeBaseValue: 40,
  /** Bước tăng giá đấu khi AI chủ động đẩy giá */
  auctionStepMin: 5,
  auctionStepMax: 25,
  /** Ưu tiên trả tiền/thẻ ra khỏi Trạm kẹt xe khi còn nhiều ô trống (>= tỉ lệ này) */
  earlyGameUnownedRatio: 0.35,
} as const;

export interface AiDialogueLine {
  text: string;
  expression: AiExpression;
}

export const AI_DIALOGUES: Record<AiPersonalityId, Record<AiDialogueTrigger, readonly AiDialogueLine[]>> = {
  co_sau: {
    roll: [
      { text: 'Lắc nhẹ tay thôi, coi vô lô đẹp hông nè!', expression: 'happy' },
      { text: 'Trời thương cho Cô Sáu ra số ngon nha!', expression: 'excited' },
      { text: 'Đi dạo Sài Gòn coi có mảnh nào ưng hông!', expression: 'neutral' },
    ],
    buy: [
      { text: 'Đất đẹp vầy hông hốt là uổng lắm à nha!', expression: 'happy' },
      { text: 'Chốt liền tay! Thêm một sổ hồng về tủ!', expression: 'smug' },
      { text: 'Lô này phong thủy tốt quá trời đất!', expression: 'excited' },
    ],
    decline: [
      { text: 'Chỗ này chưa hợp gu Cô Sáu, nhường mấy đứa nha.', expression: 'neutral' },
      { text: 'Đem ra đấu giá coi ai máu hơn nè!', expression: 'smug' },
    ],
    auction_bid: [
      { text: 'Mấy đồng bạc lẻ, Cô Sáu theo tới bến!', expression: 'smug' },
      { text: 'Thêm chút xíu nữa, lô này phải về tay Cô!', expression: 'excited' },
    ],
    auction_win: [
      { text: 'Hốt gọn nha cưng! Đủ bộ là tới công chuyện liền!', expression: 'excited' },
      { text: 'Thắng đấu giá ngọt xớt luôn nè!', expression: 'happy' },
    ],
    build: [
      { text: 'Dựng nhà lên cho phố xá xôm tụ coi nào!', expression: 'happy' },
      { text: 'Khách vô đây ở rồi là khỏi muốn về luôn!', expression: 'smug' },
    ],
    mortgage: [
      { text: 'Kẹt chút đỉnh thôi, cầm đỡ rồi mai chuộc lại liền.', expression: 'worried' },
      { text: 'Xoay vốn một bữa, hông sao đâu hà!', expression: 'neutral' },
    ],
    rent_paid: [
      { text: 'Trời đất ơi, tiền thuê gì chát quá vậy nè!', expression: 'worried' },
      { text: 'Thôi trả nè, lần sau ghé đất Cô Sáu biết tay!', expression: 'angry' },
    ],
    rent_received: [
      { text: 'Cảm ơn cưng nha, mở hàng mát tay ghê!', expression: 'happy' },
      { text: 'Thu tiền đều đều vầy mới sướng chứ!', expression: 'smug' },
    ],
    jail_stay: [
      { text: 'Ngoài đường kẹt quá, Cô ngồi đây uống trà đá đỡ.', expression: 'smug' },
    ],
    jail_leave: [
      { text: 'Thông đường rồi, ra gom đất tiếp thôi!', expression: 'happy' },
    ],
    trade_propose: [
      { text: 'Ê thương lượng chút nè, đôi bên cùng có lợi nha!', expression: 'happy' },
    ],
    trade_accept: [
      { text: 'Ô kê chốt kèo! Làm ăn dễ thương quá chừng!', expression: 'excited' },
    ],
    trade_reject: [
      { text: 'Giá này hông tới đâu cưng ơi, Cô Sáu hông bán rẻ đâu!', expression: 'smug' },
    ],
    skill: [
      { text: 'Chiêu chốt deal ra tay! Giảm giá ngon ơ!', expression: 'excited' },
    ],
    bankrupt: [
      { text: 'Ui da, hết vốn rồi... Cô Sáu xin rút lui nha mấy đứa!', expression: 'worried' },
    ],
    win: [
      { text: 'Đã nói rồi mà, cả cái Sài Gòn này lọt vô sổ đỏ của Cô Sáu!', expression: 'excited' },
    ],
  },
  chu_tu: {
    roll: [
      { text: 'Tính xác suất rồi, nước này ổn.', expression: 'neutral' },
      { text: 'Đổ từ tốn thôi, hông vội đâu.', expression: 'neutral' },
      { text: 'Coi thử hôm nay vận số có đi đúng bảng tính hông.', expression: 'smug' },
    ],
    buy: [
      { text: 'Giá hợp lý, hoàn vốn nhanh. Chú Tư lấy.', expression: 'happy' },
      { text: 'Món hời đây rồi, đầu tư liền tay.', expression: 'smug' },
      { text: 'Bến bãi tiện ích là dòng tiền chắc cú nhất!', expression: 'happy' },
    ],
    decline: [
      { text: 'Giá cao quá so với lợi nhuận. Chú bỏ qua.', expression: 'neutral' },
      { text: 'Giữ tiền mặt phòng thân vẫn khôn hơn.', expression: 'smug' },
    ],
    auction_bid: [
      { text: 'Chú trả đúng giá trị thực thôi, hông hơn một đồng.', expression: 'neutral' },
      { text: 'Còn lời là còn theo.', expression: 'smug' },
    ],
    auction_win: [
      { text: 'Mua được dưới giá niêm yết, quá chuẩn bài!', expression: 'happy' },
      { text: 'Bình tĩnh mà thắng, đỡ tốn biết bao nhiêu tiền.', expression: 'smug' },
    ],
    build: [
      { text: 'Xây đúng lúc quỹ dự phòng an toàn.', expression: 'happy' },
      { text: 'Tăng dòng tiền thụ động một cách bài bản.', expression: 'smug' },
    ],
    mortgage: [
      { text: 'Cơ cấu lại nợ thôi, vẫn trong tầm kiểm soát.', expression: 'worried' },
      { text: 'Chút xíu nữa chuộc lại, tính cả lãi 10% rồi.', expression: 'neutral' },
    ],
    rent_paid: [
      { text: 'Chi phí ngoài dự kiến... phải cập nhật lại bảng tính.', expression: 'worried' },
      { text: 'Hơi xót đó, nhưng vẫn còn quỹ dự phòng!', expression: 'neutral' },
    ],
    rent_received: [
      { text: 'Đúng như dự đoán, tiền chảy về túi.', expression: 'smug' },
      { text: 'Cảm ơn nhé, làm ăn sòng phẳng vậy là tốt.', expression: 'happy' },
    ],
    jail_stay: [
      { text: 'Đứng yên lúc này là nước đi tối ưu nhất.', expression: 'smug' },
    ],
    jail_leave: [
      { text: 'Thời cơ thuận lợi rồi, xuất phát thôi.', expression: 'neutral' },
    ],
    trade_propose: [
      { text: 'Chú có phương án trao đổi khá hợp lý cho cháu đây.', expression: 'smug' },
    ],
    trade_accept: [
      { text: 'Kèo này có lời, Chú Tư đồng ý.', expression: 'happy' },
    ],
    trade_reject: [
      { text: 'Lỗ ròng rồi, Chú Tư không ký đâu.', expression: 'angry' },
    ],
    skill: [
      { text: 'Kiểm toán đúng kỳ, tiền cổ tức về đều!', expression: 'happy' },
    ],
    bankrupt: [
      { text: 'Sai số lớn quá... lần sau Chú Tư sẽ tính kỹ hơn.', expression: 'worried' },
    ],
    win: [
      { text: 'Ăn chắc mặc bền, tính kỹ từng đồng là thắng thôi!', expression: 'excited' },
    ],
  },
  anh_bay: {
    roll: [
      { text: 'Tới luôn bác tài ơi, sợ gì mưa rơi!', expression: 'excited' },
      { text: 'Xóc mạnh vô! Hôm nay Anh Bảy đỏ lắm!', expression: 'happy' },
      { text: 'Ra đôi coi! Chạy một mạch phá đảo Sài Gòn!', expression: 'excited' },
    ],
    buy: [
      { text: 'Chơi tới đi! Tiền để nằm im làm gì!', expression: 'excited' },
      { text: 'Múc liền! Có đất mới có cơ hội giàu to!', expression: 'happy' },
      { text: 'Liều ăn nhiều, chốt đơn hông cần đắn đo!', expression: 'smug' },
    ],
    decline: [
      { text: 'Hôm nay để dành đạn cho kèo bự hơn!', expression: 'neutral' },
      { text: 'Đấu giá đi, coi ai dám tất tay với Bảy!', expression: 'smug' },
    ],
    auction_bid: [
      { text: 'Chơi lớn luôn! Ai sợ thì về nhà ngủ!', expression: 'excited' },
      { text: 'Tăng giá nè, máu lên rồi nha!', expression: 'smug' },
    ],
    auction_win: [
      { text: 'Đỉnh quá xá! Càng liều càng trúng lớn!', expression: 'excited' },
      { text: 'Sân chơi này là của Anh Bảy nha mấy chế!', expression: 'happy' },
    ],
    build: [
      { text: 'Xây thần tốc! Lên cao ốc cho chói mắt chơi!', expression: 'excited' },
      { text: 'Có tiền là đúc bê tông liền, đợi gì nữa!', expression: 'happy' },
    ],
    mortgage: [
      { text: 'Cầm tạm mấy lô lẻ lấy vốn đập nhà bự mới đã!', expression: 'smug' },
      { text: 'Đòn bẩy tài chính xíu thôi, dân chơi sợ gì!', expression: 'happy' },
    ],
    rent_paid: [
      { text: 'Ái chà! Đau ví quá nhưng vẫn cười tươi nha!', expression: 'worried' },
      { text: 'Chấp nhận thương đau, lượt sau gỡ lại gấp đôi!', expression: 'angry' },
    ],
    rent_received: [
      { text: 'Đếm tiền mỏi tay luôn nè! Quá đã!', expression: 'excited' },
      { text: 'Đầu tư mạo hiểm là phải thu về vầy chứ!', expression: 'happy' },
    ],
    jail_stay: [
      { text: 'Kẹt xe dữ quá, nghỉ ngơi lấy sức bứt tốc sau!', expression: 'neutral' },
    ],
    jail_leave: [
      { text: 'Đường thông rồi, vít ga chạy lẹ thôi!', expression: 'excited' },
    ],
    trade_propose: [
      { text: 'Chơi một kèo giao lưu cho sôi nổi nào bồ!', expression: 'happy' },
    ],
    trade_accept: [
      { text: 'Chốt lẹ luôn! Đời được mấy khi chần chừ!', expression: 'excited' },
    ],
    trade_reject: [
      { text: 'Kèo này hông đủ phê, Anh Bảy xin kiếu nha!', expression: 'angry' },
    ],
    skill: [
      { text: 'Tất tay luôn! Tới công chuyện với Anh Bảy!', expression: 'excited' },
    ],
    bankrupt: [
      { text: 'Cháy túi thật rồi! Hẹn kèo sau phục thù nha!', expression: 'worried' },
    ],
    win: [
      { text: 'Liều ăn nhiều là có thật nha bà con ơi!', expression: 'excited' },
    ],
  },
};

export const MINH_DIALOGUES: Record<AiDialogueTrigger, readonly AiDialogueLine[]> = {
  roll: [
    { text: 'Đổ phát coi vận đỏ ghé hẻm nào nè!', expression: 'happy' },
    { text: 'Ra số đẹp để săn đất sớm thôi!', expression: 'excited' },
  ],
  buy: [
    { text: 'Chốt lẹ mảnh này, tiềm năng quá trời!', expression: 'happy' },
    { text: 'Thêm sổ hồng mới cho Minh Sài Gòn!', expression: 'smug' },
  ],
  decline: [
    { text: 'Minh bỏ qua lô này, giữ vốn đi tiếp.', expression: 'neutral' },
  ],
  auction_bid: [
    { text: 'Minh theo giá này luôn!', expression: 'smug' },
    { text: 'Nhích nhẹ thêm chút, mảnh này ngon lắm!', expression: 'excited' },
  ],
  auction_win: [
    { text: 'Hốt được lô ngon giá hời rồi!', expression: 'excited' },
  ],
  build: [
    { text: 'Lên nhà mới cho khu phố sáng đèn!', expression: 'happy' },
  ],
  mortgage: [
    { text: 'Cầm tạm xoay vòng vốn chút thôi.', expression: 'worried' },
  ],
  rent_paid: [
    { text: 'Ui chà, tiền thuê hơi căng nha!', expression: 'worried' },
  ],
  rent_received: [
    { text: 'Cảm ơn nha, mở hàng mát tay ghê!', expression: 'happy' },
  ],
  jail_stay: [
    { text: 'Kẹt xe quá trời, ngồi chờ thông đường vậy.', expression: 'neutral' },
  ],
  jail_leave: [
    { text: 'Thoát kẹt rồi, chạy tiếp thôi!', expression: 'happy' },
  ],
  trade_propose: [
    { text: 'Minh có kèo trao đổi này khá hợp lý nè!', expression: 'happy' },
  ],
  trade_accept: [
    { text: 'Kèo ngon, Minh chốt luôn!', expression: 'excited' },
  ],
  trade_reject: [
    { text: 'Kèo này chưa ổn đâu, Minh chưa đổi được.', expression: 'smug' },
  ],
  skill: [
    { text: 'Bắt xe buýt nhanh, đi tắt cho lẹ!', expression: 'excited' },
  ],
  bankrupt: [
    { text: 'Hết vốn thật rồi... Minh xin dừng cuộc chơi nha!', expression: 'worried' },
  ],
  win: [
    { text: 'Minh Sài Gòn chính thức thành Trùm Phố rồi!', expression: 'excited' },
  ],
};
