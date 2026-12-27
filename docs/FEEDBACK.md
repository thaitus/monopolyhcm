# Nghị luận trải nghiệm thực tế: Trùm Phố Sài Gòn (Góc nhìn khách hàng)

> **Bối cảnh đánh giá:** Chơi trực tiếp trên trình duyệt (`1920×1080` và `1280×720`), thao tác chuột/phím thật 100% từ màn hình mở đầu xuyên suốt **9 vòng đấu (33 lượt)** — 1 người chơi đấu 3 AI (Cô Sáu mức Khó, Chú Tư & Anh Bảy mức Thường), bật đầy đủ **Kỹ năng nhân vật + Sự kiện thành phố + Thẻ mưu kế**. Trải nghiệm đủ: đổ xúc xắc (nút bấm, bấm khay giữa bàn, phím Space), mua đất, 3 phiên đấu giá, thế chấp/chuộc đất, thương lượng đổi đất, xài kỹ năng chủ động, qua Xuất phát chọn & dùng thẻ mưu kế, đón 2 đợt sự kiện thành phố và AI xây nhà hàng loạt.

---

## Tổng kết ngắn gọn: Không tô hồng

Nếu chấm ở góc độ **bài tập kỹ thuật phần mềm**, dự án làm rất sạch: `0` lỗi console suốt 33 lượt, luật chạy chuẩn, co giãn màn hình không vỡ, chữ tiếng Việt ngang dễ đọc.

Nhưng nếu chấm ở góc độ **một khách hàng bỏ thời gian ra chơi game giải trí trên web**, cảm giác thật sự hiện tại là: **đang thao tác trên một trang Web App quản lý bảng biểu có gắn bàn cờ ở giữa, chứ chưa phải đang chơi một game hoạt hình Sài Gòn sống động.** Game đúng luật nhưng **thiếu lực thị giác, thiếu phản hồi cảm xúc, nhịp chờ AI gây sốt ruột, và khâu thương lượng/dùng kỹ năng còn gây ức chế cho người chơi.**

Dưới đây là toàn bộ những điểm chê thẳng tay từ trải nghiệm cầm chuột chơi thật.

---

## 1. Đồ họa & Thị giác: Sạch kiểu "form văn phòng", thiếu chất game

1. **Giao diện popup và thẻ bài nhìn như trang thanh toán / dashboard quản trị:**
   - Hầu hết modal (**Thế chấp**, **Đổi đất**, **Chọn thẻ mưu kế**, **Chỉnh ±1 bước**) đều là khung trắng phẳng, viền xám mảnh, chữ đen đều đều.
   - Tệ nhất là **Thẻ mưu kế**: mang tiếng là "rút thẻ mưu kế", nhưng mở lên chỉ là **3 cái hộp `div` trắng trơn chứa đoạn văn bản**, không có lấy một hình minh họa, không có viền màu hay mặt bài phân biệt từng loại thẻ. Cảm giác y hệt đang chọn phương thức giao hàng khi mua sắm online.
   - Popup **Thế chấp & Quản lý tài sản** đặt tới **2 nút `Đóng`** (một nút góc trên phải, một nút to dưới đáy) rất thừa thãi và đậm mùi form admin.

2. **Nhà và Cao ốc trên bàn cờ vẽ quá sơ sài, thậm chí tiệp màu với dải đất:**
   - Tới Vòng 7–9 khi AI xây 15–19 căn nhà trên bàn cờ, nhìn vào các khu *Thảo Điền – Thủ Thiêm – Phú Mỹ Hưng* hay *Quận 6 – Quận 8 – Chợ Lớn* hoàn toàn **không thấy cảm giác phố xá mọc lên**.
   - Lý do: mỗi căn nhà chỉ là một **ô vuông phẳng `10×10 px` màu xanh lá (`#16A34A`)** đặt nằm lọt thỏm bên trong dải màu nhóm đất, không có hình mái nhà hay bóng khối. Đặt ô vuông xanh lá lên dải màu vàng nhìn như đèn LED báo hiệu; còn nếu xây trên nhóm **N7** (dải màu xanh lá `#22C55E`) hoặc đặt cao ốc màu đỏ (`#DC2626`) lên nhóm **N5** (dải màu đỏ `#EF4444`) thì **gần như trùng màu nền**.

