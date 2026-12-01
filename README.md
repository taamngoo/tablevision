# TableVision AI — M5 Web Dashboard (Kết nối dữ liệu đầu ra M4)

Giao diện bảng điều khiển trạng thái bàn `T1`–`T4` đọc trực tiếp file **CSV / JSON** xuất ra từ mô-đun **M4 (Occupancy Logic)** thay cho dữ liệu fixture tĩnh.

> **Lưu ý nguồn dữ liệu:** File mặc định `data/state_history.csv` là bản sao nguyên trạng từ `06_Testing_Report/state_history.csv` của repo M4 (**dữ liệu demo là video mẫu do nhóm chuẩn bị `S01`–`S09`, không phải camera trực tiếp hay dữ liệu triển khai nhà hàng**). Chế độ **Dữ liệu mẫu (Fixture)** được tách riêng và luôn gắn nhãn `DỮ LIỆU MẪU (FIXTURE)`.

## 1. Cấu trúc thư mục

```text
M5-Web dashboard/
├── index.html                        # Dashboard M5 cuối (chạy trực tiếp file:// lẫn HTTP, không dependency)
├── m4_parser.js                      # Bộ đọc, kiểm tra schema & tổng hợp CSV/JSON đầu ra M4
├── data/
│   ├── state_history.csv             # Đầu ra M4 từ luồng kiểm thử video S01–S09 (1.648 dòng)
│   └── state_history_offline.js      # Bản sao nguyên văn state_history.csv giúp nhấn đúp index.html chạy ngay
├── demo/
│   ├── tablevision_demo_backup.webm  # Video demo & dự phòng 4 bước (HD 1280×720, 52s, VP8 WebM)
│   ├── demo_4steps.html              # Trình chiếu tương tác 4 bước (Chọn video → YOLO M3 → Logic M4 → M5)
│   ├── DEMO_SCRIPT_AND_GUIDE.md      # Kịch bản trình diễn 3 phút cùng M1, bảng thời lượng & dự phòng
│   ├── s03_demo_data.js              # Tọa độ YOLO M3 thật (S03) + zones.json + ảnh tham chiếu cho demo 4 bước
│   ├── reference_frame.jpg           # Khung ảnh tham chiếu trích từ video mẫu nhóm quay
│   ├── test_empty.csv                # File rỗng (0 byte) để kiểm chứng chịu lỗi trực tiếp khi demo
│   └── test_missing_cols.csv         # File thiếu cột bắt buộc để kiểm chứng chịu lỗi
├── tests/
│   └── verify_m4.js                  # Kiểm thử tự động & đối chiếu số liệu M5 với state_history.csv
└── README.md
```

## 2. Cách chạy nhanh (trên máy trình diễn)

### Cách 1 (Khuyến nghị khi trình diễn): Nhấn đúp mở trực tiếp `index.html` (`file://`)

Chỉ cần nhấn đúp **`index.html`** bằng Chrome hoặc Edge — **không cần cài Node/Python, không cần Internet**. Dashboard tự nạp ngay `1.648` dòng (`S01`–`S09`) từ `data/state_history_offline.js` (đã kiểm thử khớp từng byte với `data/state_history.csv`). Có thể mở nhanh thẳng clip bằng tham số `?clip=S03` hoặc chế độ mẫu `?mode=fixture`.

### Cách 2: Chạy qua máy chủ tĩnh cục bộ (tự `fetch` trực tiếp `data/state_history.csv`)

```powershell
npx --yes serve .
# hoặc:
python -m http.server 8000
```

## 2b. Trình diễn 3 phút cùng M1 & Phương án dự phòng

- Đọc kịch bản chi tiết từng giây (phân vai M1 + M5) và bảng ghi thời lượng tại [`demo/DEMO_SCRIPT_AND_GUIDE.md`](demo/DEMO_SCRIPT_AND_GUIDE.md).
- Video dự phòng phòng trường hợp máy chạy chậm: mở trực tiếp [`demo/tablevision_demo_backup.webm`](demo/tablevision_demo_backup.webm) (HD `1280×720`, `52s`, mở được bằng Chrome/Edge/VLC/Windows Media Player).
- Đã kiểm tra hiển thị trực quan trên Chrome ở 3 kích thước màn hình: **`1366×768`** (máy chiếu/laptop), **`768×1024`** (tablet) và **`375×812`** (điện thoại) — không tràn chữ, không vỡ bảng.

