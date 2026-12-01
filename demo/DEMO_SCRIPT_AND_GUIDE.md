# Kịch bản Thao tác, Hướng dẫn Trình diễn & Phương án Dự phòng (M5 + M1)

> **Tuyên bố nguồn dữ liệu bắt buộc khi trình diễn:** Toàn bộ số liệu trình diễn trên Dashboard đến từ **video mẫu do nhóm chuẩn bị (9 kịch bản thử nghiệm `S01`–`S09`)**, đã xử lý qua **M3 (YOLO)** và **M4 (Occupancy Logic)** ra file `data/state_history.csv` — **không phải camera trực tiếp hay dữ liệu triển khai tại nhà hàng**. Tuyệt đối không dùng chế độ **Dữ liệu mẫu (Fixture)** để giới thiệu như kết quả AI thật.

---

## 1. Chuẩn bị trước buổi trình diễn (Checklist 2 phút)

1. **Chép gọn thư mục `M5-Web dashboard/`** vào máy trình diễn (USB hoặc ổ cục bộ). **Không cần Internet, không cần cài Node/Python.**
2. **Mở sẵn 2 tab Chrome/Edge** (để chế độ toàn màn hình `F11` nếu cần):
   - **Tab 1 (Demo sống):** Nhấn đúp mở trực tiếp [`index.html`](../index.html) (`file://`). Xác nhận banner xanh hiện `DỮ LIỆU DEMO TỪ LUỒNG VIDEO M4` và `1648 dòng hợp lệ, 9 clip`.
   - **Tab 2 (Minh họa 4 bước / Dự phòng):** Mở sẵn [`demo/demo_4steps.html`](demo_4steps.html) ở Bước 1, và mở sẵn cửa sổ phát video [`demo/tablevision_demo_backup.webm`](tablevision_demo_backup.webm) (52 giây, HD `1280×720`) ở trạng thái tạm dừng `0:00`.
3. **Mở sẵn thư mục `demo/`** ở hộp thoại chọn file để lấy nhanh `demo/test_empty.csv` (0 bytes) khi trình diễn tính năng chịu lỗi.
4. **Kiểm tra độ phân giải máy chiếu:** Khuyến nghị `1366×768` hoặc `1920×1080` (tỷ lệ zoom trình duyệt `100%`). Dashboard đã kiểm chứng không tràn chữ trên cả `1366×768`, `768×1024` và `375×812`.

---

## 2. Kịch bản Trình diễn Sống 3 Phút (Phối hợp M1 & M5)

Trình tự bắt buộc: **Chọn video → AI phát hiện người → Logic suy luận trạng thái → Dashboard hiển thị → Kiểm chứng trung thực & chịu lỗi**.

| Phần | Mốc giờ | Thời lượng dự kiến | Người thực hiện | Thao tác cụ thể trên màn hình | Nội dung thuyết trình chính | Thực tế chạy thử với M1 (ghi khi tổng duyệt) |
| :--- | :---: | :---: | :---: | :--- | :--- | :---: |
| **1. Mở đầu & Chọn video mẫu** | `0:00–0:25` | **25 giây** | **M1** nói · **M5** mở Tab 2 (`Bước 1`) | Mở [`demo/demo_4steps.html`](demo_4steps.html) nút **1. Chọn video** (hoặc chỉ thẳng clip `S03` trên `index.html`). | Nhấn mạnh nguồn demo là **video mẫu nhóm chuẩn bị (`S01`–`S09`), không phải camera nhà hàng thật**. Giới thiệu `S03-Khách ngồi vào bàn.mp4` (`1920×1068`, `30 FPS`) và 4 vùng bàn `T1`–`T4` từ `zones.json`. | `____ giây` |
| **2. AI YOLO M3 → Logic M4** | `0:25–0:55` | **30 giây** | **M1** giải thích · **M5** bấm `Bước 2` → `Bước 3` | Bấm **2. AI YOLO M3** (khung bao `person` thật từ `S03.json`) rồi bấm **3. Logic M4** (cửa sổ trượt `3.0s`, ngưỡng `OCCUPIED >= 3.0s`, `EMPTY >= 5.0s`). | Giải thích: AI chỉ nhận diện lớp `person` (không nhận diện khuôn mặt); M4 dùng cửa sổ trượt để chống nhấp nháy, gặp dao động/che khuất sẽ gắn `NEEDS_CHECK` thay vì ép sai. | `____ giây` |
| **3. Dashboard M5 sống — Clip `S03`** | `0:55–1:45` | **50 giây** | **M5** thao tác Tab 1 · **M1** phân tích | Chuyển Tab 1 (`index.html`), chọn clip **`S03`** (`232 dòng`). Kéo thanh trượt từ `0.0s` hoặc bấm **Phát theo giây**, rồi bấm **Về cuối clip (`55.0s`)**. Bấm thử KPI `OCCUPIED` để lọc, bấm lại để bỏ lọc. | Đọc đối chiếu trực tiếp: cuối clip `t = 55.0s` có **`EMPTY: 1` (`T4`), `OCCUPIED: 2` (`T1, T3`), `NEEDS_CHECK: 1` (`T2`)**, bảng lịch sử đủ **`9/9` lần chuyển**, biểu đồ xu hướng theo giây khớp từng mốc. Giải thích rõ `estimated_people: — (chưa có trong file M4)` — giữ trung thực, không tự bịa số. | `____ giây` |
| **4. Xử lý che khuất — Clip `S06`** *(dự phòng: `S05`)* | `1:45–2:20` | **35 giây** | **M5** đổi clip · **M1** nhấn mạnh độ tin cậy | Chọn **`S06 · S06-Bàn bị khuất.mp4`** (`258 dòng`, `61.0s`, `11` lần chuyển). Chỉ vào thẻ **`T1: NEEDS_CHECK`** và bảng lịch sử. | Chứng minh tính minh bạch: khi `T1` bị che khuất, hệ thống giữ `NEEDS_CHECK` để nhân viên kiểm tra thay vì báo trống sai. *(Nếu giám khảo hỏi người đi ngang, chuyển nhanh sang `S05`.)* | `____ giây` |
| **5. Chịu lỗi file rỗng & Tách biệt Fixture** | `2:20–2:50` | **30 giây** | **M5** thao tác · **M1** giải thích | 1) Bấm **Nạp file CSV / JSON M4** → chọn `demo/test_empty.csv` (0 bytes) → hiện banner đỏ *"File rỗng"*, app không dừng.<br>2) Bấm **Dữ liệu mẫu (Fixture)** → hiện banner cam **`DỮ LIỆU MẪU (FIXTURE)`** (có số người minh họa).<br>3) Bấm **Tải lại state_history.csv** quay về dữ liệu M4. | Chứng minh 2 tiêu chí kỹ thuật: (a) dữ liệu lỗi/rỗng không làm sập dashboard; (b) tách biệt tuyệt đối dữ liệu giả lập với dữ liệu thử nghiệm từ luồng video thật. | `____ giây` |
| **6. Kết luận & Chuyển Q&A** | `2:50–3:00` | **10 giây** | **M1** chốt | Giữ nguyên màn hình `index.html` ở clip `S03` (`t = 55.0s`). | Khẳng định pipeline khép kín `Video mẫu → M3 → M4 → M5` đã kiểm chứng khớp `1.648/1.648` dòng, sẵn sàng bước vào thử nghiệm Pilot thực địa. | `____ giây` |
| **TỔNG THỜI LƯỢNG** | `0:00–3:00` | **180 giây (3:00)** | **M1 + M5** | — | — | `____ giây` |