3. **Nhận diện "ai đang làm chủ khu nào" trên bàn cờ quá yếu:**
   - Dấu chủ sở hữu hiện tại là một mẩu kẹp nhỏ xíu ở sát mép đen ngoài cùng bàn cờ, in chữ cái/số viết tắt (`M`, `6`, `4`, `7`).
   - Khi bàn cờ có 15–20 ô đã có chủ, người chơi liếc mắt qua bàn cờ **không thể đọc nhanh cục diện lãnh thổ** (ai đang độc chiếm khu nào, khu nào nguy hiểm không nên bước vào). Ngay trong `docs/ART.md` mục 7 từng đề ra *"Dấu chủ sở hữu có hình đầu nhân vật"*, nhưng thực tế trên màn hình lại tụt xuống thành mẩu chữ `M / 6 / 4 / 7` bé tí.

4. **Chip bất động sản trên thẻ người chơi (`3`, `8`, `21`) đánh đố trí nhớ khách hàng:**
   - Để chống tràn thẻ khi sở hữu 20 ô đất, UI thu toàn bộ tài sản thành các cục vuông tí hon `31×23 px` chỉ ghi con số thứ tự ô (`3`, `8`, `13`, `21`).
   - Vấn đề chí mạng: **trên 40 ô của bàn cờ KHÔNG HỀ IN số thứ tự `#1..#39`!** Đầu và giữa ván (khi mỗi người chỉ có 1–6 mảnh đất, khoảng trắng trên thẻ còn thừa rất nhiều), nhìn vào thẻ đối thủ thấy `[11] [13] [14] [23] [39]`, người chơi bình thường **mù tịt** không biết đối thủ đang nắm những quận nào nếu không phải rê chuột vào từng ô vuông một để đọc `title` tooltip mặc định của trình duyệt (vốn còn bị trễ ~0,5 giây mới hiện).

5. **Lộ mã nội bộ `N1..N8` ra giao diện nhưng bàn cờ không có chú thích:**
   - Banner Sự kiện thành phố Vòng 9 thông báo: *"Cao điểm du lịch — Nội thành & ven sông (N5, N6) tăng +35% tiền thuê"*.
   - Khách hàng nhìn xuống bàn cờ sẽ hỏi ngay: **`N5, N6` là nhóm màu nào, nằm ở đâu?** Trên mặt ô bàn cờ không hề ghi `N5` hay `N6`, mà trên banner cũng không đính kèm chấm màu Đỏ / Vàng của hai nhóm đó.
   - Tương tự, khi sự kiện *Mở tuyến Metro (thuê bến, ga, sân bay ×2)* đang diễn ra ở Vòng 5–6, các ô Bến xe / Ga Sài Gòn / Sân bay trên bàn cờ **trơ trơ không có bất kỳ hiệu ứng viền sáng hay nhãn `×2` nào** để nhắc người chơi rằng khu đó đang nhân đôi sát thương.

6. **Lỗi rớt dòng làm lệch khung vẫn còn sót trong thực tế:**
   - Trong popup `🧭 Thẻ Chỉnh ±1 bước`, tiêu đề cột giữa `"Giữ nguyên (7 bước)"` bị rớt chữ `"bước)"` xuống dòng thứ 2, đẩy hộp thông tin `#15 Bến xe Miền Tây` tụt xuống lệch hẳn so với hai hộp `-1 bước` và `+1 bước` hai bên.

---

## 2. Hiệu ứng (Effects), Âm thanh & "Game Feel": Bàn cờ câm và tĩnh

1. **Biến động tiền bạc diễn ra trong im lặng, không có phản hồi thị giác tại chỗ:**
   - Khoảnh khắc sướng hoặc đau nhất của Cờ tỉ phú là lúc **tiền bay ra khỏi ví hoặc đổ vào tài khoản** (qua Xuất phát `+200 tr`, dẫm vào đất nhà giàu `-55 tr`, AI rút thẻ *"Khao hội bạn chầu ốc vỉa hè"* phát cho mỗi người `+50 tr`).
   - Hiện tại: **không âm thanh, không chữ nổi (`+200 tr` / `-55 tr` bay lên), không nháy sáng thẻ người chơi nhận/mất tiền.** Con số tiền mặt trên góc thẻ nhảy bụp một cái trong im lặng. Nếu người chơi không liên tục liếc xuống đọc từng dòng chữ ở cột *Nhật ký Sài Gòn* góc trái dưới, họ sẽ thường xuyên ngơ ngác không hiểu sao tiền mình vừa tăng hoặc vừa tụt.

