# TÀI LIỆU Ý TƯỞNG SẢN PHẨM: DÒNG CHẢY LỊCH SỬ VIỆT NAM (LỚP 1–12)

## 1. Tổng quan & Mục tiêu cốt lõi
* **Tên dự án (tạm gọi):** *Việt Sử Trực Quan* / *VietTimeline*
* **Nền tảng:** Web App (tối ưu cho Desktop/Tablet trước, responsive cho Mobile).
* **Phạm vi nội dung:** Toàn bộ kiến thức lịch sử Việt Nam theo cấu trúc sách giáo khoa (SGK) từ lớp 1 đến lớp 12, sau đó rẽ nhánh sang các tài liệu mở rộng.
* **Triết lý thiết kế:**
  * **Visual-first (Hình ảnh đi trước):** Dùng dòng thời gian, bản đồ biến đổi lãnh thổ, biểu đồ quan hệ và thẻ tóm tắt thay cho văn bản dài.
  * **Minimal text (Ít chữ nhất có thể):** Mỗi màn hình chỉ hiện thông tin cốt lõi nhất; chi tiết sâu hơn được ẩn sau thao tác bấm/cuộn (*Progressive Disclosure*).
  * **Xuyên suốt & Không trùng lặp:** Giải quyết vấn đề kiến thức lịch sử phổ thông lặp lại theo hình xoắn ốc giữa các cấp học.

---

## 2. Kiến trúc thông tin (Information Architecture)

Để vừa bám sát SGK lớp 1–12 vừa giữ được sự mạch lạc của lịch sử, hệ thống tách **lớp điều hướng (SGK)** khỏi **lớp hiển thị (Timeline/Graph)** và chia làm **3 lớp**:

### Lớp 1: Trục thời gian thống nhất (Master Timeline)
Dòng chảy lịch sử được chia thành các đại giai đoạn lớn:
1. **Tiền sử & Văn minh cổ đại** (Văn Lang – Âu Lạc)
2. **Bắc thuộc & Đấu tranh giành độc lập**
3. **Kỷ nguyên Tự chủ & Quân chủ phát triển** (Ngô – Đinh – Tiền Lê – Lý – Trần – Hồ – Lê sơ)
4. **Phân tranh & Mở cõi** (Mạc – Trịnh/Nguyễn – Tây Sơn)
5. **Triều Nguyễn & Cận đại** (Kháng chiến chống Pháp)
6. **Hiện đại & Đổi mới** (1945 đến nay)

### Lớp 2: Bộ lọc SGK (Curriculum Lens)
* Cho phép chọn **Cấp học** (Tiểu học / THCS / THPT) hoặc **Lớp cụ thể (1–12)**.
* Khi bật bộ lọc một lớp, hệ thống **làm mờ** các giai đoạn/sự kiện không thuộc lớp đó, **làm nổi bật** các mốc liên quan và gắn nhãn bài học/chủ đề tương ứng.

### Lớp 3: Rẽ nhánh tài liệu (Branch Nodes)
Từ bất kỳ mốc/sự kiện nào, người dùng có thể rẽ nhánh sang các loại tài liệu ngắn gọn:
* **Bản đồ & Địa lý:** Ranh giới, hướng tiến quân, thay đổi địa danh.
* **Nhân vật & Triều đại:** Sơ đồ gia phả, mối quan hệ, vai trò chốt.
* **Văn bản & Di tích:** Hiện vật, chiếu/hiệp ước, ảnh tư liệu.
* **Đối chiếu thế giới:** Sự kiện thế giới diễn ra cùng thời điểm.
* **Tài liệu SGK & Nguồn sâu:** Nội dung trích dẫn hoặc link tài liệu gốc.

---

## 3. Thiết kế Giao diện & Trải nghiệm (UI/UX Concept)

### 3.1. Bố cục màn hình chính (Main Canvas)
* **Top Bar (tối giản):** Logo | Bộ chọn Lớp `1–12` | Thanh trượt mật độ thông tin (`Scan` / `Core` / `Deep`) | Tìm kiếm nhanh.
* **Khu vực trung tâm (Horizontal Scrollytelling + Map Sync):**
  * Kéo ngang (hoặc cuộn chuột) để đi qua từng giai đoạn lịch sử.
  * Bản đồ Việt Nam đồng bộ ở góc hoặc nền, tự động chuyển đổi ranh giới/tên gọi theo mốc thời gian đang xem.
* **Bottom Scrubber (Thanh kéo toàn cảnh):** Thanh tiến trình thu nhỏ thể hiện toàn bộ trục thời gian, giúp nhảy nhanh giữa các thế kỷ và hiển thị chấm màu đánh dấu các mốc thuộc lớp đang chọn.

### 3.2. Ba mức độ hiển thị (Density Slider)
| Chế độ | Hiển thị trên giao diện | Mục tiêu |
| :--- | :--- | :--- |
| **Scan (Quét nhanh)** | Tên giai đoạn, khoảng năm, biểu tượng/ảnh thu nhỏ, nhãn lớp. | Nhìn tổng quan tiến trình phát triển trong 10 giây. |
| **Core (Cốt lõi)** | Thêm 1 câu chốt ý duy nhất, mũi tên nhân–quả, 2–3 từ khóa chính. | Hiểu mạch liên kết và ý nghĩa lịch sử. |
| **Deep (Chuyên sâu)** | Mở **Side Drawer / Modal** chứa bản đồ lớn, nhánh tài liệu SGK, nhân vật và nguồn mở rộng. | Nghiên cứu chi tiết khi cần. |

