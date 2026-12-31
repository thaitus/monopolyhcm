# REDESIGN — Trùm Phố Sài Gòn

> **Tài liệu định hướng mỹ thuật, sửa lỗi UI/UX và đặc tả hoạt ảnh**  
> **Nền tảng:** Web PC (`1920×1080`, co giãn khớp 16:9) • **Công nghệ:** TypeScript + Phaser 3 + HTML/CSS  
> **Ràng buộc:** Giữ nguyên 100% luật chơi cốt lõi (`src/core/`), không dùng hình ảnh/nội dung Monopoly, chữ tiếng Việt rõ ràng ở mọi kích thước, giữ cửa sổ **Thành tích** theo phong cách tối.

---

## 1. Chẩn đoán vấn đề hiện tại

1. **Lệch chất mỹ thuật giữa nhân vật và thế giới game:** 4 chân dung đã chốt vẽ theo phong cách comic cel-shaded viền nâu mực đậm, nhưng tranh giữa bàn cờ vẫn là vector phẳng đơn giản và khung UI mang dáng web SaaS/Tailwind trắng xám.
2. **Loạn hệ sáng/tối và kiểu viền nút:** Nút `Đóng` và các nút hành động không đồng nhất độ dày viền hay đổ bóng giữa các màn hình (popup chi tiết ô đất nền tối chọi với bàn cờ sáng; trong cùng modal Đấu giá có nút viền dày, nút không viền).
3. **Lộ chất "app quản trị / dev tool":** Các modal *Đề nghị đổi đất*, *Thế chấp*, *Chọn thẻ mưu kế*, *Lưu & Tải* dày đặc chữ, bố cục dạng form hành chính; còn lộ thuật ngữ kỹ thuật (`PRNG`, `(.json)`) trực tiếp trên giao diện người chơi.
4. **Quá tải vi thông tin (micro-clutter):** Thẻ nhân vật nhét nhiều lớp nhãn nhỏ; trên dải màu ô đất, nhà và cao ốc chỉ là các ô vuông nhỏ khó phân biệt nhanh.
5. **Dùng lẫn emoji hệ điều hành làm icon game:** Trộn `🏆`, `💾`, `🎲`, `🏠`, `🤝`, `🃏`, `🔥` khiến nét vẽ thiếu đồng bộ giữa các trình duyệt/HĐH.
6. **Bug thị giác & mâu thuẫn hiển thị:**
   - Nền sau của hộp thoại *Hội thoại Chương 1* bị kẹt popup chi tiết ô đất chưa tự đóng.
   - Modal *Phiên đấu giá* tự mâu thuẫn: phía trên báo người dẫn đầu (`180 tr`), nhưng khung diễn biến ghi *"Chưa có lượt trả giá nào."*
   - Toast mở khóa thành tích nhảy đè lên đáy *Nhật ký Sài Gòn*.
7. **Khoảnh khắc cao trào bị hụt:** Rút thẻ *Cơ hội/Khí vận* phẳng như thông báo web; màn *Chiến thắng* sau ván dài quá đơn điệu.
8. **Kỹ thuật bộ 4 ảnh chân dung:** File gốc `2048×2048` nặng 5–6 MB/ảnh; riêng `anh-bay.png` còn dính dấu kim cương watermark mờ ở cổ tay áo góc dưới phải.

---

## 2. Hệ thống thiết kế thống nhất: "Sài Gòn Comic Board — Giấy ấm nét mực"

Lấy **4 chân dung nhân vật** làm gốc thẩm mỹ để đồng bộ toàn bộ bàn cờ, HUD và hộp thoại.

### 2.1. Bảng màu chuẩn (CSS Variables gợi ý)

