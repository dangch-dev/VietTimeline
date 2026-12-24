# Đánh giá khả thi & Kế hoạch POC: VietTimeline

Ngày lập: 24/12/2026. Trạng thái: **chờ duyệt, chưa viết code**.
Tài liệu gốc: [t_i_li_u_t_ng_s_n_ph_m_vi_t_s_tr_c_quan.md](t_i_li_u_t_ng_s_n_ph_m_vi_t_s_tr_c_quan.md)

## 1. Kết luận

**Khả thi, nên làm POC.** Phần giao diện ít rủi ro. Rủi ro nằm ở nội dung, bản đồ và bản quyền.

| Hạng mục | Khả thi | Lý do |
| :-- | :-- | :-- |
| Timeline, bộ lọc lớp, 3 mức hiển thị | Cao | Công nghệ web phổ thông, không cần backend |
| Một sự kiện gốc gắn nhiều lớp | Cao | Chương trình thật sự lặp: 6/7 sự kiện mẫu ở mục 4 có trong 3 lớp trở lên |
| Phủ đủ "lớp 1–12" | Trung bình | Phân bố rất lệch, xem 2.1 |
| Nội dung đúng và cập nhật | Trung bình | Cần giáo viên Sử duyệt; chương trình vừa sửa năm 2025 |
| Bản đồ đổi ranh giới theo thời gian | **Thấp nếu dùng dữ liệu có sẵn** | Xem 2.2 |
| Dùng chữ/ảnh SGK | **Thấp nếu chưa xin phép** | Xem 2.3 |

## 2. Những điểm phải sửa trong ý tưởng gốc

### 2.1. Chương trình học
- **Lớp 1–3 không có môn Lịch sử.** Môn Lịch sử và Địa lí bắt đầu từ lớp 4; lớp 1–3 chỉ có Tự nhiên và Xã hội. Bộ lọc nên là **4–12**.
- **Lớp 4 học theo vùng miền, lớp 10 theo chủ đề văn minh**, không theo sự kiện. Dữ liệu cần cho phép gắn lớp vào cả giai đoạn hoặc chủ đề, không chỉ vào sự kiện.
- **Ví dụ Bạch Đằng 938 trong tài liệu gốc gắn sai lớp.** Bản gốc ghi lớp 4, 6, 10. Đối chiếu chương trình: lớp 5, 6 và 11.
- **Tên giai đoạn 4 "Phân tranh & Mở cõi" nên đổi.** Thông tư 17/2025 đã thay "quá trình mở cõi" (lớp 8) bằng "quá trình khai phá vùng đất phía Nam".
- **Các giai đoạn đang chồng nhau.** Schema mẫu đặt "Tự chủ & Quân chủ" là 938–1858, trùm lên giai đoạn 4 và một phần giai đoạn 5. Đề xuất giai đoạn 3 là 938–1527.
- **Tin tốt:** từ năm học 2026–2027 cả nước dùng chung bộ *Kết nối tri thức với cuộc sống*, nên chỉ cần ánh xạ một bộ sách.

### 2.2. Bản đồ
Đã kiểm tra bộ dữ liệu mở `historical-basemaps`:
- Rất thô: Đại Việt năm 1400 chỉ có 38 điểm tọa độ.
- **Hình Việt Nam các năm 1994 và 2010 không có Hoàng Sa, Trường Sa.** Đăng bản đồ như vậy đã có doanh nghiệp bị xử phạt.
- Giấy phép GPL-3.0, cần cân nhắc nếu sản phẩm đóng mã nguồn.

Hướng xử lý: tự vẽ lược đồ SVG có người duyệt. Mọi bản đồ toàn quốc hiện đại phải có đủ hai quần đảo. POC chỉ dùng **lược đồ trận đánh**, chưa làm bản đồ ranh giới.

### 2.3. Bản quyền
SGK được bảo hộ quyền tác giả; ngoại lệ giảng dạy khó áp dụng cho website công khai (đây là nhận định sơ bộ, cần luật sư xác nhận). Hướng xử lý: tự viết nội dung, chỉ dẫn **lớp, số bài, tên bài**, không chép đoạn văn và không dùng ảnh SGK. Ảnh lấy từ nguồn có giấy phép rõ và lưu kèm tác giả, giấy phép, đường dẫn.

## 3. POC cần trả lời điều gì

