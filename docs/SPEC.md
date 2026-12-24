# Prompt game Trùm Phố Sài Gòn

Dán toàn bộ nội dung dưới đây vào Antigravity.

## Vai trò và cách làm việc

Bạn là lập trình viên game và nhà thiết kế game. Hãy xây game “Trùm Phố Sài Gòn”: game cờ tỉ phú PvE chạy trên web PC, 1 người chơi đấu 3 AI. Game chơi cho vui, không phát hành.

- Trước khi viết code, đưa ra kế hoạch và cấu trúc thư mục, rồi chờ tôi duyệt.
- Làm theo từng giai đoạn ở mục cuối. Xong mỗi giai đoạn thì chạy thử, báo cách kiểm tra và chờ tôi đồng ý.
- Giải thích ngắn gọn bằng tiếng Việt. Toàn bộ chữ trong game là tiếng Việt.
- Không dùng tên, logo, hình ảnh hay nội dung thẻ của game Monopoly.

## Công nghệ và màn hình

- TypeScript, Vite, Phaser 3. Không cần server.
- Thiết kế cho 1920×1080, tự co giãn theo cửa sổ và giữ tỉ lệ 16:9.
- Tách riêng phần luật chơi (logic thuần, có unit test) khỏi phần hiển thị. AI dùng chung bộ luật với người chơi.
- Giá, tiền thuê, thẻ, sự kiện nằm trong file dữ liệu để dễ chỉnh.
- Bố cục: bàn cờ ở giữa, thông tin 4 người chơi ở hai bên, nhật ký và nút hành động bên dưới.

## Phong cách

Hoạt hình dễ thương, màu tươi, nhân vật đầu to. Bối cảnh TP.HCM: xe máy, xe bánh mì, hẻm nhỏ, chợ Bến Thành, Landmark 81, mưa chiều. Quân cờ đi từng ô có nảy nhẹ. Khi chưa có tranh, tự vẽ bằng hình SVG đơn giản và để dễ thay sau. Có nhạc nền, hiệu ứng âm thanh và nút tắt tiếng.

## Luật cốt lõi

- Mỗi người bắt đầu với 1.500 triệu. Qua ô Xuất phát nhận 200 triệu.
- Đổ 2 xúc xắc. Ra đôi được đi tiếp, đôi 3 lần liên tiếp thì vào Trạm kẹt xe.
- Dừng ở đất trống: mua theo giá niêm yết, nếu không mua thì đấu giá cho cả 4 người.
- Đủ cả nhóm màu mới được xây, xây đều giữa các ô: tối đa 4 căn nhà rồi đến 1 cao ốc. Đủ nhóm nhưng chưa xây thì tiền thuê đất nhân đôi.
- Được thế chấp (nhận 50% giá, chuộc lại trả thêm 10%), bán nhà (nhận 50% giá xây) và đổi đất, tiền với nhau.
- Trạm kẹt xe: ra bằng cách đổ đôi, trả 50 triệu hoặc dùng thẻ. Sau 3 lượt thì bắt buộc trả.
- Không trả nổi nợ thì phá sản, tài sản về chủ nợ. Nợ ngân hàng thì đem đấu giá.

## Bàn cờ 40 ô (theo thứ tự)

1. Xuất phát, Củ Chi (N1), Khí vận, Nhà Bè (N1), Phí gửi xe 200, Bến xe Miền Đông, Hóc Môn (N2), Cơ hội, Quận 12 (N2), Bình Tân (N2)
2. Thăm Trạm kẹt xe, Gò Vấp (N3), Điện lực, Tân Bình (N3), Tân Phú (N3), Bến xe Miền Tây, Quận 8 (N4), Khí vận, Quận 6 (N4), Chợ Lớn (N4)
3. Công viên Tao Đàn (nghỉ), Bình Thạnh (N5), Cơ hội, Phú Nhuận (N5), Quận 10 (N5), Ga Sài Gòn, Thảo Điền (N6), Thủ Thiêm (N6), Cấp nước, Phú Mỹ Hưng (N6)
4. Đi vào Trạm kẹt xe, Hồ Con Rùa (N7), Bùi Viện (N7), Khí vận, Chợ Bến Thành (N7), Sân bay Tân Sơn Nhất, Cơ hội, Đồng Khởi (N8), Thuế nhà giàu 100, Nguyễn Huệ (N8)

## Giá đất (triệu)