### 3.3. Thiết kế Thẻ Sự kiện (Event Card)
Mỗi thẻ sự kiện giới hạn tối đa **3 thành phần thị giác**:
1. **Header:** Badge khoảng năm + Triều đại/Giai đoạn.
2. **Visual:** Ảnh minh họa, hiện vật hoặc bản đồ mini.
3. **Footer:** Tối đa 3 *key-chips* (VD: `Kháng chiến`, `Kinh tế`, `Cải cách`) + Tag lớp học (`L6`, `L10`, `L12`).

### 3.4. Micro-interactions & Ngôn ngữ màu sắc
* **Hover vào một giai đoạn/sự kiện:** Nối dây hoặc highlight các sự kiện tiền đề và hệ quả.
* **Kéo thanh thời gian:** Chuyển cảnh mượt giữa các bức tranh/bản đồ, đồng bộ thanh chỉ báo lớp học đang liên quan.
* **Era Color Coding (Nhận diện không cần đọc chữ):**
  * **Cổ đại & Tiền sử:** Nâu đất nung / Đồng thau.
  * **Tự chủ & Quân chủ:** Đỏ son / Vàng đồng.
  * **Cận đại:** Xám thép / Xanh than.
  * **Hiện đại & Đổi mới:** Xanh ngọc / Xanh dương.

---

## 4. Mô hình Dữ liệu đề xuất (Data Schema)

Tách biệt **sự kiện gốc (Canonical Event)** và **chương trình SGK (Curriculum Mapping)** bằng quan hệ N-N để tránh nhập liệu trùng lặp:

```json
{
  "era": {
    "id": "tu-chu-quan-chu",
    "title": "Kỷ nguyên Tự chủ & Quân chủ",
    "year_start": 938,
    "year_end": 1858,
    "color_theme": "#B83A2D"
  },
  "event": {
    "id": "bach-dang-938",
    "era_id": "tu-chu-quan-chu",
    "year_display": "938",
    "title": "Chiến thắng Bạch Đằng",
    "short_summary": "Chấm dứt hơn 1.000 năm Bắc thuộc, mở ra kỷ nguyên độc lập tự chủ.",
    "tags": ["Quân sự", "Độc lập"],
    "geo_layer_id": "map_938",
    "media_url": "/assets/bach-dang.webp",
    "curriculum_links": [
      { "grade": 4, "topic": "Buổi đầu độc lập", "depth": 1 },
      { "grade": 6, "topic": "Bước ngoặt lịch sử", "depth": 2 },
      { "grade": 10, "topic": "Văn minh Đại Việt", "depth": 3 }
    ],
    "branches": [
      { "type": "character", "title": "Ngô Quyền", "ref_id": "char_ngo_quyen" },
      { "type": "map", "title": "Trận địa cọc ngầm", "ref_id": "map_bach_dang_938" },
      { "type": "document", "title": "Tư liệu SGK & Sử liệu", "ref_id": "doc_938" }
    ]
  }
}
```

---

## 5. Đề xuất Công nghệ & Lộ trình MVP

### 5.1. Gợi ý Tech Stack (Web)
* **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS.
* **Hiệu ứng & Tương tác:** Framer Motion (chuyển cảnh timeline/drawer mượt mà).
* **Bản đồ & Sơ đồ:** GeoJSON nhẹ (hoặc SVG tương tác tùy biến) để chuyển đổi ranh giới nhanh, tối ưu hiệu năng.
* **Lưu trữ dữ liệu giai đoạn đầu:** File JSON/Markdown có cấu trúc trong repo để dễ kiểm duyệt nội dung; hình ảnh/bản đồ lưu trên Object Storage. Sau đó mới cân nhắc DB quan hệ khi thêm tài liệu rẽ nhánh và tính năng lưu tiến độ người dùng.

### 5.2. Lộ trình triển khai (3 giai đoạn)
* **Giai đoạn 1 — MVP (Khung & Mẫu):**
  * Dựng layout Timeline ngang + Bộ lọc lớp `1–12` + Thanh trượt `Scan / Core / Deep`.
  * Nhập dữ liệu mẫu cho **1 giai đoạn hoàn chỉnh** (5–7 sự kiện tiêu biểu) kèm 1 nhánh bản đồ và 1 nhánh nhân vật để kiểm chứng trải nghiệm ít chữ.
* **Giai đoạn 2 — Phủ kín khung SGK (Lớp 1–12):**
  * Chuẩn hóa toàn bộ danh mục sự kiện gốc và bảng ánh xạ sang các lớp 1–12.
  * Bổ sung bản đồ biến đổi lãnh thổ cho từng đại giai đoạn.
* **Giai đoạn 3 — Mở rộng chiều sâu:**
  * Thêm tài liệu rẽ nhánh (sơ đồ gia phả triều đại, đối chiếu lịch sử thế giới).
  * Thêm tính năng lưu tiến độ học, đánh dấu mốc yêu thích hoặc chế độ ôn tập nhanh bằng hình ảnh.

---

## 6. Ghi chú bàn giao cho AI Agent / Developer
* **Ưu tiên thiết kế:** Giữ mật độ chữ ở mức tối thiểu; mọi đoạn văn dài từ SGK hoặc sử liệu phải nằm trong `Side Drawer / Modal` (mức `Deep`).
* **Tính mở rộng:** Cấu trúc JSON cần cho phép thêm nhiều `curriculum_links` và `branches` cho một `event_id` mà không phải nhân bản dữ liệu sự kiện.
* **Bước triển khai tiếp theo gợi ý:** Xây dựng wireframe/component mẫu (HTML/React) gồm Timeline ngang, bộ lọc lớp `1–12` và thanh trượt `Scan / Core / Deep` với dữ liệu mock từ 1 đại giai đoạn.