2. **Bong bóng thoại AI rất duyên nhưng bị chính lớp màn đen của Modal đè chết:**
   - Điểm có hồn nhất của game hiện tại là câu thoại miền Nam của 3 AI lúc tranh đấu giá hoặc từ chối kèo.
   - Thế nhưng ngay lúc gay cấn nhất là **Phiên đấu giá**, popup đấu giá bung ra kèm một lớp nền đen mờ (`backdrop`) **phủ tối sầm lên toàn bộ 4 thẻ người chơi ở hai bên**, làm mờ tịt luôn cả mấy bong bóng thoại AI vừa nảy lên! Tự tay làm ra tính năng hay rồi tự lấy tấm màn đen che đi mất.

3. **Thẻ Cơ hội / Khí vận rút xong nằm "chết dí" giữa bàn cờ xuyên qua nhiều vòng:**
   - Một lá thẻ Cơ hội do Chú Tư rút từ Vòng 1 vẫn nằm chình ình giữa bàn cờ sang tận Vòng 2, Vòng 3 (thậm chí lấp ló bên dưới lớp màn mờ khi cả làng đang đấu giá một khu đất chẳng liên quan) chỉ vì chưa ai bấm nút `Đóng` nhỏ xíu trên lá bài.
   - Khi có người khác rút lá mới, chữ trên khung đổi sang lá mới mà không có hoạt ảnh rút/lật từ chồng bài, làm người chơi rất dễ nhầm lá bài cũ đang treo trên bàn là sự kiện vừa xảy ra ở lượt hiện tại.

---

## 3. UI/UX & Ma sát thao tác thật: Những cú bấm gây bực mình

1. **Gõ số tay rồi bấm nút ngay bị "nuốt" cú click đầu tiên (Lỗi thực chiến rất khó chịu):**
   - Xảy ra ở cả popup **Đấu giá** lẫn **Đổi đất**: khi gõ một con số tùy ý vào ô `<input type="number">` (ví dụ gõ `201` vào ô giá đấu hoặc `150` vào ô tiền đổi đất) rồi đưa chuột **bấm ngay vào nút `Trả giá` / `Gửi đề nghị`**, việc ô input nhả focus/cập nhật giá trị kích hoạt render lại HTML của modal để đổi chữ trên nút (`Trả giá 1 tr` → `Trả giá 201 tr`) đúng khoảnh khắc chuột nhấn xuống.
   - Hệ quả: nút DOM cũ bị hủy trước khi sự kiện `click` hoàn tất → **bấm lần 1 nút chỉ đổi chữ chứ không gửi**, người chơi phải bấm lại lần thứ 2 mới ăn!

2. **Kỹ năng chủ động bấm một phát ăn ngay, không preview, biến thành "bẫy" người mới:**
   - Vòng 3, nhân vật đang đứng ở `#14 Tân Phú`, nút `🚌 Bắt xe buýt nhanh` sáng lên mời gọi. Bấm vào để xem nó dẫn đi đâu → **không hề có preview ô đích, không cảnh báo tiền thuê, không có bước xác nhận!**
   - Quân cờ bay ngay lập tức đúng... 1 ô sang `#15 Bến xe Miền Tây` (đất của Cô Sáu!), tự động cúng `25 tr` tiền thuê cho đối thủ và mất trắng **8 vòng hồi chiêu** mà chẳng giải quyết được gì.
   - So với popup thẻ `±1 bước` (liệt kê rõ từng ô sẽ đáp xuống và số tiền thuê `55 tr / 25 tr / 550 tr` trước khi chốt), nút Kỹ năng chủ động thiếu thông tin đến mức vô lý.

