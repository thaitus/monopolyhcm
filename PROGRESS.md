# Trạng thái dự án

## Hiện tại
Giai đoạn 4 và Đợt 5A (kỹ năng nhân vật) đã duyệt, commit và push. Chưa làm Đợt 5B (Sự kiện thành phố & Thẻ mưu kế) trong phiên này.

## Checklist giai đoạn
- [x] 1. Luật cốt lõi, unit test (48/48 test đạt gồm 200 ván tự chơi fuzz, build đạt — ĐẠT)
- [x] 2. Bàn cờ, quân cờ, xúc xắc, 4 người 1 máy (54/54 test đạt, build đạt — ĐẠT)
- [x] 3. AI và 3 tính cách (Khó vs Dễ 70,57%, Khó vs Thường 55,15% trên seed mới, build đạt — ĐẠT)
- [x] 4. Đấu giá, đổi đất, thế chấp, phá sản trên UI (77/77 test, build đạt, đã chơi ván thật đủ 7 luồng 0 lỗi console — ĐẠT)
- [ ] 5. Sự kiện, kỹ năng, thẻ mưu kế (Đợt 5A kỹ năng — ĐẠT, đã duyệt, commit & push; chưa làm Đợt 5B)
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
- Tắt kỹ năng (`skillsEnabled: false`): game chạy y như hiện tại.
- AI phải biết dùng kỹ năng chủ động và thẻ mưu kế; mức Khó dùng đúng lúc hơn (không gian lận).
- **Quy tắc Đợt 5B đã chốt:**
  - Thẻ **hoãn nợ**: hoãn đúng **2 vòng**; đang có khoản nợ hoãn thì **không được mua đất hay xây nhà**; mỗi lúc **chỉ được hoãn 1 khoản nợ**; hết hạn mà không trả được thì **phá sản**.
  - Thẻ **±1 bước**: dùng **sau khi đổ xúc xắc, trước khi quân cờ di chuyển**.
  - **Sự kiện thành phố**: cứ 5 vòng có 1 sự kiện kéo dài 2 vòng, báo trước 1 vòng; chọn sự kiện bằng **PRNG có seed**; **không chồng nhau**.

## Lỗi còn mở
(chưa có)

