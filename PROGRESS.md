# Trạng thái dự án

## Hiện tại
Giai đoạn 1 (bộ luật cốt lõi + unit test) đã đạt và được duyệt. Chưa bắt đầu Giai đoạn 2.

## Checklist giai đoạn
- [x] 1. Luật cốt lõi, unit test (48/48 test đạt gồm 200 ván tự chơi fuzz, build đạt — ĐẠT)
- [ ] 2. Bàn cờ, quân cờ, xúc xắc, 4 người 1 máy
- [ ] 3. AI và 3 tính cách
- [ ] 4. Đấu giá, đổi đất, thế chấp, phá sản trên UI
- [ ] 5. Sự kiện, kỹ năng, thẻ mưu kế (duyệt bảng kỹ năng trước)
- [ ] 6. Lưu game, chiến dịch, mở khóa (duyệt luật 4 chương trước)
- [ ] 7. Hoạt ảnh, âm thanh, cân bằng

## Quyết định đã chốt (ưu tiên hơn SPEC)
- Phaser 3 + lớp HTML/CSS co giãn khớp canvas.
- Làm tròn tiền đến 1 triệu.
- Đủ 3 thẻ mưu kế: đổi một thẻ cũ hoặc bỏ qua.
- 16 thẻ Cơ hội và 16 thẻ Khí vận làm ngay ở Giai đoạn 1.
- Ngân hàng có 32 nhà, 12 cao ốc.
- Ra Trạm kẹt xe bằng đổ đôi: được đi, không đổ thêm.
- File lưu giữ cả trạng thái PRNG.
- Mô phỏng AI: tối đa 500 vòng mỗi ván, quá thì tính hòa.

## Lỗi còn mở
(chưa có)

## Lỗi đã sửa (ngày - lỗi - nguyên nhân - test)
- 2026-12-24 - Tự chơi 200 ván quá chậm (>60s timeout) - `cloneState` trong `src/core/helpers.ts` dùng `structuredClone(state)` nên sao chép sâu toàn bộ `state.log` tăng dần theo từng bước ($O(N^2)$); sửa thành clone tường minh và dùng `state.log.slice()` - `tests/selfplay.test.ts` (200 ván hoàn tất trong ~9.7s, 48/48 test đạt).

## Ghi chú cho phiên sau
- Đã hoàn tất `src/data/` (40 ô, N1–N8, 16 Cơ hội, 16 Khí vận, hằng số `GAME_RULES`), `src/core/` (TypeScript thuần, không phụ thuộc Phaser/DOM) và 10 file test Vitest (48 test, gồm `tests/coverage.test.ts` và `tests/selfplay.test.ts` chạy 200 ván ngẫu nhiên).
- Đã tối ưu `cloneState` để chạy nhanh hơn, sẵn sàng cho mô phỏng 1.000 ván AI ở Giai đoạn 3.
- Giai đoạn 1 đã được duyệt và commit. Chờ lệnh bắt đầu Giai đoạn 2 (Phaser 3 + lớp HTML/CSS co giãn khớp canvas 1920×1080 tỉ lệ 16:9).