```css
:root {
  /* Nền tổng thể (Ban ngày dịu, có thể phủ halftone mờ 6%) */
  --bg-sky-top: #D5EAF6;
  --bg-sky-mid: #E7F2F7;
  --bg-sky-bot: #F6EDDA;

  /* Bề mặt sáng (Bàn cờ, thẻ nhân vật, modal chính) */
  --surface-paper: #FFF9EC;
  --surface-well: #F6EBD4;
  --surface-mortgaged: #ECE5D8;
  --ink-outline: #2B211E;
  --header-espresso: #3A2C27;
  --text-main: #2B211E;
  --text-muted: #645850;

  /* Hộp Cúp Đêm Sài Gòn (Dành riêng cho Thành tích & Toast thành tích) */
  --dark-bg: #16202C;
  --dark-card: #1F2D3D;
  --dark-border: #334155;
  --dark-accent: #F2A900;
  --dark-text: #FFF9EC;

  /* Màu ngữ nghĩa & hành động */
  --cta-primary: #1B85C9;
  --cta-primary-base: #115C8D;
  --cta-confirm: #1F9D63;
  --cta-confirm-base: #146B43;
  --cta-warn: #F2A900;
  --cta-warn-soft: #FFF3C4;
  --cta-danger: #D94336;
  --cta-danger-base: #A32A20;

  /* 8 nhóm màu ô đất */
  --group-n1: #9C6644;
  --group-n2: #45A7D8;
  --group-n3: #E3689F;
  --group-n4: #EB8432;
  --group-n5: #DC4C3E;
  --group-n6: #E6AD1A;
  --group-n7: #239B63;
  --group-n8: #3354A6;

  /* 4 màu nhận diện nhân vật */
  --player-minh: #1B85C9;
  --player-cosau: #D9468F;
  --player-chutu: #1F9D63;
  --player-anhbay: #E66D1F;
}
```

### 2.2. Typography (Google Fonts hỗ trợ tiếng Việt)

* **Tiêu đề, banner, nút chính:** `Baloo 2` (weight `700`, `800`).
* **Tên ô đất, thông số, giá tiền, nhật ký:** `Be Vietnam Pro` (weight `500`, `600`, `700`, `800`), bật `font-variant-numeric: tabular-nums` cho mọi cột số tiền.

### 2.3. Khung, Bóng đổ & Nút bấm

* **Thẻ bên & HUD:** `border: 2.5px solid #2B211E`, `border-radius: 16px`, bóng cứng `box-shadow: 0 5px 0 rgba(43, 33, 30, 0.20)`.
* **Modal giữa màn hình:** `border: 4px solid #2B211E`, `border-radius: 24px`, `box-shadow: 0 12px 0 #2B211E`, nền sau phủ `rgba(24, 34, 46, 0.58)` + `backdrop-filter: blur(4px)`.
* **Thanh tiêu đề bảng phụ:** nền espresso `#3A2C27`, chữ kem `#FFF9EC`.
* **Nút bấm thống nhất (1 hệ duy nhất):**
  * **Nút chính (CTA):** viền `#2B211E` dày `2.6–3px`, `border-radius: 12–14px`, đế 3D dày `4–5px` theo màu đậm hơn cùng tông; khi nhấn (`:active`) dịch `translateY(3px)` và rút bóng.
  * **Nút phụ:** nền kem `#EFE3CC` hoặc vàng nhạt `#FFE08A`, cùng độ dày viền và đế cứng `3–4px`.
  * **Nút khóa (`disabled`):** giảm bão hòa, giữ nguyên viền.

### 2.4. Icon & Hình minh họa

* Loại bỏ toàn bộ emoji hệ điều hành ở HUD, nút bấm, tab và trạng thái.
* Dùng bộ **icon SVG đồng nhất** nét `#2B211E` dày `1.5–1.8px` (nhà xanh, cao ốc đỏ, bến xe, sân bay, điện, nước, xu, cúp, lưu file).
* Tranh nền giữa bàn cờ tô viền nâu mảnh `#5E4538`, tông giấy kem nắng ấm dịu mắt để hài hòa với 4 chân dung comic.

---

## 3. Bảng rà soát & Kế hoạch sửa từng màn hình

