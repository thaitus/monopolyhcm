# Trạng thái dự án

## Hiện tại
Đang thực hiện **Giai đoạn 6**: đã hoàn tất & duyệt **Đợt 6A**, **Đợt 6B** (commit `9ad92bc`). Đã hoàn tất **Đợt 6C** (thành tích, đế quân cờ mở khóa, thống kê cơ bản, hướng dẫn người mới — **chờ duyệt, chưa commit**).

## Checklist giai đoạn
- [x] 1. Luật cốt lõi, unit test (48/48 test đạt gồm 200 ván tự chơi fuzz, build đạt — ĐẠT)
- [x] 2. Bàn cờ, quân cờ, xúc xắc, 4 người 1 máy (54/54 test đạt, build đạt — ĐẠT)
- [x] 3. AI và 3 tính cách (Khó vs Dễ 70,57%, Khó vs Thường 55,15% trên seed mới, build đạt — ĐẠT)
- [x] 4. Đấu giá, đổi đất, thế chấp, phá sản trên UI (77/77 test, build đạt, đã chơi ván thật đủ 7 luồng 0 lỗi console — ĐẠT)
- [x] 5. Sự kiện, kỹ năng, thẻ mưu kế (đã duyệt, commit & push `52422bc`)
- [x] Đợt sửa lỗi 10 mục theo `docs/FEEDBACK.md` + ngưỡng phản hồi đổi đất (build & `test:run` `97/97` đạt; `test:sim` hòa `10,50%` > `10%` — chốt phương án B, hẹn xử lý ở Giai đoạn 7)
- [ ] 6. Lưu game, chiến dịch, mở khóa (đã duyệt kế hoạch 6A/6B/6C; **Đợt 6A xong, chờ duyệt**)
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
- **Luật mới thay `SPEC` — Mở hòm thẻ mưu kế kiểu CS2 (2027-01-01, chờ duyệt, chưa commit):**
  - Thay cơ chế cũ "qua Xuất phát chọn 1 trong 3 thẻ mưu kế" bằng **mở hòm quay ngang kiểu CS2**.
  - **5 bậc & tỉ lệ (tổng 100,00%, cùng bậc chia đều):**
    - **Xanh (`79,92%`):** giảm nửa tiền thuê (`half_rent`), chỉnh `±1` bước (`step_adjust`), hoãn nợ 2 vòng (`defer_debt`).
    - **Tím (`15,98%`):** miễn thuế 1 lần (`tax_free`), nhận ngay `100 tr` (`instant_cash_100`).
    - **Hồng (`3,20%`):** miễn tiền thuê 1 lần (`free_rent`), đi tới bến bất kỳ (`go_to_station`).
    - **Đỏ (`0,64%`):** tự chọn tổng xúc xắc 2–12 (`choose_dice`), xây 1 nhà miễn phí (`free_house`).
    - **Vàng (`0,26%`):** lấy 1 ô đất trống bất kỳ, không mất tiền (`free_land`).
  - Giữ tối đa **3 lá**; đầy thì đổi 1 lá cũ hoặc bỏ qua. `free_house` vẫn tuân thủ **luật xây đều** và **số nhà/cao ốc ngân hàng**.
  - **Logic:** kết quả quyết định **trước** bằng `state.rng` (`rollTacticCrate` / `createPendingCrateOffer`), hoạt ảnh chỉ diễn lại (dải thẻ ngang chậm dần ~`6s` ở `1×`, dừng lệch ngẫu nhiên trong ô trúng, viền màu theo bậc, ô Vàng hiện `"?"` trên dải, lộ bài lóe sáng theo màu).
  - Âm thanh: dùng `src/assets/sounds/gambling.mp3`. Theo `1×/2×/4×` và nút `Bỏ qua`. AI mở nhanh và biết dùng toàn bộ lá mới. Tắt thẻ mưu kế (`tacticsEnabled: false`) thì game chạy như cũ.
  - **Kết quả kiểm tra (`test:run` `23/23` / `134/134`, `build` đạt; `test:sim` `5/6` đạt, `12/13` test):**
    - `fullBalanceSimulation.test.ts` (1.000 ván bật đủ 3 tính năng): **hòa `5,60%` (`56/1000`, đạt `≤ 10%`)**, lỗi `0`, TB `84,55` vòng (kết thúc `59,91`).
    - 4 nhân vật: **Minh `24,47%` (`231/944`)**, **Cô Sáu `25,95%` (`245/944`)**, **Chú Tư `24,89%` (`235/944`)**, **Anh Bảy `24,68%` (`233/944`)**.
    - Chưa chỉnh cân bằng: `2 Khó vs 2 Thường` (`seed 9100001`) đạt `54,65%` (`535/979`, thiếu `0,35%` so với ngưỡng `55%`, hòa `2,10%`); `2 Khó vs 2 Dễ` đạt `76,71%` (`764/996`, hòa `0,40%`); `campaignSimulation` đạt **4/4** (`C4` `19,8%`).
- **Quy tắc Giai đoạn 6 đã chốt (6A / 6B / 6C):**
  - Cả **4 nhân vật gốc** (`Minh`, `Cô Sáu`, `Chú Tư`, `Anh Bảy`) đều mở sẵn ngay từ đầu.
  - **File lưu (`6A`):** phải có số phiên bản (`version`, hiện là `v1`); gặp bản cũ, bản mới hơn hoặc file hỏng thì báo lỗi rõ ràng, **tuyệt đối không làm sập game**.
  - **Đổi mục tiêu Chiến dịch đã duyệt (2026-12-30 — Hướng 2, "Lần 0"):** giữ ngang vốn, giữ nguyên bật/tắt tính năng và điều kiện nhóm màu/bến/cao ốc/Hạng 1 đúng thiết kế; chốt mốc & số vòng theo số đo Lần 0 (`C1 3600/55`, `C2 4000/85`, `C3 5000/85`, `C4 5500/60`) và cập nhật ngưỡng test theo số đo nền. Sẽ xem lại cân bằng ở **Giai đoạn 7** sau khi chơi thật.
  - **Luật thua Chiến dịch (`6B`):** người chơi bị **phá sản**, hoặc **hết số vòng giới hạn mà chưa đạt mục tiêu**. AI chạm mốc mục tiêu trước thì **không** tính AI thắng theo mốc.
  - **Quân cờ mở khóa (`6C`):** vẫn phải thấy rõ **mặt nhân vật** (xe máy, ca nô, tháp vàng làm đế hoặc huy hiệu) để nhìn trên bàn cờ luôn nhận ra ai.

## Lỗi còn mở
- 2 Khó vs 2 Thường: `54,65% < 55%` (`tests/fullBalanceSimulation.test.ts`, `seed 9100001`; không hạ ngưỡng).