## Lỗi đã sửa (ngày - lỗi - nguyên nhân - test)
- 2026-12-24 - Tự chơi 200 ván quá chậm (>60s timeout) - `cloneState` trong `src/core/helpers.ts` dùng `structuredClone(state)` nên sao chép sâu toàn bộ `state.log` tăng dần theo từng bước ($O(N^2)$); sửa thành clone tường minh và dùng `state.log.slice()` - `tests/selfplay.test.ts` (200 ván hoàn tất trong ~9.7s, 48/48 test đạt).
- 2026-12-24 - Chữ/biểu tượng một số ô cạnh trái/phải (*Bến xe Miền Tây*, *Sân bay TSN*, *Thuế nhà giàu*) và chữ dưới khay xúc xắc nằm sát nhau, 4 quân cờ ở ô Xuất phát hơi lớn - khoảng cách `y` trong `src/game/BoardScene.ts` chưa tối ưu cho ô ngang cao `70px` - kiểm tra trực quan qua trình duyệt ở `1024×768`, `tests/layout.test.ts`, 53/53 test và build đạt.
- 2026-12-25 - Ô Xuất phát (#0) bị 4 quân cờ che chữ "Xuất phát" - `drawTileLabels` vẽ chữ ở giữa ô (`y + 68`) trùng vùng cụm 4 quân cờ quanh `centerY` - tách băng-rôn `"XUẤT PHÁT"` lên đầu ô (`y+4..27`), dòng `"+200 tr"` sát đáy, thêm nhánh `tileIndex === 0` trong `getTokenSlotOffset` (`src/game/layout.ts`) và thu gọn 0.85× khi có ≥2 quân trên ô Xuất phát (`src/game/BoardScene.ts`) - `tests/layout.test.ts` (đã fail trước khi sửa, nay 54/54 test và build đạt) + kiểm tra trực quan qua trình duyệt.
- 2026-12-25 - Hộp thoại đấu giá không tự đóng khi người cuối cùng bỏ lượt (chặn toàn bộ lượt kế tiếp ở Lượt 16) - `#btn-pass-bid` (và `#btn-place-bid`, `#btn-send-trade`, `#btn-accept-trade`, `#btn-reject-trade`, `#btn-confirm-bankrupt`) xóa `this.modalRenderSignature = ''` trước khi gọi `onAction`, khiến guard `if (this.modalRenderSignature !== '')` trong `renderPhaseModals` bỏ qua việc xóa `this.modalHost.innerHTML` - bỏ reset `modalRenderSignature` sớm và thêm hàm thuần `shouldClearModalHost(signature, hasContent)` (`src/ui/dialogModels.ts`, `src/ui/hud.ts`) - `tests/dialogModels.test.ts` + chơi lại ván thật qua Edge (`seed: 95`) đến Lượt 25, 0 lỗi.
- 2026-12-25 - `InvalidStateError` khi đổi giá trong ô đấu giá (`setSelectionRange` trên `<input type="number">`) và hiển thị `-0 tr` / `+0 thẻ` / `còn -88 tr` - `applyBidDraft` gọi `setSelectionRange` không hỗ trợ trên `input[type="number"]`; thẻ chỉ số thế chấp & xác nhận phá sản luôn gắn dấu `-`/`+` kể cả giá trị `0`; dòng gợi ý `buy_decision` vẫn tính `cash - price` khi thiếu tiền - bỏ `setSelectionRange`, hiển thị `0 tr` / `0 thẻ` khi bằng 0 và báo `"Không đủ tiền mua (thiếu X tr)"` (`src/ui/hud.ts`) - chơi lại ván thật qua Edge (`seed: 95`), 0 lỗi console/runtime.

## Ghi chú cho phiên sau
- Đã hoàn tất Giai đoạn 1 (`src/data/`, `src/core/`) và Giai đoạn 2 (`src/data/characters.ts`, `src/assets/svgs.ts`, `src/game/layout.ts`, `src/game/BoardScene.ts`, `src/game/controller.ts`, `src/ui/hud.ts`, `src/ui/styles.css`, `tests/layout.test.ts`).
- `src/core/` không bị chỉnh sửa, vẫn là TypeScript thuần không import Phaser hay DOM.
- Lớp `#stage` kích thước chuẩn `1920×1080` co giãn bằng CSS `transform: scale(...)` khớp 1:1 với canvas Phaser `1920×1080`, luôn giữ tỉ lệ 16:9.
- Có sẵn modal tối thiểu cho đấu giá & nợ/phá sản để chơi 4 người trên 1 máy không bị kẹt; Giai đoạn 4 sẽ hoàn thiện UX đầy đủ (bao gồm đổi đất).
- Giai đoạn 2 đã được duyệt, commit và push.
- Đã hoàn tất mã nguồn Giai đoạn 3: `src/data/aiProfiles.ts`, `src/ai/{valuation,dialogue,engine,simulator,index}.ts`, tích hợp tối thiểu AI/thoại/biểu cảm trong `src/assets/svgs.ts`, `src/game/controller.ts`, `src/ui/hud.ts`, `src/ui/styles.css`, cùng `tests/ai.test.ts` và `tests/aiSimulation.test.ts`.
- `src/core/` không bị chỉnh sửa; AI chỉ đọc trạng thái công khai (không xem thẻ úp hay `state.rng`), dùng PRNG riêng có seed và gọi chung `validateAction`/`applyAction`.
- Kết quả sau 2 lần chỉnh `AI_DIFFICULTIES` trong `src/data/aiProfiles.ts` (không gian lận, không sửa `src/core/`):
  - **2 Khó vs 2 Dễ (1.000 ván, xoay ghế & tính cách):** hoàn tất 973, hòa 27, lỗi 0, TB 72,14 vòng (ván kết thúc 60,27); **Khó 606/973 (62,28% — ĐẠT ≥60%)**, Dễ 367/973 (37,72%).
  - **2 Khó vs 2 Thường (1.000 ván, xoay ghế & tính cách):** hoàn tất 946, hòa 54, lỗi 0, TB 87,45 vòng (ván kết thúc 63,90); Khó 454/946 (47,99%), Thường 492/946 (52,01%). (Nguyên nhân: cùng logic `src/ai/engine.ts`, việc `blockAwareness` và `tradeProposalChance` cao hơn khiến Khó đôi lúc chi đậm ở đấu giá chặn ô hoặc mời đổi đôi bên cùng đủ bộ giúp Thường hưởng lợi.)
  - **3 tính cách mức Thường (1.000 ván):** hoàn tất 969, hòa 31, lỗi 0, TB 75,16 vòng (ván kết thúc 61,57); tỉ trọng thắng: Cô Sáu 33,44% (324/1334), Chú Tư 31,27% (303/1333), Anh Bảy 35,29% (342/1333); ghế [0..3]: [239, 243, 233, 254].
- Đã áp dụng lần chỉnh cuối (phương án B) trong `src/ai/engine.ts` (`src/core/` giữ nguyên, không gian lận):
  - Chỉ giữ luật "đối thủ không được lợi hơn mình" (`relativeAdvantage >= 0`) khi đối tác đang dẫn đầu về tổng tài sản (`isNetWorthLeader`).
  - Với người không dẫn đầu: AI Khó được đổi đôi bên cùng có lợi (ưu tiên khi giúp chính mình đủ nhóm màu).
  - Đấu giá ô giúp chính mình đủ nhóm: được trả cao hơn (lên tới `min(hardCap, 2.25 * basePrice)`), vẫn giữ đủ `reserveCash`.
- Kiểm tra bằng **bộ seed mới chưa từng dùng** (`7700001`, `7800001`, 1.000 ván/cặp, tối đa 500 vòng):
  - **2 Khó vs 2 Dễ (`7700001`):** hoàn tất 999, hòa 1, lỗi 0, TB 57,19 vòng (ván kết thúc 56,75); **Khó `705/999` (70,57% — ĐẠT ≥ 60%)**, Dễ `294/999` (29,43%).
  - **2 Khó vs 2 Thường (`7800001`):** hoàn tất 990, hòa 10, lỗi 0, TB 62,49 vòng (ván kết thúc 58,07); **Khó `546/990` (55,15% — ĐẠT ≥ 55%)**, Thường `444/990` (44,85%).
- `tests/ai.test.ts`, `tests/aiSimulation.test.ts`, `tests/aiDifficultySimulation.test.ts`, `tests/aiDifficultyHoldout.test.ts` và `npm run build` đều đạt. Giai đoạn 3 đã được duyệt, commit và push. Chưa bắt đầu Giai đoạn 4.
- **Đợt chỉnh giao diện theo `docs/ART.md` (ĐÃ DUYỆT, commit và push — chưa bắt đầu Giai đoạn 4):**
  - Không sửa `src/core/` và `src/ai/`.
  - Giữ nguyên chân dung SVG cũ trong `src/assets/svgs.ts`, gom qua `src/assets/portraits.ts` (`PORTRAIT_FILE_OVERRIDES`) để dễ thay file PNG 256×256 sau này.
  - Cài `@fontsource/baloo-2` (700, 800) và `@fontsource/be-vietnam-pro` (500–700), chờ `document.fonts` nạp xong trong `src/main.ts` trước khi dựng Phaser canvas; dùng `tabular-nums` cho số liệu/giá/nhật ký.
  - Bàn cờ phóng lên `1034×1034 px` (góc `130`, cạnh `86`, dải màu `20`) trên khung `1920×1080`; chuyển **Nhật ký Sài Gòn** sang cột trái và **Bảng hành động** sang cột phải (cả hai cột `411×1034`).
  - Tên 40 ô luôn nằm ngang, tối đa 2 dòng, cỡ tối thiểu `14px` ở `1920×1080`.
  - Ô Trạm kẹt xe (`#10`) tách riêng vùng **`KẸT XE`** và lối **`ĐI NGANG`**, phân nhóm quân cờ theo `inJail`.
  - Cụm xúc xắc giữa bàn bấm trực tiếp được + hỗ trợ phím `Space`, vẫn giữ nút `Đổ xúc xắc`.
  - Dịu hóa tranh Sài Gòn giữa bàn, dành riêng vùng thẻ vừa rút giữa hai chồng bài Cơ hội / Khí vận (giữ thẻ cho tới khi rút thẻ mới hoặc bấm Đóng).
  - Nhật ký phân màu thu xanh (`#16A34A`) / chi đỏ (`#DC2626`) và in đậm tên nhân vật.
  - Dấu chủ sở hữu đặt thành **kẹp màu nhỏ ở mép ngoài khung bàn cờ** (`M`, `6`, `4`, `7`) tách biệt hẳn kiểu quân cờ tròn (`getOwnerMarkerRect`).
  - Phân vùng rõ `labelRect` / `priceRect` / `tokenZoneRect` cho **cả 40 ô** trong `src/game/layout.ts` (`getTileZones`, `getTokenPlacement`), thu gọn & xếp hàng ngang `1×4` hoặc lưới `2×2` để 1–4 quân cờ không bao giờ che tên ô hay giá.
  - Bổ sung test hình học kiểm tra đủ **40 ô × 1–4 quân cờ** (gồm cả `inJail=true/false` trên ô `#10`) trong `tests/layout.test.ts`.
  - Chỉnh `resolution: 2`, `padding` và đổi dòng `"Bấm để đổ (Space)"` sang `Be Vietnam Pro` để dấu tiếng Việt (`Ù`, `Ố`, `Ờ`, `Ỉ`, `Ồ`, `ấ`, `ể`, `ổ`) sắc nét, không dính/cắt.
  - Cập nhật màu nhóm N1–N8 và bảng màu theo đúng `docs/ART.md`.
  - **Đã gắn 4 chân dung PNG từ `src/assets/characters/`:** tách sạch viền trắng & đốm sáng góc rời (riêng đốm của Anh Bảy chạm tay áo nên giữ nguyên để không cắt mất áo), xuất 4 chân dung **`256×256`** (`17.4–27.3 KB`) và 4 quân cờ cắt sát mặt tròn **`96×96`** (`17.4–21.5 KB`) vào `src/assets/characters/processed/`, gắn qua `src/assets/portraits.ts` (đã thêm `src/assets/characters/*.png` vào `.gitignore`, chỉ commit `processed/`).
  - Bỏ chữ `"Giai đoạn 3 • "` trong dòng phụ đề màn chọn nhân vật (`src/ui/hud.ts`).
  - Kiểm tra: `npm run build` đạt (không tham chiếu ảnh gốc), `66/66` test đạt (gồm test quét đủ **40 ô × 1–4 quân cờ**), không sửa `src/core/` và `src/ai/`, đã chụp và duyệt ảnh `1920×1080`.
- **Đã hoàn tất Giai đoạn 4 (đã chơi thật qua giao diện, commit và push):**
  - Hai điểm ở ảnh dựng trước đó (`Đồng Khởi 220 tr`, ngân hàng `32/32` khi có 3 nhà) là do **dữ liệu mock gán tay** trong script chụp ảnh; luật trong `src/data/` (`N8`: `45, 200, 550, 1300, 1600, 1900`) và `src/core/` (`build_house` trừ `bank.houses`) hoàn toàn đúng.
  - Đã chơi ván thật trên trình duyệt (`seed: 95`, 4 người chơi thật) qua đủ 7 luồng: **Đấu giá** (`Cô Sáu` thắng `Nhà Bè` `45 tr`, `1455 tr`), **Đổi đất** (`Minh` trả `120 tr` lấy `Nhà Bè`, `1220 tr` / `1575 tr`), **Xây 3 nhà** (`31 -> 30 -> 29/32`), **Bán 1 nhà** (`30/32`, `+25 tr`), **Thế chấp / Chuộc** (`+150` / `-165 tr`), **Xây cao ốc** (`28/32 nhà, 11/12 cao ốc`), **Trả nợ** (`Phí gửi xe 200 tr`, thế chấp `#34` trong hộp thoại nợ → còn `80 tr`), **Phá sản** (`Anh Bảy` dừng `Nhà Bè` 4 nhà thuê `280 tr`, chuyển `+262 tr` và 2 ô đất sang `Minh`, `68 -> 330 tr`, `Anh Bảy` phá sản, sang Lượt 25 sạch sẽ, **0 lỗi console/runtime**).
  - Trong lúc chơi thật đã phát hiện & sửa 2 lỗi thật ở `src/ui/hud.ts` (ghi ở mục Lỗi đã sửa). Không sửa `src/core/`, `src/ai/`, `src/data/`.
- **Đã hoàn tất và duyệt Đợt 5A — Kỹ năng nhân vật (đã commit và push; chưa làm Đợt 5B):**
  - Thêm dữ liệu cân bằng `src/data/skills.ts` (`SKILL_RULES`, `CHARACTER_SKILLS`) và xuất qua `src/data/index.ts`.
  - Thêm `src/core/skills.ts` và tích hợp `skillsEnabled` (mặc định `false` để tắt kỹ năng chạy y như trước) vào `src/core/{types,helpers,board,rent,rules,index}.ts`:
    - **Minh Sài Gòn:** bị động `Săn hẻm sớm` (qua Xuất phát nhận phiếu giảm 15%, tối đa 45 tr, hết hạn cuối vòng kế tiếp — hiện rõ trên thẻ); chủ động `Bắt xe buýt nhanh` (hồi 8 vòng).
    - **Cô Sáu Đất Vàng:** bị động `Mát tay gom lô` (+10% tiền thuê nhóm màu đủ); chủ động `Chốt deal giá hời` (giảm 25%, tối đa 80 tr ở `buy_decision`, hồi 8 vòng).
    - **Chú Tư Tính Toán:** bị động `Cân đối sổ sách` (miễn lãi 10% chuộc đất thế chấp, giảm 15% thuế, giảm 10% tiền thuê bến/ga/sân bay & tiện ích); chủ động `Kiểm toán thu hồi` (+30 tr mỗi ô bến/tiện ích, tối thiểu 60, tối đa 180, hồi 8 vòng).
    - **Anh Bảy Liều:** bị động `Đội thợ quen` (giảm 10% giá xây, bán nhà vẫn hoàn 50% giá gốc chuẩn); chủ động `Tất tay một phen` (thoát kẹt miễn phí hoặc +1 lượt đổ thưởng, hồi 8 vòng).
  - AI biết dùng kỹ năng chủ động trong `src/ai/{engine,valuation,dialogue}.ts` và câu thoại trong `src/data/aiProfiles.ts` (mức Khó dùng đúng lúc hơn, không gian lận).
  - Giao diện: công tắc `#setup-skills-toggle` + mô tả kỹ năng ở màn chọn nhân vật; badge hồi chiêu & phiếu giảm giá hết hạn trên thẻ người chơi; nút kích hoạt kỹ năng ở bảng hành động; cập nhật giá giảm ngay trên nút Mua / Xây / Chuộc (`src/ui/{hud,dialogModels,styles}.ts`, `src/game/{controller,BoardScene}.ts`).
  - **Mô phỏng cân bằng 1.000 ván đủ 4 nhân vật (`tests/skillBalanceSimulation.test.ts`, xoay ghế & tính cách đều, 0 lần chỉnh cân bằng):** hoàn tất 946, hòa 54, lỗi 0, TB 84,31 vòng (ván kết thúc 60,59); ghế [0..3]: `[262,253,218,213]`:
    - Minh Sài Gòn: `216/946` (**22,83%**) | dùng chủ động 2.365 lần
    - Cô Sáu Đất Vàng: `241/946` (**25,48%**) | dùng chủ động 1.689 lần
    - Chú Tư Tính Toán: `231/946` (**24,42%**) | dùng chủ động 4.143 lần
    - Anh Bảy Liều: `258/946` (**27,27%**) | dùng chủ động 1.530 lần
  - Đã kiểm tra: `npm run build` đạt, `18/18` file test (`84/84` test) đạt, chụp 4 ảnh ván thật `1920×1080` (0 lỗi console/runtime). Đã được duyệt, commit và push. Chưa làm Đợt 5B.