| Màn | Vấn đề | Đề xuất sửa | Ưu tiên | Độ khó |
| :--- | :--- | :--- | :---: | :---: |
| **Chơi tự do** | Nhét mô tả kỹ năng dài trong từng ô ghế; viền nút không đều; trộn emoji với dropdown mặc định. | Đổi thành 4 thẻ chọn nhân vật có avatar lớn, rút kỹ năng còn 2 dòng ngắn (rê chuột/bấm `?` xem chi tiết); đồng bộ style dropdown/checkbox theo viền `#2B211E`. | **Nên** | Trung bình |
| **Chiến dịch** | Nhiều chữ sát nhau, nút `Quay lại` viền đen thô lệch nút xanh `BẮT ĐẦU CHƯƠNG 1`. | Hiển thị 4 thẻ chương dạng lộ trình có khóa/sao tiến độ; chuẩn hóa 1 nút CTA xanh và 1 nút phụ kem cùng quy cách đế 3D. | **Nên** | Trung bình |
| **Hội thoại Chương 1** | Nền sau còn mở kẹt popup chi tiết ô đất; hộp thoại phẳng như alert. | Tự đóng mọi popup ô đất khi mở cảnh hội thoại; nâng cấp thành khung thoại kiểu visual-novel comic (chân dung lớn nhô khỏi viền). | **Bắt buộc** | Dễ |
| **Bàn cờ chính** | Tranh nền lệch phong cách; nhà/cao ốc li ti khó đọc; ký hiệu chủ đè dải màu; chip sổ đỏ chật. | Thay tranh giữa bàn tông pastel viền nâu; dùng icon SVG nhà xanh / cao ốc đỏ rõ nét; đổi dấu sở hữu thành dải màu mỏng ở mép ngoài ô; rút gọn chip sổ đỏ có chấm màu + `TC` nét đứt khi thế chấp. | **Bắt buộc** | Trung bình |
| **Rút thẻ Cơ hội / Khí vận** | Thẻ bung ra phẳng như banner thông báo. | Tạo 2 chồng bài có bóng xếp lớp ở 2 bên; khung thẻ giữa bàn có tiêu đề, dải màu đúng bộ bài và nút hành động rõ ràng. | **Nên** | Dễ |
| **Popup chi tiết ô đất** | Nền tối đen chọi với bàn cờ sáng và các modal sáng khác. | Chuyển về nền giấy kem `#FFF9EC`, thanh đầu dùng đúng màu nhóm đất; giữ duy nhất cửa sổ **Thành tích** theo kiểu tối. | **Bắt buộc** | Dễ |
| **Toast mở khóa thành tích** | Nhảy đè lên đáy *Nhật ký Sài Gòn*, che dòng log mới nhất. | Giữ phong cách tối vàng-navy đồng bộ với Thành tích, chuyển vị trí sang **góc trên giữa** (dưới thanh HUD) hoặc trượt góc trên phải, tự ẩn sau 3.5s. | **Nên** | Dễ |
| **Đấu giá công khai** | Lỗi mâu thuẫn lịch sử đấu giá (có người dẫn đầu nhưng ghi chưa có lượt trả giá); nặng chữ; nút không đều viền. | Sửa bug đồng bộ lịch sử đấu giá; biến 4 ô người chơi thành 4 bục chân dung nổi bật `ĐANG RA GIÁ` / `DẪN ĐẦU`; rút gọn diễn biến thành dải chip ngang 1 dòng; chuẩn hóa viền nút `Trả giá` và `Bỏ lượt`. | **Bắt buộc** | Trung bình |
| **Đề nghị đổi đất** | Cảm giác form hành chính; cảnh báo *"Bán nhà nhóm N5 trước"* quá nhỏ. | Bổ sung avatar nhỏ ở thanh chọn đối tác; nhóm tài sản theo màu N1–N8; chuyển cảnh báo khóa thành huy hiệu xám có icon khóa; giữ bảng so sánh Được/Mất trực quan. | **Nên** | Trung bình |
| **Thế chấp & Quản lý tài sản** | Giống bảng admin quản trị (4 thẻ KPI xám + nút màu chói lẫn emoji). | Thêm thanh màu nhận diện bên trái mỗi dòng theo nhóm đất, gom nhóm Đang xây / Sẵn sàng thế chấp / Đang thế chấp; đồng bộ nút đế 3D. | **Để sau** | Trung bình |
| **Xử lý khoản nợ** | Thân bảng khô khan, thiếu phân cấp áp lực tiến độ trả nợ. | Thêm **thanh tiến độ trả nợ** (ví dụ `120 / 450 tr — còn thiếu 330 tr`) ở đầu modal; giữ nút đỏ nổi bật cho phá sản kèm xác nhận bước 2. | **Nên** | Dễ |
| **Chọn thẻ mưu kế** | 3 cột trắng phẳng như bảng giá gói cước SaaS. | Vẽ thành 3 **lá bài comic dựng đứng** có dải màu đầu lá riêng, icon minh họa lớn, chữ tác dụng gọn 2–3 dòng và hiệu ứng nhấc nhẹ khi hover. | **Nên** | Dễ |
| **Lưu & Tải ván đấu** | Lộ thuật ngữ kỹ thuật (`PRNG`, `(.json)`) ngay dòng mô tả. | Viết lại lời dẫn đời thường (*"Lưu tự động sau mỗi lượt • Tải file để sao lưu hoặc chơi máy khác"*); đổi tên nút thành `Xuất bản lưu` / `Nhập bản lưu`. | **Nên** | Dễ |
| **Thành tích của bạn** | Đã gọn và đúng ý nền tối, chỉ hơi lạc font và nút `Đóng`. | **Giữ nguyên nền tối `#16202C`**, đổi font sang `Baloo 2` / `Be Vietnam Pro`, thêm viền vàng nhấn cho cúp đã mở và đồng bộ nút `Đóng`. | **Để sau** | Dễ |
| **Màn kết thúc / Chiến thắng** | Quá đơn điệu sau ván đấu dài (thẻ trắng + bảng 4 dòng). | Dựng bục vinh quang comic với chân dung lớn người thắng + confetti, tổng kết 3 chỉ số nổi bật (tiền thuê to nhất, số cao ốc, số phiên đấu giá thắng) + nút `Chơi ván mới` & `Xem lại bàn cờ`. | **Nên** | Trung bình |
| **Assets 4 chân dung** | File `2048×2048` nặng 5–6 MB; `anh-bay.png` dính watermark mờ ở cổ tay áo. | Xóa watermark trên `anh-bay.png`; xuất bản runtime `512×512` (thẻ/modal) và `128×128` (quân cờ) định dạng WebP/PNG nén. | **Bắt buộc** | Dễ |

