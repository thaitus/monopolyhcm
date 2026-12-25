# Trạng thái dự án

## Hiện tại
Giai đoạn 2 (bàn cờ, quân cờ, xúc xắc, chơi 4 người trên 1 máy) đã đạt, đã được duyệt, commit và push. Chưa bắt đầu Giai đoạn 3.

## Checklist giai đoạn
- [x] 1. Luật cốt lõi, unit test (48/48 test đạt gồm 200 ván tự chơi fuzz, build đạt — ĐẠT)
- [x] 2. Bàn cờ, quân cờ, xúc xắc, 4 người 1 máy (54/54 test đạt, build đạt — ĐẠT)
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
- 2026-12-24 - Chữ/biểu tượng một số ô cạnh trái/phải (*Bến xe Miền Tây*, *Sân bay TSN*, *Thuế nhà giàu*) và chữ dưới khay xúc xắc nằm sát nhau, 4 quân cờ ở ô Xuất phát hơi lớn - khoảng cách `y` trong `src/game/BoardScene.ts` chưa tối ưu cho ô ngang cao `70px` - kiểm tra trực quan qua trình duyệt ở `1024×768`, `tests/layout.test.ts`, 53/53 test và build đạt.
- 2026-12-25 - Ô Xuất phát (#0) bị 4 quân cờ che chữ "Xuất phát" - `drawTileLabels` vẽ chữ ở giữa ô (`y + 68`) trùng vùng cụm 4 quân cờ quanh `centerY` - tách băng-rôn `"XUẤT PHÁT"` lên đầu ô (`y+4..27`), dòng `"+200 tr"` sát đáy, thêm nhánh `tileIndex === 0` trong `getTokenSlotOffset` (`src/game/layout.ts`) và thu gọn 0.85× khi có ≥2 quân trên ô Xuất phát (`src/game/BoardScene.ts`) - `tests/layout.test.ts` (đã fail trước khi sửa, nay 54/54 test và build đạt) + kiểm tra trực quan qua trình duyệt.

## Ghi chú cho phiên sau
- Đã hoàn tất Giai đoạn 1 (`src/data/`, `src/core/`) và Giai đoạn 2 (`src/data/characters.ts`, `src/assets/svgs.ts`, `src/game/layout.ts`, `src/game/BoardScene.ts`, `src/game/controller.ts`, `src/ui/hud.ts`, `src/ui/styles.css`, `tests/layout.test.ts`).
- `src/core/` không bị chỉnh sửa, vẫn là TypeScript thuần không import Phaser hay DOM.
- Lớp `#stage` kích thước chuẩn `1920×1080` co giãn bằng CSS `transform: scale(...)` khớp 1:1 với canvas Phaser `1920×1080`, luôn giữ tỉ lệ 16:9.
- Có sẵn modal tối thiểu cho đấu giá & nợ/phá sản để chơi 4 người trên 1 máy không bị kẹt; Giai đoạn 4 sẽ hoàn thiện UX đầy đủ (bao gồm đổi đất).
- Giai đoạn 2 đã được duyệt, commit và push. Chờ lệnh bắt đầu Giai đoạn 3 (AI và 3 tính cách).
