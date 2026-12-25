# ART: Trùm Phố Sài Gòn (bản đã lọc)

Chỉ sửa giao diện. Không đổi luật, không sửa src/core.

## Sửa giao diện
1. Bàn cờ cao khoảng 1000-1040 px trên khung 1920x1080. Chuyển Nhật ký và Bảng hành động vào hai cột bên, cạnh 4 thẻ người chơi.
2. Tên ô tối đa 2 dòng, cỡ chữ tối thiểu 14 px (ở 1920x1080). Chữ luôn nằm ngang ở cả 4 cạnh.
3. Ô Trạm kẹt xe: tách vùng "đang kẹt" và vùng "đi ngang".
4. Bấm cụm xúc xắc giữa bàn hoặc phím Space để đổ, vẫn giữ nút.
5. Làm dịu tranh giữa bàn, dành chỗ cho xúc xắc và thẻ vừa rút.
6. Nhật ký: xanh là thu, đỏ là chi, in đậm tên nhân vật.
7. Dấu chủ sở hữu có hình đầu nhân vật, không chỉ dùng màu (tránh nhầm với màu nhóm đất).

## Màu
- Nền ngoài #DCEEF8, nền bàn #F4FAF5, ô và thẻ #FFFFFF
- Viền #2B2D42, đường kẻ #CBD5E1, chữ #1E293B, chữ phụ #64748B
- Thu #16A34A, chi #DC2626, tới lượt #F59E0B, nút chính #0284C7 (hover #0369A1)
- Nhóm N1-N8: #9C6644, #38BDF8, #F472B6, #FB923C, #EF4444, #EAB308, #22C55E, #3B5BDB
- Nhân vật: Minh #0EA5E9, Cô Sáu #EC4899, Chú Tư #10B981, Anh Bảy #F97316

## Font
- Tiêu đề, nút: Baloo 2 (700, 800)
- Nội dung, giá, nhật ký: Be Vietnam Pro (500-700), số dạng tabular-nums
- Cài qua npm (@fontsource), chờ font nạp xong rồi mới vẽ chữ trên canvas.

## Asset
- Ưu tiên SVG. Chân dung bán thân, đầu to, viền dày, 1 lớp sáng và 1 lớp bóng.
- Minh: nón lưỡi trai. Cô Sáu: nón lá, kính râm, khuyên vàng. Chú Tư: kính tròn, sơ mi cài bút. Anh Bảy: băng đô, cười tự tin.
- Quân cờ có viền trắng và bóng đổ. Ảnh PNG nếu dùng: chân dung 256x256, dưới 40 KB.