---

## 4. Đặc tả hoạt ảnh & hiệu ứng (Phaser 3 + HTML/CSS)

> Thời lượng dưới đây tính ở tốc độ **`1×`**. Khi bật **`2×`** chia `1.6`; khi bật **`4×`** chia `2.5`. Tôn trọng `prefers-reduced-motion`.

| Sự kiện | Chuyển động & Hiệu ứng | Thời lượng & Easing | Triển khai kỹ thuật |
| :--- | :--- | :--- | :--- |
| **Đổ xúc xắc** | 2 viên nảy lên, xoay lắc ±18°, rơi xuống chạm khay có nén-giãn (*squash & stretch*); lóe viền vàng khi đổ đôi. | `480–600 ms`, `Cubic.Out` | Phaser Tween hoặc CSS `@keyframes` xoay + đổi mặt mỗi `60 ms` rồi khóa về kết quả thật. |
| **Quân cờ di chuyển** | Nhảy cóc từng ô theo vòng cung (`arc`), lúc đáp nén nhẹ `scaleX: 1.15, scaleY: 0.85` kèm bụi trắng nhỏ; qua **Xuất phát** lóe sáng xanh lá. | `150–190 ms / ô`, nghỉ `35 ms` (`Quad.Out`) | Phaser Tween nối chuỗi theo tọa độ tâm ô; tăng tốc mượt khi nhảy xa (Bắt xe buýt nhanh). |
| **Mua đất** | Dải màu chủ sở hữu quét ngang dọc mép ô (`scaleX: 0 → 1`), dấu mini *"ĐÃ MUA"* nảy nhẹ, thẻ nhân vật nháy viền màu chữ ký. | `320 ms`, `Back.Out` | Phaser Graphics + Tween scale, kèm CSS `pop` cho chip sổ đỏ mới ở thẻ bên. |
| **Xây nhà / Cao ốc** | Nhà rơi từ trên (`y - 26px → y`) kèm khói trắng nhẹ; nâng **cao ốc** thì 4 nhà gom vào giữa rồi bùng thành cao ốc đỏ kèm rung nhẹ bàn cờ (`2px`). | `350 ms` (nhà) / `500 ms` (cao ốc), `Bounce.Out` | Phaser Particle emitter tái sử dụng (5–8 vòng khói) + `cameras.main.shake(120, 0.002)`. |
| **Tiền bay (thu/chi)** | Chữ nổi `+450 tr` (xanh) / `-450 tr` (đỏ) bay lên + mờ dần ngay trên quân cờ; 3–6 xu vàng bay vòng cung từ thẻ người trả sang thẻ người nhận; số dư nhảy kiểu đồng hồ. | `750 ms` (xu) / `650 ms` (nhảy số) | Overlay DOM/SVG cố định theo tọa độ màn hình (khớp canvas ở mọi tỷ lệ). |
| **Phá sản** | Con dấu đỏ nghiêng `-12°` **`PHÁ SẢN`** dập xuống thẻ nhân vật kèm rung khung (`3px`); chân dung chuyển xám (`grayscale(100%)`), ô đất cũ nhấp nháy trả về ngân hàng/chủ nợ. | `650 ms` dập dấu + `400 ms` chuyển màu ô | CSS class `.is-bankrupt` + `@keyframes stampIn`. |
| **Chiến thắng** | Pháo giấy (confetti theo 4 màu nhân vật + vàng) bắn từ 2 cạnh modal; tia sáng xoay nhẹ sau chân dung người thắng, cúp nảy `Back.Out`. | `3–4 giây` (hoặc lặp nhẹ tới khi bấm nút) | HTML Canvas/Phaser particle layer gọn nhẹ phía sau modal. |