## Lỗi đã sửa (ngày - lỗi - nguyên nhân - test)
- 2026-12-30 - Popup chi tiết ô đất không tự đóng khi vào hội thoại Chiến dịch / Setup / Thành tích - `renderTileDrawer` thiếu kiểm tra `setupOpen`/`pendingIntroChapterId`/`achievementsModalOpen` và các hàm mở modal không xóa `this.drawerHost.innerHTML` - thêm `shouldHideTileDrawer` (`src/ui/dialogModels.ts`, `src/ui/hud.ts`) + test hồi quy trong `tests/dialogModels.test.ts`.
- 2026-12-30 - Nút kỹ năng chủ động (`Bắt xe buýt nhanh`) hiện raw `<svg>` làm tràn `Bảng hành động` - `buildSkillButtonHtml` (`src/ui/hud.ts`) bọc cả `${svgIcon(...)}` trong `escapeHtml(label)` - tách `iconName` ra ngoài `escapeHtml(label)`, kiểm tra lại qua trình duyệt `1920×1080` + `build` đạt.
- 2026-12-24 - Tự chơi 200 ván quá chậm (>60s timeout) - `cloneState` trong `src/core/helpers.ts` dùng `structuredClone(state)` nên sao chép sâu toàn bộ `state.log` tăng dần theo từng bước ($O(N^2)$); sửa thành clone tường minh và dùng `state.log.slice()` - `tests/selfplay.test.ts` (200 ván hoàn tất trong ~9.7s, 48/48 test đạt).
- 2026-12-24 - Chữ/biểu tượng một số ô cạnh trái/phải (*Bến xe Miền Tây*, *Sân bay TSN*, *Thuế nhà giàu*) và chữ dưới khay xúc xắc nằm sát nhau, 4 quân cờ ở ô Xuất phát hơi lớn - khoảng cách `y` trong `src/game/BoardScene.ts` chưa tối ưu cho ô ngang cao `70px` - kiểm tra trực quan qua trình duyệt ở `1024×768`, `tests/layout.test.ts`, 53/53 test và build đạt.
- 2026-12-25 - Ô Xuất phát (#0) bị 4 quân cờ che chữ "Xuất phát" - `drawTileLabels` vẽ chữ ở giữa ô (`y + 68`) trùng vùng cụm 4 quân cờ quanh `centerY` - tách băng-rôn `"XUẤT PHÁT"` lên đầu ô (`y+4..27`), dòng `"+200 tr"` sát đáy, thêm nhánh `tileIndex === 0` trong `getTokenSlotOffset` (`src/game/layout.ts`) và thu gọn 0.85× khi có ≥2 quân trên ô Xuất phát (`src/game/BoardScene.ts`) - `tests/layout.test.ts` (đã fail trước khi sửa, nay 54/54 test và build đạt) + kiểm tra trực quan qua trình duyệt.
- 2026-12-25 - Hộp thoại đấu giá không tự đóng khi người cuối cùng bỏ lượt (chặn toàn bộ lượt kế tiếp ở Lượt 16) - `#btn-pass-bid` (và `#btn-place-bid`, `#btn-send-trade`, `#btn-accept-trade`, `#btn-reject-trade`, `#btn-confirm-bankrupt`) xóa `this.modalRenderSignature = ''` trước khi gọi `onAction`, khiến guard `if (this.modalRenderSignature !== '')` trong `renderPhaseModals` bỏ qua việc xóa `this.modalHost.innerHTML` - bỏ reset `modalRenderSignature` sớm và thêm hàm thuần `shouldClearModalHost(signature, hasContent)` (`src/ui/dialogModels.ts`, `src/ui/hud.ts`) - `tests/dialogModels.test.ts` + chơi lại ván thật qua Edge (`seed: 95`) đến Lượt 25, 0 lỗi.
- 2026-12-25 - `InvalidStateError` khi đổi giá trong ô đấu giá (`setSelectionRange` trên `<input type="number">`) và hiển thị `-0 tr` / `+0 thẻ` / `còn -88 tr` - `applyBidDraft` gọi `setSelectionRange` không hỗ trợ trên `input[type="number"]`; thẻ chỉ số thế chấp & xác nhận phá sản luôn gắn dấu `-`/`+` kể cả giá trị `0`; dòng gợi ý `buy_decision` vẫn tính `cash - price` khi thiếu tiền - bỏ `setSelectionRange`, hiển thị `0 tr` / `0 thẻ` khi bằng 0 và báo `"Không đủ tiền mua (thiếu X tr)"` (`src/ui/hud.ts`) - chơi lại ván thật qua Edge (`seed: 95`), 0 lỗi console/runtime.
- 2026-12-26 - Treo ván AI đấu AI ở `busy = true` (kẹt xúc xắc `"Đang đổ..."` hoặc modal `"Đang chờ ... chọn thẻ mưu kế..."`) - `playDiceRollAnimation` và `animatePlayerMove` trong `src/game/BoardScene.ts` chỉ đợi `this.time.addEvent` / `this.tweens` của Phaser mà không có timeout dự phòng; khi tab trình duyệt giảm tốc hoặc tạm ngừng `requestAnimationFrame`, promise hoạt ảnh không resolve khiến `busy` giữ `true` mãi mãi - tách helper chạy đúng 1 lần `createAnimationGuard` (`src/game/animationGuard.ts`) đặt timeout dự phòng (`900ms` cho xúc xắc / vào Trạm kẹt xe, `min(3500ms, path.length * stepMs + 600ms)` cho di chuyển), khi hết hạn thì dừng `timer`/`popTween`/`activeTween` cũ, chốt xúc xắc đúng `finalDice`, chốt quân cờ đúng đích theo `nextState` từ `src/core` qua `placeAllTokens(nextState)` và bỏ qua mọi callback đến muộn (không đổ hay di chuyển hai lần) - `tests/animationGuard.test.ts` (`vi.useFakeTimers()`, kiểm tra timeout gọi cleanup & finish đúng 1 lần, callback muộn bị bỏ qua, xong sớm hủy fallback) + **Thử tay:** mở `npm run dev`, chọn 4 AI Khó bật đủ 3 tính năng (`seed: 100226`), chuyển sang tab khác 5–10 giây giữa lúc AI đang đổ xúc xắc/di chuyển rồi quay lại; ván vẫn tiến bình thường không kẹt `"Đang đổ..."`, quân cờ đứng đúng ô theo Nhật ký (`src/core`), không nhảy lặp hai lần.
- 2026-12-27 - Đề nghị đổi đất `20 tr` lấy `Quận 12` (`100 tr`) bị báo nhầm `"gần được"` và gợi ý thêm tiền khi AI sợ đối thủ đủ nhóm - `evaluateAiTradeFeedback` (`src/ai/engine.ts`) dùng ngưỡng chênh lệch cố định `Math.max(75, ...)` / `Math.max(70, ...)` thay vì so tỉ lệ với chính ngưỡng AI đồng ý; tách `computeTradeRequiredSurplus` dùng chung với `chooseAiAction` (không đổi quyết định AI), trả thêm `incomingValue`/`outgoingValue` và `myInVal`/`myOutVal` từ `src/ai/valuation.ts`, chỉ báo `"close"` khi đề nghị đạt `>= 85%` ngưỡng đồng ý (`CLOSE_TRADE_THRESHOLD_RATIO = 0.85`), và không gợi ý thêm tiền khi bị chặn vì sợ đối thủ đủ nhóm hoặc đối thủ đang dẫn đầu - `tests/feedbackFixes.test.ts` (mục 5b, 5c, 5d; `17/17` file, `97/97` test và build đạt).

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
- **Đã hoàn tất Đợt 5B — Sự kiện thành phố & Thẻ mưu kế (chờ duyệt, chưa commit):**
  - Thêm dữ liệu cân bằng `src/data/events.ts` (`EVENT_RULES`, `CITY_EVENTS`: 6 sự kiện gồm *Ngập đường*, *Sốt đất*, *Mở tuyến Metro*, *Lễ hội đường hoa*, *Cao điểm du lịch*, *Khuyến mãi phố đêm*) và `src/data/tactics.ts` (`TACTIC_RULES`, `TACTIC_CARDS`: *Giảm nửa tiền thuê*, *Chỉnh ±1 bước*, *Hoãn nợ 2 vòng*), xuất qua `src/data/index.ts`.
  - Thêm `src/core/events.ts`, `src/core/tactics.ts` và tích hợp `eventsEnabled` / `tacticsEnabled` (mặc định `false` để tắt thì chạy y như cũ, không tiêu thụ thêm RNG) vào `src/core/{types,helpers,skills,rent,board,auction,bankruptcy,rules,index}.ts`:
    - Sự kiện thành phố báo trước 1 vòng (`Vòng 4, 9, ...`), kéo dài 2 vòng (`Vòng 5–6, 10–11, ...`), chọn bằng PRNG có seed, không chồng nhau.
    - Thẻ mưu kế: qua Xuất phát chọn 1 trong 3 thẻ (tối đa 3 thẻ; đầy thì đổi thẻ cũ hoặc bỏ qua); `±1 bước` dừng sau khi đổ xúc xắc và trước khi quân cờ di chuyển; `Giảm nửa tiền thuê` hỏi ở pha `rent_decision`; `Hoãn nợ` hoãn 2 vòng, mỗi lúc tối đa 1 khoản, khóa mua đất/đấu giá/xây nhà, quá hạn không đủ tiền mặt thì phá sản.
  - AI biết chọn & dùng cả 3 thẻ mưu kế và tôn trọng khóa nợ hoãn (`src/ai/engine.ts`); mở rộng bộ mô phỏng `src/ai/simulator.ts` (giữ nguyên mặc định `false` cho test cũ).
  - Giao diện (`src/ui/{hud,styles}.css`, `src/game/controller.ts`): thêm công tắc Sự kiện & Thẻ mưu kế ở màn chọn nhân vật; banner Sự kiện thành phố nổi bật trên bàn cờ hiện rõ tên, ảnh hưởng, còn mấy vòng, và cảnh báo `BÁO TRƯỚC`; strip thẻ mưu kế & hạn nợ hoãn trên thẻ người chơi; nút trả nợ hoãn sớm & hoãn nợ trong hộp thoại nợ; 3 modal `tactic_choice`, `step_adjust`, `rent_decision`.
  - **Mô phỏng cân bằng 1.000 ván bật tất cả (`tests/fullBalanceSimulation.test.ts`, seed `20260555`, 0 lần chỉnh cân bằng):**
    - Hoàn tất: `902` | Hòa (>500 vòng): **`98 (9,80% — ĐẠT ≤ 10%)`** | Lỗi: **`0`** | TB vòng: `110,54` (ván kết thúc: `68,23`).
    - Sự kiện kích hoạt: `20.041` | Thẻ mưu kế: chọn `52.293`, ½ thuê `14.747`, ±1 bước `29.850`, hoãn nợ `3.370`.
    - Thắng theo ghế [0..3]: `[241, 218, 233, 210]`.
    - **Minh Sài Gòn:** `250/902` (**27,72%** — ĐẠT 18–32%) | **Cô Sáu:** `197/902` (**21,84%** — ĐẠT) | **Chú Tư:** `219/902` (**24,28%** — ĐẠT) | **Anh Bảy:** `236/902` (**26,16%** — ĐẠT).
  - **Đo lại đối đầu AI bằng seed mới (bật tất cả, 1.000 ván/cặp):**
    - **2 Khó vs 2 Thường (`seed 9100001`):** hoàn tất `971`, hòa `29 (2,90%)`, lỗi `0`, TB `82,93` vòng; **Khó `558/971` (57,47% — ĐẠT ≥ 55%)**, Thường `413/971` (42,53%).
    - **2 Khó vs 2 Dễ (`seed 9200001`):** hoàn tất `994`, hòa `6 (0,60%)`, lỗi `0`, TB `60,72` vòng; **Khó `889/994` (89,44% — ĐẠT ≥ 60%)**, Dễ `105/994` (10,56%).
  - **Chơi ván thật qua trình duyệt (`1920×1080`, `seed 202655`, đến Vòng 7 / Lượt 25):** 0 lỗi console, chụp ảnh màn chọn nhân vật, banner `BÁO TRƯỚC` (Vòng 4), banner `ĐANG DIỄN RA` (Vòng 5 — *Cao điểm du lịch*, Còn 2 vòng), modal `Chọn thẻ mưu kế`, modal `Thẻ Chỉnh ±1 bước`, và lúc sự kiện kết thúc cleanly ở Vòng 7. Đã sửa 2 lỗi nhỏ về xuống dòng ở 3 công tắc màn chọn nhân vật và nhãn `Giữ nguyên` / badge `Giữ thẻ` trong modal `±1 bước`.
  - **Tách script test (`package.json`) & sửa lỗi timeout `onTaskUpdate` của Vitest:**
    - Nguyên nhân exit `1`: chạy dồn đồng thời cả 20 file (nhất là `fullBalanceSimulation.test.ts` chạy 46s–90s đồng bộ) khiến IPC `birpc` của Vitest hết hạn `onTaskUpdate` (mặc định 60s), dù cả `20/20` file (`95/95` test) đều đạt.
    - Sửa: thêm `startGameIndex` tùy chọn vào `src/ai/simulator.ts` để `tests/fullBalanceSimulation.test.ts` chạy theo từng lô 200 ván và nhường event loop giữa các lô (giữ nguyên 100% seed và kết quả bit-for-bit); tách 5 file mô phỏng 1.000 ván sang `npm run test:sim` (chạy `--no-file-parallelism`).
    - **`npm run test:run`:** `16/16` file, `88/88` test, `0` lỗi, **exit 0** (gồm thêm `tests/animationGuard.test.ts`).
    - **`npm run test:sim`:** `5/5` file, `9/9` test, `0` lỗi, **exit 0** (`177,78s`).
    - Tổng cộng `21/21` file (`97/97` test) — không xóa hay nới bất kỳ test nào.
  - **Thiết kế lại thẻ người chơi (`src/ui/hud.ts`, `src/ui/styles.css`):** thoại AI chuyển sang bong bóng nổi (`position: absolute`, tự ẩn sau 4,5s, chiếm `0px` chiều cao), đất sở hữu thu thành ô màu vuông `31×23px` (có số ô / icon bến-tiện ích, số nhà/chấm cao ốc, gạch sọc đỏ khi thế chấp, di chuột xem tên đầy đủ + trạng thái), không cuộn dọc kể cả khi có đủ thoại + kỹ năng + 3 thẻ mưu kế + nợ hoãn + 10–28 ô đất.
  - **Kiểm tra:** `npm run build` đạt, `npm run test:run` đạt (`16/16`, exit 0), `npm run test:sim` đạt (`5/5`, exit 0). Đã commit & push (`52422bc`).
- **Đợt sửa lỗi 10 mục theo `docs/FEEDBACK.md` + ngưỡng phản hồi đổi đất (đã duyệt, commit & push):**
  1. **Ô nhập số (Đấu giá, Đổi đất):** cập nhật preview & nút submit tại chỗ trong `src/ui/hud.ts` (không thay `innerHTML` trên `input`/`change`) → không mất cú click đầu. Helper `computeAuctionBidValidation` (`src/ui/dialogModels.ts`).
  2. **Tốc độ `1×/2×/4×` & bỏ qua hoạt ảnh:** nút điều khiển trên `side-header` phải, truyền vào `BoardScene.setPlaybackOptions` và co dãn delay AI (`src/game/controller.ts`).
  3. **Qua Xuất phát chọn thẻ mưu kế TRƯỚC khi xử lý ô dừng (`src/core/{types,helpers,bankruptcy,rules}.ts`):** thêm `pendingLandingAfterTactic` và `maybePauseForTacticOrResolveLanding` (có thể dùng ngay thẻ vừa nhận ở ô đích).
  4. **Kỹ năng chủ động có xem trước & xác nhận:** `renderSkillConfirmModal` hiện ô đích, tiền thuê/giảm giá/tiền thưởng, hồi 8 vòng trước khi gọi `use_active_skill`.
  5. **AI từ chối đổi đất:** thêm `evaluateAiTradeFeedback` (`src/ai/engine.ts`) dùng chung `computeTradeRequiredSurplus` với `chooseAiAction` (không đổi quyết định AI); giữ nguyên modal & draft của người chơi, hiện câu thoại + badge `GẦN ĐƯỢC` (chỉ khi đạt `>= 85%` ngưỡng AI đồng ý) / `CÒN XA` và gợi ý **không chứa con số**; nếu AI từ chối vì sợ đối thủ đủ nhóm / đối thủ đang dẫn đầu thì không gợi ý thêm tiền (test mục 5, 5b, 5c, 5d).
  6. **Tên ngắn trên thẻ người chơi:** `getShortTileName` (`src/ui/dialogModels.ts`), hiển thị chip tên ngắn gọn khi `≤ 15` ô (trên `15` ô tự thu về swatch màu để không bao giờ cuộn dọc).
  7. **Đấu giá / Thẻ bài / Nút Đóng / `"Giữ nguyên"`:** hiện thoại AI trực tiếp trong `renderAuctionModal`; tự đóng thẻ Cơ hội/Khí vận khi sang lượt mới (`shouldAutoCloseCardOnTurnChange`); bỏ nút `Đóng` thừa trong `renderAssetModal`; tách dòng `Di chuyển đúng X bước` để `"Giữ nguyên"` không rớt dòng.
  8. **Nhãn `THẾ CHẤP` (`TC`):** thêm `getMortgagedBadgeRect` (`src/game/layout.ts`, kiểm tra `tile?.kind === 'property'`) đặt gọn trên dải màu hoặc mép ngoài cạnh kẹp chủ sở hữu — test hình học đủ 40 ô trong `tests/layout.test.ts`.
  9. **Thoại đúng nhân vật:** thêm `MINH_DIALOGUES` (`src/data/aiProfiles.ts`), truyền `DEFAULT_CHARACTERS[id].id` vào `pickAiDialogue` (`src/ai/dialogue.ts`, `src/game/controller.ts`), và bắt sự kiện phá sản của **mọi** AI (kể cả quá hạn nợ hoãn).
  10. **Bong bóng thoại không che tên hay thẻ khác:** nới khe dọc giữa `side-header` / 2 thẻ lên `28px`, đặt `.ai-speech-bubble` tại `top: -25px; height: 22px`.
  - **Kết quả kiểm tra sau đợt sửa:**
    - `npm run build`: **đạt**.
    - `npm run test:run`: **`17/17` file, `97/97` test, exit 0** (`15,44s`, gồm `tests/feedbackFixes.test.ts` với mục 5b/5c/5d & test `getMortgagedBadgeRect` trong `tests/layout.test.ts`).
    - `npm run test:sim` (do mục 3 đổi luật — **đã chọn phương án B**, giữ nguyên luật/AI và KHÔNG nới ngưỡng): **`4/5` file đạt, đang fail `1` assertion** — `fullBalanceSimulation.test.ts` (`seed 20260555`) hòa **`10,50%` (`105/1000`) > `10%`**, hẹn xử lý ở **Giai đoạn 7 (Cân bằng)**. Các chỉ số khác đều đạt: lỗi `0`; 4 nhân vật Minh **`27,04%`**, Cô Sáu **`23,02%`**, Chú Tư **`26,59%`**, Anh Bảy **`23,35%`**; 2 Khó vs 2 Thường **`58,28%`** (hòa `3,40%`); 2 Khó vs 2 Dễ **`90,66%`** (hòa `0,40%`).
  - Đã commit & push; chưa làm Giai đoạn 6.
- **Đã hoàn tất Đợt 6A — Lưu game có phiên bản & Chọn nhân vật tự do (chờ duyệt, chưa commit):**
  - Thêm `src/core/save.ts` (thuần TypeScript, không import Phaser/DOM, xuất qua `src/core/index.ts`):
    - Định dạng `GameSaveEnvelope` có `magic: "trum-pho-sai-gon-save"` và `version: 1` (`SAVE_FORMAT_VERSION = 1`), lưu trọn `GameState` (gồm `state.rng`), `aiRng`, `aiMemories`, cấu hình ghế nhân vật/AI, `seed`, tốc độ & cờ hoạt ảnh.
    - `parseGameSave` / `validateGameSaveObject`: kiểm tra chặt cú pháp JSON, số phiên bản (`v0` cũ / `v99` mới hơn -> `unsupported_version`), cấu trúc PRNG, người chơi, 40 ô đất, ngân hàng, chồng bài và tính nhất quán của `phase` -> trả lỗi tiếng Việt rõ ràng, không bao giờ ném ngoại lệ làm sập game.
    - `swapSeatCharacter`: chọn bất kỳ nhân vật nào cho từng ghế mà luôn giữ đủ 4 nhân vật không trùng nhau, tự cập nhật tên mặc định khi chưa sửa tay và giữ nguyên tên người chơi tự đặt.
  - Thêm `src/ui/storage.ts`: quản lý ô `Tự động lưu` (`tpsg_save_auto`) + **3 ô lưu trình duyệt** (`tpsg_save_slot_1..3`), tự bắt lỗi ô hỏng/phiên bản cũ trong `localStorage` để người chơi xóa/lưu đè an toàn, kèm xuất & nhập file `.json`.
  - Cập nhật `src/game/controller.ts`, `src/ui/hud.ts`, `src/ui/styles.css`:
    - Màn hình Setup: cho phép chọn tự do cả 4 nhân vật ở mọi ghế (mặc định Ghế 1 đi đầu), thu gọn ô `Seed` vào `<details>` *Tùy chọn nâng cao*, thêm thanh `▶️ Tiếp tục chơi` khi có ván tự động lưu và nút `💾 Lưu / Tải & Nhập file`.
    - Đồng bộ đầy đủ chân dung, màu sắc, dấu chủ đất (`M`, `6`, `4`, `7`), quân cờ trên `BoardScene`, kỹ năng và bộ thoại miền Nam theo đúng nhân vật của từng ghế.
    - Trong ván đấu: tự động lưu sau mỗi lượt / quyết định của người chơi (tự xóa autosave khi `game_over`), nút `💾 Lưu / Tải` trên thanh tiêu đề cột trái mở hộp thoại quản lý đủ 4 ô + xuất/nhập `.json`.
  - Kiểm tra:
    - `tests/saveLoad.test.ts` (4 test: hoán đổi ghế & giữ tên riêng; lưu → tải → chơi tiếp 50 bước khớp 100% chuỗi PRNG và hành động AI; từ chối an toàn file hỏng/phiên bản cũ `v0`/mới `v99`/sai schema; đọc `localStorage` có ô hỏng không sập).
    - `npm run test:run`: **`18/18` file (`101/101` test) đạt, exit 0**.
    - `npm run build`: **đạt (`0` lỗi TypeScript)**.
    - Đã chơi thử & chụp ảnh ván thật ở `1920×1080` (`Cô Sáu` ở Ghế 1 đấu 3 AI sang Vòng 2, lưu Ô lưu 1, thử nhập file `v0` báo lỗi đỏ không sập, tải lại ván mượt, `0` lỗi console). Chờ duyệt trước khi commit.
- **Đã hoàn tất Đợt 6B phần 1 — Dữ liệu, luật riêng, điều kiện thắng/thua & cân bằng Chiến dịch theo thiết kế đã duyệt (chưa làm giao diện):**
  - Thêm `src/data/campaigns.ts` (`CAMPAIGN_CHAPTERS`, `CAMPAIGN_CHAPTER_IDS`, `CAMPAIGN_ESTIMATION`) và xuất qua `src/data/index.ts`.
  - Thêm `src/core/campaign.ts` (`createCampaignState`, `calculateCampaignNetWorth`, `countOwnedFullGroups`, `getEffectivePassGoBonus`, `getCampaignBuildCostMultiplier`, `getCampaignTaxMultiplier`, `getEffectiveEventIntervalRounds`, `getCampaignRentMultiplier`, `meetsCampaignMilestone`, `checkAndSetCampaignEnd`) và tích hợp tối thiểu vào `src/core/{types,helpers,rent,skills,events,bankruptcy,rules,index}.ts` (mặc định `campaign: null`, không ảnh hưởng ván thường).
  - Thêm `simulateCampaignChapter` vào `src/ai/simulator.ts` (AI Thường đóng vai người chơi, 500 ván/chương, đúng danh sách đối thủ & độ khó từng chương).
  - Thêm `tests/campaign.test.ts` (9 test) và `tests/campaignSimulation.test.ts` (4 test × 500 ván, `0` lỗi).
  - **Đổi mục tiêu đã duyệt (Hướng 2 — chốt mốc "Lần 0", giữ ngang vốn, sẽ xem lại ở Giai đoạn 7 sau khi chơi thật):**
    - **C1 Khởi Nghiệp Ngoại Thành** (`3600 tr`, `55 vòng`, 2 AI Dễ, tắt cả 3, +đủ ≥1 nhóm màu): `319/500` (**63,8%**), PS `163`, HG `18`, TB `28,64` vòng (thắng `24,99`), ~`18,6` phút (1×).
    - **C2 Thương Trường Chợ Lớn** (`4000 tr`, `85 vòng`, 2 Thường + 1 Dễ, chỉ Kỹ năng, +đủ N4 hoặc ≥3 Bến/Ga/SB): `192/500` (**38,4%**), PS `283`, HG `25`, TB `37,43` vòng (thắng `32,53`), ~`24,3` phút (1×).
    - **C3 Dậy Sóng Bờ Sông** (`5000 tr`, `85 vòng`, 1 Khó + 2 Thường, Kỹ năng + Sự kiện 4 vòng, +≥1 Cao ốc): `153/500` (**30,6%**), PS `332`, HG `15`, TB `39,70` vòng (thắng `38,40`), ~`25,8` phút (1×).
    - **C4 Đại Chiến Trung Tâm** (`5500 tr`, `60 vòng`, 3 AI Khó, đủ 3 + sẵn 1 thẻ mưu kế, loại hết hoặc Hạng 1 + ≥mốc ở hết vòng): `95/500` (**19,0%**), PS `342`, HG `63`, TB `39,43` vòng (thắng `47,37`), ~`25,6` phút (1×).

- **Đã hoàn tất Đợt 6B phần 2 — Giao diện & lưu tiến trình Chiến dịch (chờ duyệt, chưa commit):**
  - Cập nhật `src/core/save.ts`: kiểm tra hợp lệ `state.campaign` khi đọc/tải file lưu (từ chối `chapterId` / `outcome` / số liệu hỏng), bổ sung `campaignChapterId` vào `SaveSlotSummary` và dùng `calculateCampaignNetWorth` cho tóm tắt ô lưu khi đang ở ván Chiến dịch.
  - Cập nhật `src/ui/storage.ts`: lưu tiến trình chương đã mở/đã thắng vào `localStorage` (`tpsg_campaign_progress`, `version: 1`, mặc định mở sẵn Chương 1, tự mở chương tiếp theo khi thắng, tự hồi phục về mặc định nếu dữ liệu hỏng).
  - Cập nhật `src/ui/hud.ts`, `src/ui/styles.css`, `src/game/controller.ts`:
    - Màn hình Setup thêm tab chuyển **Chơi tự do / Chiến dịch**, lưới chọn 4 chương (hiển thị khóa / đã mở / đã thắng), khung chi tiết cốt truyện, luật riêng, điều kiện thắng, đối thủ, ước tính phút 1×, chọn nhân vật chính & tên hiển thị.
    - Hộp thoại **hội thoại trước ván** (`introDialogue`) có chân dung nhân vật, xem từng câu / bỏ qua để vào ván.
    - **Thanh mục tiêu chiến dịch** phía trên vùng sự kiện hiển thị chương, số vòng còn lại (báo đỏ khi `≤ 5` vòng), thanh tiến độ tài sản (`netWorth / targetNetWorth`) và điều kiện phụ từng chương (`minFullGroups`, `requiredGroupOrStations`, `minHotels`, `Hạng 1 khi hết vòng`).
    - Hộp thoại kết thúc ván Chiến dịch hiển thị kết quả thắng/thua, lý do, **hội thoại sau ván** (`winDialogue` / `loseDialogue`), thông báo mở khóa chương tiếp theo, nút chơi chương tiếp / chơi lại / về chọn chương.
    - Nhãn `CHIẾN DỊCH • CX` trên ô tự động lưu / hộp thoại Lưu & Tải; thanh header trái hiển thị `Vòng X/maxRounds` khi đang chơi Chiến dịch.
  - Bổ sung 2 test vào `tests/saveLoad.test.ts` (lưu & tải lại giữa ván chiến dịch 3 người C1 khớp nguyên trạng + từ chối `campaign` hỏng; lưu & mở khóa tuần tự chương + hồi phục dữ liệu hỏng).
  - Kiểm tra: `npm run test:run` đạt **`20/20` file (`116/116` test, exit 0)**; `npm run build` đạt (`0` lỗi). Không chụp ảnh theo yêu cầu, chờ người dùng tự chơi thử và duyệt.
- **Đã chơi thử thật Chương 1 trên Edge ở `1920×1080` (không gán state, tốc độ `4×` + bỏ qua hoạt ảnh) & sửa 1 lỗi nhỏ giao diện:**
  - Cập nhật `AGENTS.md`: thêm quy tắc luôn bật tốc độ `4×` khi chơi thử qua giao diện.
  - **Lỗi phát hiện & đã sửa:** `.campaign-objective-bar` đặt ở `top: 196px` đè lên biển `"TRÙM PHỐ SÀI GÒN"` giữa bàn cờ; sửa `src/ui/styles.css` & `src/ui/hud.ts` đưa xuống `top: 266px` (và thêm class `.has-event-banner` đẩy xuống `top: 342px` khi chương có bật Sự kiện thành phố để không đè nhau).
  - **Kết quả kiểm tra thật:** Chương 2–4 khóa đúng lúc đầu; hội thoại trước ván (Tiếp theo, Quay lại, Bỏ qua) hoạt động đúng; F5 giữa ván (`Vòng 2/55, Lượt 4`, `1.816 tr`) rồi bấm `▶️ Tiếp tục chơi` khôi phục đúng nguyên trạng 3 người; chơi hết C1 (Vòng 46) đạt `3.643 tr` → màn kết quả thắng đúng (dù `Chú Tư` `6.119 tr` không cướp thắng), hiện hội thoại sau ván và mở khóa `Chương 2: Thương Trường Chợ Lớn` trong `tpsg_campaign_progress` lẫn UI (`c2_cholon.disabled === false`, `c3–c4` vẫn khóa); **`0` lỗi console, `0` lỗi runtime**.
  - Lưu 4 ảnh vào `docs/shots/` (không commit): `campaign-select.png`, `campaign-dialogue.png`, `campaign-ingame.png`, `campaign-result.png`.
  - Kiểm tra lại sau khi sửa: `npm run test:run` đạt **`20/20` file (`116/116` test, exit 0)**; `npm run build` đạt (`0` lỗi). Chờ duyệt, chưa commit.
- **Đã sửa 4 mục sau khi chơi thử 6B phần 2 (đã duyệt, commit & push):**
  1. **Thống nhất công thức Tổng tài sản (`getDisplayNetWorth`):** `6.119 tr` là số đúng theo thiết kế Chiến dịch (`calculateCampaignNetWorth`: nhà/cao ốc tính 100% giá gốc, trừ nợ hoãn), còn `4.994 tr` trên thẻ là do `renderPlayerCard` gọi `calculateNetWorth` cũ (tính 50% giá nhà). Đã thêm `getDisplayNetWorth` trong `src/core/campaign.ts` và dùng chung cho thẻ người chơi, thanh mục tiêu, bảng xếp hạng kết thúc ván (`src/ui/hud.ts`), bảng tài sản (`src/ui/dialogModels.ts`) và tóm tắt file lưu (`src/core/save.ts`). Chế độ tự do giữ nguyên `calculateNetWorth`.
  2. **Header trái không vỡ dòng ở `Vòng 85/85`, `Lượt 999`:** thêm `white-space: nowrap; flex-shrink: 0;` và thu gọn padding/cỡ chữ trên `.side-header`, `.game-meta-row`, `.meta-pill`, `.side-header-actions .btn` (`src/ui/styles.css`).
  3. **Bong bóng thoại không đè khung số nhà/cao ốc:** tăng `.side-players-slot` `gap: 32px` và thu gọn `.ai-speech-bubble` (`top: -23px; height: 20px; font-size: 11px`) trong `src/ui/styles.css`.
  4. **Định dạng số tiền có dấu chấm trong câu kết thúc:** thêm `formatMillions` trong `src/core/campaign.ts` để `endReason` hiển thị `3.643 triệu`.
  - Thêm `docs/shots/` vào `.gitignore`.
  - Bổ sung test thống nhất `getDisplayNetWorth` + file lưu + bảng tài sản + dấu chấm `endReason` trong `tests/campaign.test.ts`.
  - Kiểm tra: `npm run test:run` đạt **`20/20` file (`117/117` test, exit 0)**; `npm run build` đạt (`0` lỗi).
- **Đã hoàn tất Đợt 6C — Thành tích, Đế quân cờ mở khóa, Thống kê cơ bản & Hướng dẫn người mới (chờ duyệt, chưa commit):**
  - Ghi tài liệu thiết kế đã duyệt vào `docs/6C.md`.
  - Thêm `src/data/achievements.ts` (20 thành tích gồm 6 gốc đã duyệt + 12 từ bảng + 2 ẩn mới = 4 ẩn `"???"`; 4 đế quân cờ `motorbike`/`banh_mi`/`canoe`/`gold_tower` mở theo C1–C4; 5 thẻ hướng dẫn người mới), xuất qua `src/data/index.ts`.
  - Thêm `src/core/achievements.ts` (thuần TypeScript, chống ăn gian: chỉ tính ván đúng 1 người chơi + ≥1 AI, không tính file nhập ngoài, không cộng dồn khi tải lại ô lưu nhờ `matchId` + `countedMatchIds` + `matchContributions` lấy `Math.max` theo ván; không có XP/cấp độ), xuất qua `src/core/index.ts`.
  - Cập nhật `src/core/save.ts` (lưu/khôi phục `matchTracking` tương thích ngược v1) và `src/ui/storage.ts` (`tpsg_player_progress`, `version: 1`, tự hồi phục khi hỏng, đồng bộ mở khóa từ `tpsg_campaign_progress`).
  - Cập nhật `src/game/BoardScene.ts` (vẽ 4 đế quân cờ dưới chân dung tròn, luôn thấy rõ mặt nhân vật), `src/game/controller.ts`, `src/ui/hud.ts`, `src/ui/styles.css` (nút `🏆 Thành tích & Quân cờ` ở Setup và `🏆` ở header trái, trang thành tích & thống kê & chọn đế quân cờ, popup mở khóa kiểu Steam, 5 thẻ hướng dẫn có nút `Đã hiểu` / `Tắt hướng dẫn`).
  - Bổ sung `tests/achievements.test.ts` (9 test: đủ 20 thành tích/4 ẩn/6 gốc, 4 đế theo C1–C4, 5 thẻ hướng dẫn, chống ăn gian 1 người/AI/file nhập ngoài, tải lại ô lưu cùng `matchId` không cộng dồn, tự hồi phục dữ liệu hỏng).
  - Kiểm tra: `npm run test:run` đạt **`21/21` file (`126/126` test, exit 0)**; `npx vitest run tests/achievements.test.ts` (`9/9` đạt sau khi sửa typo `step_adjust`); `npm run build` đạt (`0` lỗi).
  - Chụp 2 ảnh thật `1920×1080` (0 lỗi console, tốc độ `4×` + bỏ qua hoạt ảnh) lưu tại `docs/shots/`: `6c-achievements-modal.png` (trang thành tích) và `6c-achievement-popup.png` (popup mở khóa `Chủ đất tập sự`).
- **Đã làm lại giao diện thành tích kiểu Steam (dark) theo yêu cầu duyệt 6C (chờ duyệt, chưa commit):**
  - Di chuyển `steam-achievement.mp3` vào `public/sounds/steam-achievement.mp3` và thêm vào `.gitignore`.
  - Thêm `src/ui/audio.ts` phát `/sounds/steam-achievement.mp3` khi mở khóa thành tích, tự fallback sang tiếng ting Web Audio khi thiếu file/bị chặn, đồng bộ với nút tắt tiếng `🔊`/`🔇` (lưu `tpsg_sound_muted`).
  - Làm lại cửa sổ thành tích (`src/ui/hud.ts`, `src/ui/styles.css`): nền xanh đen chữ sáng (không dùng logo/hình Steam), đầu trang `TRÙM PHỐ SÀI GÒN` + `x/20 đã mở (%)` + thanh tiến độ xanh, 2 tab (`Thành tích` / `Đế quân cờ & Thống kê`), lọc `Tất cả / Đã mở / Chưa mở`, ô tìm kiếm trực tiếp, danh sách 1 cột cuộn được tách `ĐÃ MỞ KHÓA` (ngày giờ bên phải, mới nhất lên trên, icon vuông `56px` viền vàng) và `CHƯA MỞ KHÓA` (icon xám), gom thành tích ẩn thành 1 dòng `Còn N thành tích ẩn`.
  - Dời popup mở khóa sang **góc dưới trái** (`bottom: 24px; left: 24px`) trượt từ dưới lên, không che nút hành động bên phải.
  - Kiểm tra: `npm run test:run` đạt **`21/21` file (`126/126` test, exit 0)**; `npm run build` đạt (`0` lỗi).
  - Chụp lại 2 ảnh thật `1920×1080` (`0` lỗi console, tốc độ `4×` + bỏ qua hoạt ảnh) lưu tại `docs/shots/`: `6c-steam-modal.png` (`2/20 đã mở (10%)`, mới nhất lên trên) và `6c-steam-popup.png` (popup `Thương Gia Khéo Miệng` ở góc dưới trái). Chờ duyệt, chưa commit.
- **Đã hoàn tất Đại tu đợt A (chờ duyệt, chưa commit):**
  - Không đổi luật, **không sửa `src/core/` và `src/ai/`**, giữ nguyên cửa sổ **Thành tích** nền tối (`#16202C`).
  - **1. Biến CSS dùng chung DOM & Phaser:** khai báo đầy đủ bảng màu *Sài Gòn Comic Board — Giấy ấm nét mực*, font `Baloo 2` / `Be Vietnam Pro`, khung, bóng đổ và màu nền 40 ô tại `:root` trong `src/ui/styles.css`; thêm `src/ui/theme.ts` (`readThemeTokens`, `cssHexToNumber`) cho `src/game/BoardScene.ts` và `src/game/controller.ts` đọc trực tiếp từ biến CSS (nền Phaser `transparent: true` để lộ gradient nền trời ban ngày dịu). Đổi tiêu đề bảng phụ sang nền espresso `#3A2C27` chữ kem `#FFF9EC`, đổi `.tile-drawer` sang nền giấy kem `#FFF9EC`.
  - **2. Hệ nút duy nhất đế 3D:** thống nhất `.btn` (`.btn-primary`, `.btn-success`, `.btn-warning`, `.btn-danger`, `.btn-outline`, `.btn-skill`, `.btn-sm`, `.btn-lg`), `.speed-btn` và `.steam-btn` cùng viền `#2B211E`, bo góc, đế 3D và hiệu ứng nhấn `:active` (nút `.steam-btn` giữ tông tối phù hợp modal Thành tích).
  - **3. Thay toàn bộ emoji bằng icon SVG đồng nhất nét:** thêm `src/assets/icons.ts` (`svgIcon`, `iconForSymbol`, `iconDataUri`, nét `1.9px` bo tròn đầu nét); thay toàn bộ emoji trong `src/ui/hud.ts` (159 node AST + các nút/chuỗi động) và 12 icon ô bàn cờ trong `src/game/BoardScene.ts` bằng texture SVG nạp sẵn. Quét lại `src/ui/` và `src/game/`: còn `0` emoji.
  - **4. Kiểm và sửa 2 lỗi:**
    - **Popup ô đất không tự đóng khi vào hội thoại:** nguyên nhân do `renderTileDrawer` chỉ kiểm tra pha game mà không kiểm tra `setupOpen` / `pendingIntroChapterId` / `achievementsModalOpen`, và `renderIntroDialogueModal` / `showSetupModal` / `openAchievementsModal` không xóa `this.drawerHost.innerHTML`. Đã thêm test hồi quy (`shouldHideTileDrawer` trong `tests/dialogModels.test.ts` — fail trước khi sửa, pass sau khi sửa) và sửa tối thiểu ở `src/ui/dialogModels.ts`, `src/ui/hud.ts`.
    - **Lịch sử đấu giá lệch với người dẫn đầu:** kiểm tra `src/core/auction.ts` (`applyPlaceBid` luôn ghi log `type: 'auction'`, `tileIndex`, `actorId`, `amount` chứa `'trả giá'`) và `buildAuctionViewModel` (`src/ui/dialogModels.ts`) — xác nhận **do dữ liệu dựng (mock)**, không phải lỗi logic. Chơi thử thật trên trình duyệt xác nhận người dẫn đầu và `Diễn biến phiên đấu giá` khớp 100%.
    - **Lỗi phát hiện thêm khi chơi thử thật & đã sửa:** nút kỹ năng chủ động (`Bắt xe buýt nhanh`) ở `src/ui/hud.ts` gọi `escapeHtml(label)` khiến lộ raw `<svg>` làm tràn `Bảng hành động`; đã tách `iconName` ra ngoài `escapeHtml(label)`.
  - **Kiểm tra:** `npm run test:run` đạt **`21/21` file (`127/127` test, exit 0)**; `npm run build` đạt (`0` lỗi).
  - **Ảnh kiểm tra thật `1920×1080` (`0` lỗi console, tốc độ `4×`):** `docs/shots/redesign-a-board.png` (bàn cờ + `Bắt xe buýt nhanh` icon SVG sạch, `Đổi đất`/`Thế chấp` gọn trong khung) và `docs/shots/redesign-a-auction.png` (đấu giá thật `Bình Tân`, `53 tr bởi Anh Bảy Liều` khớp dòng đầu diễn biến). Đã commit & push (`12252f4`).
- **Đã hoàn tất Đại tu màn chơi chính — truyền tải bằng HÌNH (chờ duyệt, chưa commit):**
  - Không đổi luật, **không sửa `src/core/` và `src/ai/`**.
  - Nén 4 ảnh từ `src/assets/icons/*.png` sang WebP (`192×192`, xóa watermark góc dưới phải) vào `src/assets/icons/processed/` (`cao-oc.webp`, `nha.webp`, `n1.webp`, `n7.webp`; `8.3–16.3 KB/ảnh`), thêm `src/assets/icons/*.png` vào `.gitignore` và xuất qua `src/assets/gameIcons.ts`.
  - **Thẻ người chơi (`src/ui/hud.ts`, `src/ui/styles.css`):** tiền mặt / tổng tài sản chỉ còn icon + số (bỏ nhãn chữ); kỹ năng & 3 ô thẻ mưu kế là icon tròn (đang hồi thì mờ kèm số vòng); đất sở hữu là ô màu nhóm có hình `nha.webp`/`cao-oc.webp`/`n1.webp`/`n7.webp` hoặc icon SVG bến/tiện ích, rê chuột mới hiện tên đầy đủ.
  - **Nhật ký & số bay:** thu gọn Nhật ký thành 1 nút `Nhật ký` (có badge chưa đọc) mở popover nổi; thêm lớp số bay `#hud-floating-layer` (`+`/`-`) khi tiền người chơi thay đổi.
  - **Sự kiện, thẻ Cơ hội/Khí vận, bảng hành động:** banner sự kiện & thẻ vừa rút hiển thị icon to + con số nổi bật (`×2`, `+30%`, `1v`, `V4`); nút hành động dùng icon to + tối đa 2 từ theo lưới 3 cột (đã sửa lỗi tràn nút `Thế chấp` ở lượt đầu).
  - **Bàn cờ (`src/game/BoardScene.ts`):** vẽ `nha.webp` / `cao-oc.webp` trực tiếp lên dải màu ô đất khi có nhà/cao ốc.
  - **Kiểm tra:** `npm run test:run` đạt **`21/21` file (`127/127` test)**; `npm run build` đạt (`0` lỗi); chụp 2 ảnh thật `1920×1080` (`0` lỗi console, tốc độ `4×`): `docs/shots/main-screen-start.png` và `docs/shots/main-screen-mid.png`. Chờ duyệt, chưa commit.
- **Vòng sửa màn chơi chính (Fluent Emoji màu, thẻ to 1.5×, Chợ Bến Thành giữa bàn — chờ duyệt, chưa commit):**
  - Tải **43 icon màu SVG** từ `microsoft/fluentui-emoji` (MIT) kèm `src/assets/fluent/LICENSE`; không tự vẽ SVG mới.
  - Xuất thêm `src/assets/icons/processed/n7-center.webp` (`512×512`, `67.3 KB`) đặt to giữa bàn thay tranh skyline cũ (`src/game/BoardScene.ts`).
  - Thay toàn bộ icon nét mảnh trên ô bàn cờ, 2 chồng bài `CƠ HỘI`/`KHÍ VẬN`, thẻ người chơi, sự kiện, số bay, nút hành động bằng Fluent Emoji màu to rõ.
  - Bỏ các nhãn mã `T`, `#0`, `>`, `V4`, `1v`; ẩn banner sự kiện khi yên ắng; số vòng hiển thị bằng **đồng hồ cát + số**.
  - Phóng to chân dung (`74px`), tiền/tài sản (`26px`), kỹ năng/thẻ mưu kế tròn (`48px`), ô đất 7 cột (`44px`, tự gọn khi `>14` ô, không cuộn); sửa thêm lỗi chồng mép khi Anh Bảy có 8 ô đất & lỗi badge `Nhật ký` không reset sau `Ván mới`.
  - **Kiểm tra:** `npm run test:run` đạt **`21/21` file (`127/127` test)**; `npm run build` đạt (`0` lỗi); 2 ảnh chụp `1920×1080` tại `docs/shots/main-v2-start.png` và `docs/shots/main-v2-mid.png`. Chờ duyệt, chưa commit.
- **Hoàn tất nốt 3 mục dở từ agent trước (chờ duyệt, chưa commit):**
  - Không hoàn tác thay đổi có sẵn, không sửa `src/core/`, `src/ai/`.
  - **1. Thẻ người chơi không tràn/đè `Bảng hành động` kể cả 28 ô:** chuyển lưới ô đất sang **5 cột** gom nhóm (tối đa 10 nhóm = tối đa 2 hàng, không cuộn/không tràn), chỉnh lại chiều cao & khoảng cách thẻ.
  - **2. Ô đất gom theo nhóm màu:** tận dụng `getOwnedGroupSummaries` / `getUiPropertyGroupKey` (`src/ui/layoutModels.ts`) đã đấu trong `src/ui/hud.ts`, làm nổi bật badge số lượng (`prop-group-count`, góc trên phải) và số nhà/cao ốc (`prop-group-buildings`, góc dưới trái).
  - **3. Banner sự kiện & khung xúc xắc không che Chợ Bến Thành:** hạ `DICE_TRAY_RECT` xuống `y = BOARD_INNER_RECT.y + 374, h = 148` (`src/game/layout.ts`), đặt banner sự kiện ở `top: 262px; height: 50px` (`src/ui/styles.css`), căn giữa `n7-center.webp` (`202×202` tại `y = BOARD_INNER_RECT.y + 266`, `src/game/BoardScene.ts`).
  - **Kiểm tra:** `npm run test:run` đạt **`22/22` file (`130/130` test)** (gồm `tests/mainScreenLayout.test.ts`); `npm run build` đạt (`0` lỗi); chụp 1 ảnh giữa ván `1920×1080` (`Vòng 9`, `0` lỗi console, `0` ảnh lỗi) tại `docs/shots/main-v3-mid.png`. Chờ duyệt, chưa commit.
- **Hoàn tất Đợt hoạt ảnh 1 (4 hiệu ứng theo `docs/REDESIGN.md` mục 4 — chờ duyệt, chưa commit):**
  - Không sửa `src/core/` và `src/ai/`.
  - Dùng chung hệ số tốc độ (`1× = 1`, `2× = 1.6`, `4× = 2.5`), kiểm tra `prefers-reduced-motion`, nội suy số tiền (`getSpeedDivisor`, `scaleAnimationDuration`, `prefersReducedMotion`, `interpolateCashValue`) trong `src/game/animationGuard.ts`.
  - **1. Xúc xắc (`src/game/BoardScene.ts`):** nảy lên, xoay lắc `±18°`, đổi mặt mỗi `60 ms`, khóa về kết quả thật, nén-giãn (`squash & stretch`) khi chạm khay, lóe viền vàng khi đổ đôi, có `createAnimationGuard`.
  - **2. Quân cờ (`src/game/BoardScene.ts`):** nhảy từng ô theo vòng cung (`165 ms` + nghỉ `35 ms`, tăng tốc khi nhảy xa), nén nhẹ lúc đáp (`scaleX: 1.15, scaleY: 0.85`) kèm bụi trắng nhỏ, lóe sáng xanh khi qua ô Xuất phát, có `createAnimationGuard`.
  - **3. Đồng xu bay & số tiền chạy dần (`src/ui/hud.ts`, `src/ui/styles.css`):** 4–6 xu vàng bay vòng cung Bezier từ thẻ người trả sang thẻ người nhận (`750 ms` ở `1×`), số dư `.stat-value.cash` chạy dần ease-out cubic (`650 ms` ở `1×`), giữ số nổi `+`/`-` co dãn theo tốc độ và tự dọn timer/DOM khi hoàn tất hoặc timeout.
  - **4. Nhà / Cao ốc rơi xuống ô kèm khói (`src/game/BoardScene.ts`, `src/game/controller.ts`):** khi xây nhà/cao ốc, rơi từ `y - 26px → y` (`Bounce.Out`, `350 ms` / `500 ms` ở `1×`), kèm vòng khói trắng và rung nhẹ màn hình khi nâng cao ốc (`120 ms, 0.002`), ẩn tạm icon tĩnh phía dưới trong lúc rơi và có `createAnimationGuard`.
  - **Kiểm tra:** `npm run test:run` đạt **`22/22` file (`131/131` test)** (thêm test hệ số tốc độ & nội suy số tiền trong `tests/animationGuard.test.ts`); `npm run build` đạt (`0` lỗi). Không quay chụp, chờ người dùng tự xem và duyệt.
- **Kiểm thử độc lập bằng 3 agent trình duyệt phụ (`1920×1080`, `1×` & `4×`) + 1 vòng sửa (chờ duyệt, chưa commit):**
  - **Phát hiện gốc (Vòng 1):** cả 3 agent đều không bắt được khung giữa hoạt ảnh ở `1×` dù đã tắt `Bỏ qua`. Kiểm tra Win32 API xác nhận `SPI_GETCLIENTAREAANIMATION = False` trên máy Windows này khiến Chrome luôn báo `prefers-reduced-motion: reduce`, làm game tự bỏ qua cả 4 hoạt ảnh.
  - **4 mục đã sửa (chỉ 1 vòng, không sửa `src/core/` và `src/ai/`):**
    1. Chỉ bỏ qua hoạt ảnh theo nút **`Bỏ qua`** trong game (bỏ tự chặn theo `prefers-reduced-motion` ở `BoardScene.ts`, `hud.ts`, `styles.css`).
    2. Chỉnh `.player-card-visual` lên `314px` & `.prop-swatch-visual` về `46px` (`styles.css`) để hết tràn chip nhóm khi có `≥ 6` nhóm đất (đo lại: `overflowPx = -13.33px`).
    3. Reset `logUnreadCount = 0` & `logPopoverOpen = false` khi bắt đầu ván mới ở cả Chơi tự do và Chiến dịch (`hud.ts`).
    4. Thêm chữ nổi **`+200`** ở ô Xuất phát, viền sáng quanh ô vừa xây nhà/cao ốc và kéo nhẹ thời gian lóe viền vàng khi đổ đôi (`BoardScene.ts`).
  - **Kiểm tra:** `npm run test:run` đạt **`22/22` file (`131/131` test)**; `npm run build` đạt (`0` lỗi); 3 agent chấm lại độc lập (không lỗi console/runtime). Chờ duyệt, chưa commit.
- **Đã duyệt & commit Đợt hoạt ảnh 1 (`69203a2`) + Vòng tinh chỉnh (`77252b9`):**
  - Không sửa `src/core/` và `src/ai/`.
  - **1.** Tiền & badge `+X` của người nhận chỉ chạy khi đồng xu đầu tiên chạm thẻ (`coin-hit-pulse`), có `cashAnimGen` chống ghi đè số cũ; tăng kích thước xu lên `34px` kèm bóng sáng vàng (`src/ui/hud.ts`, `src/ui/styles.css`).
  - **2.** Tăng độ đậm & giữ lâu hơn cho viền sáng ô vừa xây (`950ms → 1200ms` + giữ `280ms`, fill nhẹ) và viền vàng đổ đôi (`650ms → 920ms` + giữ `260ms`, 3 lớp nét); rút nhẹ pha lắc xúc xắc ở `1×` (`8×60ms → 6×50ms`, squash `130ms`) (`src/game/BoardScene.ts`).
  - **3.** Qua Xuất phát chờ `~400ms` (co dãn theo `1×/2×/4×`, `0ms` khi `Bỏ qua`) sau khi đáp/`+200` mới mở modal `tactic_choice` (`src/game/controller.ts`, `src/ui/hud.ts`).
  - **Kiểm tra:** `npm run test:run` đạt **`22/22` file (`131/131` test)**; `npm run build` đạt (`0` lỗi).

## Việc còn lại của Giai đoạn 6 & 7 để đạt bản demo `v0.8`
### Giai đoạn 6 (ĐÃ HOÀN TẤT — commit `a093c4a`)
- [x] **Mục 1 (`9842383`):** Kiểm tra xuất/nhập file lưu & tải lại giữa ván khi bật đủ 3 tính năng (kỹ năng, sự kiện, thẻ mưu kế) + thành tích (`tests/saveLoad.test.ts` **7/7**).
- [x] **Mục 2 (đã chơi thử trình duyệt `1920×1080`, `4×` + `Bỏ qua`, `0` lỗi console, `0` lỗi chặn game):**
  - **C2 — Chợ Lớn (`c2_cholon.json`):** chơi tới Vòng `7/85`, lưu/tải **Ô lưu 1** khôi phục chính xác trạng thái.
  - **C3 — Bờ sông Sài Gòn (`c3_riverside.json`):** chơi tới Vòng `7/85`, chu kỳ sự kiện 4 vòng đúng, banner cách thanh mục tiêu `8px` không đè.
  - **C4 — Trung tâm (`c4_downtown.json`):** chơi tới Vòng `7/60`, cả 4 người có sẵn 1 Thẻ mưu kế, cập nhật thứ hạng động `#1→#3→#2`.
- [x] **Mục 3 (`a093c4a`):** Dọn thuật ngữ kỹ thuật (`PRNG`, `(.json)`, `Seed`), đồng bộ font/viền *Setup*, *Chiến dịch*, *Thành tích* (`#16202C` + viền vàng `#F2A900`); chuyển `tests/campaignSimulation.test.ts` sang `npm run test:sim` (giữ nguyên toàn bộ ngưỡng). Kiểm tra trực quan 4 màn hình `1920×1080` (`0` lỗi console); `test:run` **`21/21` (`128/128`, exit 0)**; `build` đạt; `test:sim` `campaignSimulation` **4/4** đạt (`63.8% / 38.4% / 30.6% / 19.0%`).

### Giai đoạn 7 (Hoạt ảnh đợt 2, Âm thanh, Cân bằng, Sửa lỗi)
- [x] **Chặng 1 — Đợt hoạt ảnh 2 & sửa nút `4×`/`Bỏ qua` (không sửa `src/core/`, `src/ai/`):**
  - **Mua đất** (`BoardScene.ts`, `controller.ts`, `hud.ts`, `styles.css`): dải màu chủ sở hữu quét ngang/dọc theo mép ô (`320ms`), dấu mini **`ĐÃ MUA`** nảy `Back.Out`, thẻ nhân vật nháy viền màu (`is-buy-flash`).
  - **Nâng cao ốc** (`BoardScene.ts`): 4 nhà xanh gom vào tâm dải màu (`220ms`) rồi bùng thành cao ốc đỏ rơi `Bounce.Out` kèm 8 vòng khói + viền sáng đỏ + rung nhẹ màn hình (`120ms, 0.002`).
  - **Phá sản** (`BoardScene.ts`, `controller.ts`, `hud.ts`, `styles.css`): dấu đỏ nghiêng `-12°` **`PHÁ SẢN`** dập xuống thẻ (`stampIn`), rung khung thẻ (`3px`), chân dung xám, ô đất cũ nhấp nháy đỏ (`450ms`).
  - **Chiến thắng** (`hud.ts`, `styles.css`): tia sáng xoay nhẹ (sunburst) sau chân dung người thắng, cúp nảy `Back.Out`, pháo giấy confetti từ 2 cạnh (`36` mảnh tự dọn sau `4.2s`), thêm nút **`Xem lại bàn cờ`** / **`Bảng kết quả`**.
  - **Nút `4×` và `Bỏ qua`:** tách helper thuần `getSpeedButtonStates` (`src/game/animationGuard.ts`) bảo đảm nạp file lưu có `{ speedMultiplier: 4, skipAnimations: true }` cũng không bao giờ sáng cùng lúc; bật **`Bỏ qua`** tắt toàn bộ hoạt ảnh đợt 1 & 2.
- [x] **Chặng 2 — Âm thanh & Nhạc nền (commit `574b88f`, không sửa `src/core/`, `src/ai/`, không tải asset ngoài):**
  - Gắn đủ 5 file WAV sẵn có trong `src/assets/sounds/` vào `src/ui/audio.ts` qua Vite import: `buy-property.wav` (mua đất / thắng đấu giá), `pay-rent.wav` (trả thuê), `receive-rent.wav` (nhận thuê), `collect-start-money.wav` (qua Xuất phát), `bankrupt.wav` (phá sản).
  - Bổ sung 4 SFX tự tổng hợp Web Audio: xúc xắc, đổ đôi, xây nhà/cao ốc, thắng ván; thêm nhạc nền ngũ cung Sài Gòn dịu, lặp mượt, chỉ mở khóa & phát sau thao tác bấm/phím đầu tiên.
  - Popover âm thanh từ nút loa ở header phải: tắt/bật và thanh chỉnh âm lượng riêng cho **Nhạc nền** & **Hiệu ứng (SFX)**, lưu `tpsg_audio_settings` (tương thích `tpsg_sound_muted` cũ).
  - Chống chồng dồn âm thanh ở `2×`/`4×`/`Bỏ qua` bằng `getEffectiveSfxCooldown` + tua/chặn phát trùng mỗi khóa (`tests/audioSettings.test.ts`).
- [x] **Chặng 3 — Làm gọn 5 hộp thoại & nhãn sự kiện `"Sắp tới"` / `"Đang diễn ra"` (không sửa `src/core/`, `src/ai/`):**
  - Mỗi hộp có thanh đầu màu + icon lớn riêng: **Đấu giá** (cam vàng + búa + chip lịch sử 1 dòng, không hiện số tiền còn lại âm), **Đổi đất** (xanh ngọc + avatar chọn đối tác + khóa `🔒 N5`), **Thế chấp & Tài sản** (xanh xám ngân hàng + 4 KPI icon + thanh màu bên trái từng dòng), **Xử lý nợ** (đỏ + thanh tiến độ trả nợ `current / debt`, khớp số nợ với Bảng hành động), **Chọn thẻ mưu kế** (tím + **3 lá bài comic dựng đứng** theo màu từng lá).
  - Thêm nhãn chữ **`Sắp tới`** / **`Đang diễn ra`** vào banner sự kiện thành phố (áp dụng cho C3 và mọi ván bật Sự kiện).
  - Sửa lỗi 4 ô KPI dính/gãy chữ trên modal **Thế chấp & Tài sản** (`.compact-kpi-grid .metric-icon-card > div`).
  - **Kiểm tra:** `npm run test:run` đạt **`22/22` file (`132/132` test, exit 0)**; `npm run build` đạt (`0` lỗi); 6 ảnh `1920×1080` (`0` lỗi console) lưu tại `docs/shots/ch3-{auction,trade,asset,debt,tactic,event-banner}.png`.
- [ ] **Cân bằng (`npm run test:sim` & Chiến dịch):**
  - Xử lý **`fullBalanceSimulation.test.ts` đang hòa `10,50% > 10%`** (seed `20260555`) mà **không nới ngưỡng test**.
  - **Chiến dịch C4 (Trung tâm):** snowball quá nhanh (mới Vòng 7 AI Anh Bảy đã xây 9 nhà N4, Cô Sáu xây 2 nhà N8 đạt `1.990 tr` ở giới hạn `60` vòng).
  - **Chiến dịch C3 (Bờ sông Sài Gòn):** cần thêm nhãn chữ rõ ràng cho sự kiện báo trước / đang diễn ra (hiện mới chỉ phân biệt bằng màu nền + đồng hồ cát).
- [ ] **Làm gọn UX các modal chính** theo `docs/REDESIGN.md`: *Đấu giá*, *Chọn thẻ mưu kế* (3 lá bài comic), *Xử lý khoản nợ* (thanh tiến độ trả nợ), *Đề nghị đổi đất*, *Thế chấp & Quản lý tài sản*.
- [ ] **Chốt bản demo `v0.8`:** chạy sạch `npm run test:run`, `npm run test:sim` (5/5 đạt), `npm run build`; chơi thử trọn vẹn ở `1920×1080` (`0` lỗi console); cập nhật version `0.8.0` trong `package.json` và commit.