---

## 3. Phương án Dự phòng khi Trình diễn (Contingency Plan)

| Sự cố có thể xảy ra | Dấu hiệu | Cách xử lý trong < 5 giây |
| :--- | :--- | :--- |
| **Máy trình diễn chạy chậm / lag trình duyệt** | Kéo thanh trượt bị giật hoặc máy nóng | Chuyển ngay sang **video dự phòng [`demo/tablevision_demo_backup.webm`](tablevision_demo_backup.webm)** (52 giây, HD `1280×720`, VP8 WebM, mở được bằng Chrome, Edge, VLC hoặc Windows Media Player). M1 thuyết minh đè lên đúng 4 bước trong video. |
| **Trình duyệt chặn nạp tự động qua `file://`** | Hiện banner đỏ báo thiếu `state_history_offline.js` | Bấm **Nạp file CSV / JSON M4** → chọn trực tiếp `data/state_history.csv` (hoặc chạy `npx serve .` / `python -m http.server 8000`). |
| **Màn hình máy chiếu nhỏ / tỷ lệ lạ (4:3 hoặc bị cắt rìa)** | Chữ hơi to hoặc cần cuộn nhiều | Nhấn `Ctrl + -` (giảm zoom về `90%`) — giao diện responsive tự chuyển sang 1 cột gọn gàng ở `<= 1040px`, không tràn chữ ngang. |
| **Bị hỏi "Đây có phải camera thật tại quán không?"** | Ban giám khảo hỏi trực diện | Chỉ thẳng lên banner xanh đầu trang: *"Dữ liệu demo là video mẫu do nhóm chuẩn bị (`S01`–`S09`), không phải camera trực tiếp hay dữ liệu triển khai nhà hàng."* |

---

## 4. Hướng dẫn ghép thêm video `.mp4` gốc từ M2/M3 (nếu bổ sung sau)

File [`demo/tablevision_demo_backup.webm`](tablevision_demo_backup.webm) hiện đã ghi trọn quy trình 4 bước từ **tọa độ detection thật của M3 (`S03-Khách ngồi vào bàn.json`)**, **vùng bàn thật `zones.json`**, **ảnh khung thật `reference_frame.png`**, và **trạng thái thật M4 (`state_history.csv`)**.

Nếu M2/M3 gửi bổ sung video `.mp4` gốc (hoặc video xuất khung bao YOLO chạy trực tiếp trên `.mp4`):
1. Dùng **OBS Studio** hoặc **Win + G (Xbox Game Bar)** quay 15 giây đầu clip `S03` có người thật đi vào ngồi kèm khung bao YOLO.
2. Dùng **Clipchamp** (có sẵn trên Windows) hoặc **CapCut** ghép đoạn `.mp4` đó vào vị trí `0:08–0:22` (Bước 2) của `tablevision_demo_backup.webm`, giữ nguyên nhãn ở đầu khung hình: *"Video mẫu do nhóm chuẩn bị — không phải camera trực tiếp của nhà hàng"*.
3. Nếu cần xuất lại bản video mới từ trình duyệt sau khi cập nhật `data/state_history.csv`, mở [`demo/demo_4steps.html`](demo_4steps.html) và bấm nút **Ghi & tải video dự phòng (.webm)**.