---

## 5. Thứ tự triển khai khuyến nghị

1. **Đợt 1 (Bắt buộc — dọn bug & đồng bộ nền móng):**
   - Nén 4 ảnh chân dung (`512×512` & `128×128`), xóa watermark trên `anh-bay.png`.
   - Áp CSS tokens **Sài Gòn Comic Board** (màu giấy kem, viền `#2B211E`, font `Baloo 2` + `Be Vietnam Pro`, bộ nút đế 3D).
   - Sửa 3 bug hiển thị: tự đóng popup ô đất khi mở Hội thoại Chương 1, sửa lịch sử Đấu giá, đổi vị trí Toast thành tích.
   - Chuyển popup chi tiết ô đất sang nền sáng; nâng cấp icon nhà/cao ốc và dải sở hữu trên bàn cờ chính.
2. **Đợt 2 (Nên — nâng cảm giác game indie):**
   - Làm lại UI các modal *Đấu giá*, *Chọn thẻ mưu kế*, *Xử lý khoản nợ*, *Chiến thắng*, *Lưu & Tải*.
   - Thay toàn bộ emoji HUD/nút bằng SVG icon đồng bộ; cập nhật tranh nền Sài Gòn dịu nét nâu.
   - Gắn bộ hoạt ảnh & hiệu ứng (xúc xắc, quân nhảy, mua đất, xây nhà, tiền bay, phá sản, confetti).
3. **Đợt 3 (Để sau — hoàn thiện chi tiết):**
   - Tinh chỉnh font/viền cho cửa sổ *Thành tích* nền tối và làm gọn bảng *Thế chấp & Quản lý tài sản*.