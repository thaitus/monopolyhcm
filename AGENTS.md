# Luật làm việc: Trùm Phố Sài Gòn

## Đầu mỗi phiên
1. Đọc docs/SPEC.md và PROGRESS.md trước khi làm bất cứ việc gì.
2. Nhắc lại trong 3 dòng: đang ở giai đoạn nào, việc kế tiếp, lỗi còn mở.

## Phạm vi
- Chỉ làm đúng việc được giao trong giai đoạn hiện tại.
- Spec mơ hồ hoặc mâu thuẫn: DỪNG và hỏi, không tự đoán.
- Không đổi tên, cấu trúc thư mục, thư viện hay refactor ngoài phạm vi nếu chưa được duyệt.

## Convention
- TypeScript strict, Vite, Phaser 3, Vitest.
- src/core là TypeScript thuần, không import Phaser hay DOM.
- Số liệu cân bằng chỉ nằm trong src/data.
- Người và AI dùng chung một bộ hành động. Ngẫu nhiên dùng PRNG có seed.
- Tên biến, hàm, file bằng tiếng Anh. Chữ hiển thị bằng tiếng Việt.

## Sửa lỗi
- Trước khi sửa: viết test tái hiện lỗi và nêu nguyên nhân.
- Sửa nhỏ nhất có thể, rồi chạy toàn bộ test và build.
- Không xóa, bỏ qua hay nới test để cho qua.
- Sửa 2 lần vẫn lỗi: dừng, báo đã thử gì, chờ quyết định.
- Ghi lỗi đã sửa vào PROGRESS.md.

## Kết thúc mỗi việc
- Khi chơi thử qua giao diện, luôn bật tốc độ `4×` (và có thể bật bỏ qua hoạt ảnh nếu cần chạy nhanh hết ván).
- Chạy test và build, cập nhật PROGRESS.md.
- Báo ngắn: đã đổi file nào, cách kiểm tra.
- Giai đoạn được duyệt thì git commit. Chưa được duyệt thì không sang giai đoạn sau.