3. **Màn hình chọn nhân vật khóa cứng tướng vào thứ tự ghế ngồi:**
   - Ghế 1 dính chặt với *Minh Sài Gòn*, Ghế 2 dính với *Cô Sáu*, Ghế 3 *Chú Tư*, Ghế 4 *Anh Bảy*. Nếu khách hàng thích nhập vai **Cô Sáu** hoặc **Anh Bảy**, họ không thể chọn nhân vật đó ở Ghế 1 mà phải chỉnh Ghế 1 thành AI rồi chỉnh Ghế 2/4 thành `"Người chơi"` — vừa ngược tư duy chọn tướng của mọi game PvE, vừa mất quyền đi đầu.
   - Ô **Mã ngẫu nhiên (Seed)** chỉ phục vụ dev/test lại chiếm trọn một dải ngang to tướng ngay trên nút `BẮT ĐẦU CHƠI`, làm giao diện mở đầu mất đi sự gọn gàng thân thiện.

---

## 4. Gameplay & Nhịp độ (Pacing): Chờ lâu, mặc cả cụt hứng

1. **Nhịp chờ 3 AI quá lê thê khi vào giữa ván (`10 giây` tới `24,4 giây` mỗi vòng), không có nút tăng tốc:**
   - Đo đồng hồ thực tế: một vòng 3 AI bình thường mất **~9,5–10,8 giây**. Nhưng khi AI đổ đôi, xài kỹ năng đổ thưởng, xây nhà hoặc đấu giá qua lại, thời gian chờ vọt lên **16–24,4 giây cho một vòng**!
   - Trong suốt gần nửa phút đó, người chơi chỉ ngồi nhìn 3 con bot tự diễn với nhau ở tốc độ 1×, **không có nút `2× / 4×`, không có nút bỏ qua hoạt ảnh lượt AI, cũng không có tiếng chuông báo khi tới lượt mình**. Với một ván cờ tỉ phú kéo dài 50–80 vòng, tốc độ này chắc chắn làm khách hàng mở tab khác rồi bỏ dở ván.

2. **Thương lượng Đổi đất với AI như "đấm vào tường mù" — làm 2 lần là muốn bỏ tính năng:**
   - Trên bảng Đổi đất, UI hiển thị dòng tính toán rất kêu: *"Chênh lệch tài sản quy đổi: -10 tr"* khi người chơi đề nghị đưa `Nhà Bè (60 tr) + 150 tr tiền mặt = 210 tr` để lấy `Bến xe Miền Tây (200 tr)` của Cô Sáu. Nhìn bảng số liệu của chính game, người chơi tin rằng mình đang trả hời cho AI.
   - Bấm **Gửi đề nghị** → **Cả bảng giao dịch biến mất ngay lập tức!** Không có khung phản hồi của AI ngay trong bảng thương lượng, không cho biết AI đang định giá miếng đất đó bao nhiêu hay chê thiếu bao nhiêu tiền, không có tính năng trả giá ngược (*Counter-offer*).
   - Tệ hơn cả: nếu người chơi muốn nhích giá từ `150 tr` lên `180 tr` để dò tiếp, họ phải **bấm mở lại Đổi đất → chọn lại Cô Sáu → tích chọn lại đất của mình → tích chọn lại đất của Cô Sáu → gõ lại số tiền từ con số 0**. Cờ tỉ phú sống nhờ cảm giác mặc cả qua lại, còn UX hiện tại biến việc mặc cả thành cực hình nhập liệu.

3. **Thứ tự nhận Thẻ mưu kế khi qua Xuất phát bị trễ nhịp và ngược logic diễn biến:**
   - Ở Vòng 8, khi đổ xúc xắc băng qua Xuất phát rồi đáp xuống *Quận 12*, cột Nhật ký in ngay dòng *"qua Xuất phát: được chọn 1 trong 3 thẻ mưu kế"* **trước** dòng *"dừng tại ô Quận 12"*.
   - Nhưng trên màn hình thật, người chơi phải dừng ở *Quận 12*, bấm **Mua Quận 12** xong xuôi hết rồi thì popup *"Vừa đi qua Xuất phát! Chọn 1 trong 3 thẻ mưu kế"* mới chịu bật lên!
   - Hệ quả kép: (a) cảm giác thời gian trên màn hình bị giật lùi rất kỳ cục; (b) nếu cú đổ xúc xắc qua Xuất phát đó đáp thẳng vào cao ốc của đối thủ, người chơi **không kịp nhận thẻ `Giảm nửa tiền thuê` hoặc `Hoãn nợ` từ chính phần thưởng qua Xuất phát** trước khi bị trừ tiền thuê ở ô đáp xuống.