| Nhóm | Giá đất | Giá mỗi nhà | Thuê: đất, 1, 2, 3, 4 nhà, cao ốc |
| --- | --- | --- | --- |
| N1 | 60 | 50 | 4, 20, 60, 150, 280, 400 |
| N2 | 100 | 50 | 8, 40, 100, 270, 400, 550 |
| N3 | 140 | 100 | 12, 55, 160, 450, 620, 750 |
| N4 | 180 | 100 | 15, 70, 200, 550, 750, 950 |
| N5 | 220 | 150 | 20, 90, 260, 700, 880, 1050 |
| N6 | 260 | 150 | 24, 110, 330, 800, 980, 1150 |
| N7 | 300 | 200 | 28, 130, 390, 900, 1100, 1300 |
| N8 | 380 | 200 | 45, 200, 550, 1300, 1600, 1900 |

- Bến, ga, sân bay: giá 200. Thuê 25, 50, 100, 200 theo số trạm sở hữu.
- Điện lực, Cấp nước: giá 150. Thuê bằng tổng xúc xắc × 4, có cả hai thì × 10.

## Điểm mới (bật hoặc tắt được khi tạo ván)

- **Sự kiện thành phố:** cứ 5 vòng có một sự kiện kéo dài 2 vòng, báo trước 1 vòng. Ví dụ: ngập đường (một nhóm đất giảm 50% tiền thuê), sốt đất (giá xây tăng 30%), mở tuyến metro (thuê bến và ga gấp đôi), lễ hội đường hoa (khu trung tâm tăng 50% tiền thuê).
- **Kỹ năng nhân vật:** mỗi nhân vật có 1 kỹ năng bị động và 1 kỹ năng chủ động, hồi sau 8 vòng.
- **Thẻ mưu kế:** đi qua Xuất phát được chọn 1 trong 3 thẻ, giữ tối đa 3 (giảm nửa tiền thuê một lần, cộng hoặc trừ 1 bước, hoãn nợ 2 vòng).
- Viết 16 thẻ Cơ hội và 16 thẻ Khí vận theo đời sống Sài Gòn.

## 4 người chơi và AI

Người chơi chọn nhân vật và đặt tên. 3 đối thủ:

- **Cô Sáu Đất Vàng:** mê gom đủ nhóm màu, dám trả giá cao khi đấu giá.
- **Chú Tư Tính Toán:** giữ tiền mặt an toàn, ưu tiên bến xe và tiện ích, ép giá khi đổi đất.
- **Anh Bảy Liều:** xây nhanh, vay thế chấp để đầu tư, chơi rủi ro.

Yêu cầu AI (không gọi API mô hình ngôn ngữ):

- Định giá tài sản theo xác suất dừng ô, thời gian hoàn vốn, khả năng đủ nhóm và nguy cơ giúp đối thủ đủ nhóm.
- Giữ quỹ dự phòng theo tiền thuê nguy hiểm nhất phía trước.
- Đấu giá, đề nghị đổi đất, xây, thế chấp và chọn lúc ở lại Trạm kẹt xe một cách có chiến lược.
- Ba mức độ: Dễ, Thường, Khó. Mức Khó tính kỹ hơn, không được gian lận xúc xắc hay xem thẻ úp.
- Nhân vật có biểu cảm và câu thoại miền Nam vui vẻ.
- Có chế độ mô phỏng AI đấu AI 1.000 ván để cân bằng.

## Nhập vai và tiến trình

- Ván dài: mặc định chơi đến khi chỉ còn 1 người, không giới hạn vòng.
- Chiến dịch 4 chương (Ngoại thành, Chợ Lớn, Bờ sông Sài Gòn, Trung tâm), mỗi chương là một ván có luật riêng, cốt truyện ngắn và hội thoại trước, sau ván.
- Chế độ chơi tự do.
- Tự động lưu sau mỗi lượt vào trình duyệt, 3 ô lưu, xuất và nhập file lưu.
- Cấp độ người chơi, mở khóa nhân vật, trang phục, quân cờ, thành tích, thống kê ván đấu.
- Hướng dẫn cho người mới, chỉnh tốc độ 1×, 2×, 4×, nút bỏ qua hoạt ảnh.

## Giai đoạn thực hiện

1. Bộ luật cốt lõi và unit test, chưa cần đồ họa.
2. Bàn cờ, quân cờ, xúc xắc, chơi được 4 người trên một máy.
3. AI và 3 tính cách.
4. Đấu giá, đổi đất, thế chấp, phá sản đầy đủ trên giao diện.
5. Sự kiện, kỹ năng, thẻ.
6. Lưu game, chiến dịch, mở khóa, thành tích.
7. Hoạt ảnh, âm thanh, cân bằng và sửa lỗi.

Mỗi giai đoạn chỉ xong khi game chạy không lỗi và test đều đạt.