## 3. Tính năng & Quy chuẩn hiển thị

- **3 trạng thái chuẩn M4:** `EMPTY` (Trống), `OCCUPIED` (Đang sử dụng), `NEEDS_CHECK` (Cần kiểm tra).
- **Chọn clip & tua theo giây:** Hỗ trợ chọn từng kịch bản `S01`–`S09`, kéo thanh thời gian theo giây (`timestamp`) hoặc phát lại diễn biến.
- **KPI & Thẻ bàn `T1`–`T4`:** Đếm trực tiếp số bàn theo từng trạng thái từ dữ liệu thật; hiển thị trạng thái, `estimated_people`, `timestamp` cập nhật, `frame_id` và `reason`.
- **Xử lý thiếu `estimated_people`:** File `state_history.csv` hiện tại của M4 chưa xuất cột `estimated_people`, nên dashboard hiển thị đúng chuỗi `— (chưa có trong file M4)` và không tự bịa số. Khi nạp file CSV/JSON có cột `estimated_people` (hoặc `people` / `person_count` / `guests`), dashboard tự đọc và tính tổng số người ước tính.
- **Bảng lịch sử & Biểu đồ xu hướng:** Hiển thị bảng các mốc chuyển trạng thái (`from → to`, `frame_id`, `timestamp`, `reason`) và biểu đồ đường bậc thang số bàn theo giây cho từng clip.
- **Chịu lỗi an toàn:** Khi file chưa tồn tại (404 / bị chặn CORS), rỗng, chỉ có tiêu đề, JSON lỗi cú pháp hoặc thiếu cột bắt buộc (`table_id`, `predicted_state`/`status`, `timestamp`), ứng dụng hiện thông báo rõ nguyên nhân và không bị dừng.

## 4. Schema CSV / JSON đầu ra M4 được hỗ trợ

- **Cột / khóa bắt buộc:** `table_id` (hoặc `table`, `id`), `predicted_state` (hoặc `status`, `state`), `timestamp` (hoặc `time`, `updated_at`, `ts`).
- **Cột / khóa tùy chọn:** `estimated_people`, `scenario_id`, `video_name`, `frame_id`, `reason`, `strong_presence_ratio`, `state_changed`.
- **Định dạng JSON hỗ trợ:** Mảng các bản ghi `[{ ... }]` hoặc object bọc `{ scenario_id, video_name, timestamp, records/rows/history/tables: [...] }`.

## 5. Kiểm thử & Đối chiếu với `state_history.csv`

Chạy kiểm thử tự động bằng Node (không cần cài gói):

```powershell
node tests/verify_m4.js
```

Kết quả đối chiếu toàn bộ **9/9 clip (`S01`–`S09`, 1.648 dòng, 59 lần chuyển trạng thái)** giữa bộ phân tích M5 và `data/state_history.csv` gốc của M4 (mốc cuối mỗi clip):

| Clip | Video nguồn (thử nghiệm) | Số dòng | Lần đổi trạng thái | `EMPTY` | `OCCUPIED` | `NEEDS_CHECK` | Timestamp cuối |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `S01` | `S01-Bàn trống.mp4` | 160 | 0 | 4 | 0 | 0 | `39s` |
| `S02` | `S02-Khách đang ngồi.mp4` | 92 | 2 | 2 | 2 | 0 | `22s` |
| `S03` | `S03-Khách ngồi vào bàn.mp4` | 232 | 9 | 1 | 2 | 1 | `55s` |
| `S04` | `S04-Khách rời bàn.mp4` | 167 | 13 | 1 | 0 | 3 | `38s` |
| `S05` | `S05-Có người đi ngang.mp4` | 233 | 8 | 2 | 2 | 0 | `56s` |
| `S06` | `S06-Bàn bị khuất.mp4` | 258 | 11 | 1 | 2 | 1 | `61s` |
| `S07` | `S07-Khách tạm rời bàn.mp4` | 170 | 8 | 3 | 0 | 1 | `40.5s` (`T3@40.5s`, còn lại `40s`) |
| `S08` | `S08-Có vật trên bàn.mp4` | 200 | 8 | 2 | 0 | 2 | `47s` |
| `S09` | `S09-Phục vụ dọn bàn.mp4` | 136 | 0 | 4 | 0 | 0 | `33s` |
| **Tổng** | **9 clip thử nghiệm** | **1.648** | **59** | — | — | — | — |