| # | Câu hỏi | Đạt khi |
| :-- | :-- | :-- |
| 1 | Người học có nắm được mạch lịch sử khi rất ít chữ không? | 4/5 người xếp đúng thứ tự ít nhất 5/7 sự kiện sau 3 phút xem |
| 2 | Bộ lọc lớp có dễ hiểu không? | 4/5 người tự tìm được "lớp 7 học gì" mà không cần hướng dẫn |
| 3 | Ba mức Scan/Core/Deep có cần thiết không? | Ít nhất 3/5 người tự chuyển mức; nếu không thì gộp còn 2 |
| 4 | Một sự kiện mất bao lâu để soạn và duyệt? | Đo được số phút thực tế, để ước tính việc phủ toàn bộ chương trình |

Ngưỡng trên là đề xuất. Người thử: khoảng 5 người, gồm học sinh lớp 5–11 và ít nhất 1 giáo viên Sử.

## 4. Phạm vi POC

**Giai đoạn chọn: Tự chủ (938–1527)**, vì đây là nơi các lớp lặp lại nhiều, đúng vấn đề sản phẩm muốn giải quyết.

| Sự kiện | L4 | L5 | L6 | L7 | L11 |
| :-- | :-: | :-: | :-: | :-: | :-: |
| Chiến thắng Bạch Đằng (938) | | ● | ● Bài 18 | | ● |
| Dời đô về Thăng Long (1010) | ● | ● | | ● Bài 11 | |
| Kháng chiến chống Tống (1075–1077) | | ○ | | ● Bài 12 | ● |
| Chiến thắng Bạch Đằng (1288) | | ● | | ● Bài 14 | ● |
| Nhà Hồ và cải cách (1400–1407) | | | | ● Bài 15 | ● |
| Khởi nghĩa Lam Sơn (1418–1427) | | ● | | ● Bài 16 | ● |
| Cải cách Lê Thánh Tông (1460–1497) | | ● | | ● Bài 17 | ● |

● có trong chương trình. ○ chỉ nhắc gián tiếp qua nhân vật Lý Thường Kiệt. Lớp 10 gắn cho cả giai đoạn qua chủ đề "Văn minh Đại Việt". Đây là **bản nháp cần giáo viên duyệt**; số bài lớp 6–7 lấy từ một phân phối chương trình trên mạng, phải đối chiếu với sách in 2026.

**Có làm**
- Timeline ngang 7 sự kiện, thanh kéo tổng quan phía dưới.
- Bộ lọc lớp 4–12: làm nổi, làm mờ, hiện tên bài. Lớp chưa có dữ liệu (8, 9, 12) hiện thông báo rõ ràng.
- Ba mức Scan / Core / Deep.
- Liên kết nhân – quả giữa các sự kiện.
- 1 nhánh lược đồ (Bạch Đằng 1288) và 1 nhánh nhân vật (Trần Quốc Tuấn).
- Dùng được bằng bàn phím và cảm ứng; trên điện thoại chuyển sang dạng dọc.

**Không làm:** bản đồ ranh giới, tài khoản, lưu tiến độ, tìm kiếm, CMS, cơ sở dữ liệu, gia phả, đối chiếu thế giới.

## 5. Kỹ thuật

- **Vite + React + TypeScript + Tailwind**, xuất trang tĩnh. POC chưa cần Next.js; component React chuyển sang Next.js được khi cần SEO cho bản chính thức.
- Hiệu ứng bằng CSS trước, chỉ thêm Framer Motion nếu thiếu.
- Nội dung là file JSON trong repo, kiểm tra tự động khi build.

Thay đổi so với schema gốc:
- `year_start`, `year_end` dạng số (âm là TCN) để sắp xếp; `year_display` chỉ để hiện.
- `curriculum_links` gắn được vào cả `era` lẫn `event`, thêm `lesson`, `book_edition`, `mention` (trực tiếp/gián tiếp).
- Thêm `causes` (danh sách id sự kiện), vì bản gốc có tính năng nhân – quả nhưng chưa có dữ liệu cho nó.
- Thêm `sources`, `image_credit`, `review_status` (nháp/đã duyệt).

## 6. Các bước