---

## 5. Đề xuất thứ tự ưu tiên sửa cho Claude (từ đáng tiền nhất đến tinh chỉnh)

Nếu muốn khách hàng chơi thử thấy **"cuốn, mượt và ra dáng game thật"** ngay mà không phá vỡ kiến trúc `src/core` hiện có:

- **Ưu tiên số 1 (Cứu nhịp chơi & thao tác cốt lõi):**
  1. Thêm thanh tốc độ **`1× / 2× / 4×`** (hoặc tự tăng tốc lượt AI) ngay trên HUD cạnh nút *Ván mới*.
  2. Sửa dứt điểm lỗi **render lại DOM làm mất cú click đầu tiên** khi đang focus ở `<input type="number">` trong modal Đấu giá và Đổi đất (cập nhật text/preview cục bộ thay vì thay `innerHTML` toàn bộ nút submit lúc `change`/`blur`).
  3. Làm lại luồng **Đổi đất với AI**: khi AI từ chối, **giữ nguyên popup Đổi đất mở** với câu thoại + gợi ý định hướng của AI (*"Cô cần thêm khoảng ~X tr nữa"* hoặc *"Cô không muốn xé lẻ nhóm này"*), cho người chơi sửa số tiền và bấm gửi lại ngay trong 1 giây.
  4. Bổ sung **bước preview/xác nhận ngắn cho Kỹ năng chủ động** (ví dụ *Bắt xe buýt nhanh* phải chỉ rõ: *"Sẽ đi tới #15 Bến xe Miền Tây (của Cô Sáu • thuê 25 tr)"* trước khi chốt).

- **Ưu tiên số 2 (Đập bỏ vẻ "form văn phòng", tăng khả năng đọc bàn cờ trong 1 ánh nhìn):**
  5. Thay chấm vuông phẳng của **Nhà / Cao ốc** bằng icon có hình khối mái nhà / tòa tháp có viền tương phản mạnh (trắng + viền tối) để không bao giờ tiệp màu với dải màu nhóm đất.
  6. Nâng cấp **dấu chủ sở hữu trên bàn cờ** thành avatar tròn mini của nhân vật (đúng tinh thần `ART.md` mục 7) và hiển thị **tên rút gọn của ô đất** (`Nhà Bè`, `Q.12`, `BX.MT`) trên thẻ người chơi khi số lượng đất còn ít (≤ 8 ô), kèm custom tooltip tức thì thay vì `title` mặc định chậm chạp của trình duyệt.
  7. Đồng bộ ngôn ngữ màu giữa **Sự kiện thành phố** và **Bàn cờ**: bỏ/kèm màu cho mã `N1..N8`, đồng thời vẽ viền sáng hoặc badge `+35%` / `×2` trực tiếp lên các ô trên bàn cờ đang chịu ảnh hưởng của sự kiện.
  8. Thiết kế lại **3 Thẻ mưu kế** ra dáng lá bài thật (có màu nền/viền riêng cho từng hệ thẻ, có icon minh họa lớn) và sửa lỗi rớt dòng `"Giữ nguyên (7 bước)"` trong modal `±1 bước`.

- **Ưu tiên số 3 (Thổi hồn "Game Feel" & cảm xúc):**
  9. Đưa **bong bóng thoại AI** nổi lên tầng `z-index` cao hơn lớp mờ backdrop khi đang Đấu giá / Đổi đất (hoặc gắn câu thoại trực tiếp cạnh avatar từng AI ngay bên trong bảng Đấu giá).
  10. Thêm **số tiền bay (`+200 tr` xanh / `-55 tr` đỏ)** tại ô bàn cờ & thẻ người chơi mỗi khi thu/chi, tự thu gọn thẻ Cơ hội/Khí vận giữa bàn sau vài giây (hoặc khi sang lượt mới), và bổ sung hiệu ứng âm thanh lắc xúc xắc / thu tiền / đấu giá.
  11. Cho phép chọn nhân vật tự do cho Ghế 1 ở màn Setup và thu gọn ô *Seed* vào phần nâng cao.