| Bước | Kết quả | Người làm | Điều kiện qua bước |
| :-- | :-- | :-- | :-- |
| 0. Chốt kế hoạch | Trả lời mục 8 | Bạn | Đồng ý phạm vi |
| 1. Nội dung | JSON 7 sự kiện, 1 nhân vật, có nguồn | Claude soạn, giáo viên duyệt | Không còn lỗi sự kiện, sai lớp |
| 2. Khung giao diện | Timeline, bộ lọc, 3 mức | Claude | Chạy đúng với 7 sự kiện |
| 3. Chiều sâu | Ngăn chi tiết, lược đồ, nhân – quả | Claude | Lược đồ được duyệt |
| 4. Kiểm tra | Test bộ lọc, dữ liệu, ảnh chụp desktop/tablet/mobile | Claude | Không lỗi ở cả 3 kích thước |
| 5. Thử với người dùng | Kết quả 4 câu hỏi ở mục 3 | Bạn, khoảng 5 người | Quyết định đi tiếp, sửa hoặc dừng |

Bước 2 chạy song song với bước 1 bằng nội dung nháp. Phần Claude làm (bước 1–4) ước tính dưới một giờ; thời gian thực tế phụ thuộc vào duyệt nội dung và hẹn người thử.

## 7. Rủi ro chính

| Rủi ro | Cách giảm |
| :-- | :-- |
| Sai kiến thức lịch sử | Mỗi sự kiện có nguồn; chưa duyệt thì gắn nhãn "nháp" |
| Bản đồ sai chủ quyền | POC không có bản đồ toàn quốc; sau này có danh mục kiểm tra bắt buộc |
| Ít chữ quá nên khó hiểu | Đo trực tiếp bằng câu hỏi 1 |
| Khối lượng nội dung vượt sức | Đo bằng câu hỏi 4 trước khi cam kết giai đoạn 2 |
| Chương trình lại thay đổi | Lưu phiên bản sách trong từng liên kết |

## 8. Cần bạn quyết định

1. **Đối tượng chính của POC?** Đề xuất: học sinh THCS (lớp 6–9), giáo viên là người duyệt.
2. **Ai duyệt nội dung?** Cần ít nhất 1 giáo viên Sử.
3. **Sản phẩm phi lợi nhuận hay thương mại?** Ảnh hưởng đến giấy phép ảnh, bản đồ và SGK.

## 9. Nguồn và giới hạn

- [Chương trình Lịch sử và Địa lí tiểu học](https://hoatieu.vn/bieu-mau/chuong-trinh-giao-duc-pho-thong-mon-lich-su-va-dia-ly-cap-tieu-hoc-1391)
- [Phân phối chương trình Lịch sử THCS, sách Kết nối tri thức](https://hoatieu.vn/bieu-mau/phan-phoi-chuong-trinh-mon-lich-su-bac-thcs-128491)
- [Thông tư 13/2022, môn Lịch sử THPT](https://caselaw.vn/van-ban-phap-luat/412177-thong-tu-so-13-2022-tt-bgddt-ngay-03-08-2022-cua-bo-truong-bo-giao-duc-va-dao-tao-sua-doi-noi-dung-trong-chuong-trinh-giao-duc-pho-thong-kem-theo-thong-tu-32-2018-tt-bgddt)
- [Thông tư 17/2025 sửa đổi chương trình](https://hoatieu.vn/phap-luat/thong-tu-17-2025-tt-bgddt-237960)
- [Thông báo dùng chung SGK 2026–2027](https://xaydungchinhsach.chinhphu.vn/thong-bao-ve-su-dung-sach-giao-khoa-trong-nam-hoc-20262027-119260501091719617.htm)
- [Dữ liệu historical-basemaps](https://github.com/aourednik/historical-basemaps)
- [Xử phạt doanh nghiệp đăng bản đồ thiếu chủ quyền](https://nhandan.vn/ocop/xu-phat-mot-doanh-nghiep-dang-hinh-ban-do-viet-nam-khong-the-hien-day-du-chu-quyen-quoc-gia-post813938.html)
- [Ngoại lệ và giới hạn quyền tác giả](https://luatminhkhue.vn/cac-ngoai-le-va-gioi-han-quyen-tac-gia.aspx)

Giới hạn: chương trình được đọc qua các trang đăng lại, chưa đối chiếu bản gốc của Bộ. Tìm nhanh chưa thấy sản phẩm tương tự dành cho học sinh, nhưng chưa khảo sát đối thủ kỹ. Phần pháp lý không thay cho tư vấn luật sư.
