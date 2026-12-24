# Đề bài cho người viết kịch bản

Dự án: d:\DangCH\VietTimeline, trò chơi lịch sử 3D cho học sinh Việt Nam lớp 1–12. Bản game hiện tại quá mỏng: mỗi mốc có 4 nhân vật và khoảng 150 chữ. Lần này **chỉ viết kịch bản**, không sửa game, không viết mã.

Đọc trước, theo thứ tự:
1. `docs/kich-ban/QUY_UOC.md`: quy ước bắt buộc.
2. `docs/kich-ban/tu-chu/bach-dang-1288.md`: bản mẫu. Đạt ít nhất mức chi tiết này, nhưng **không sao chép cốt truyện** (đừng câu chuyện nào cũng có quán nước, tấm lưới, người mẹ chờ con).
3. `src/content/events/<thời kỳ>.json`: dữ liệu mốc của bạn (lớp, bài, nguồn đã có).
4. `docs/kich-ban/chuong-trinh-lop-1-9.md` và `chuong-trinh-lop-10-12.md`: yêu cầu cần đạt. Hai file đang được viết song song; nếu chưa có thì tra cứu trước, viết sau, và phải đọc chúng trước khi chốt mục 1. Sự việc nào chương trình đòi hỏi mà câu chuyện chưa có thì bổ sung vào.

Cách làm từng mốc:
- Tra sử liệu trước (WebSearch, tải trang và đọc): trình tự sự việc, nhân vật có thật, địa danh, đời sống, đồ vật, câu nói có trong sử. Đừng đưa thông tin riêng của dự án hay người dùng vào yêu cầu web.
- Tìm **một câu hỏi lớn** và một góc nhìn người thường riêng cho câu chuyện này. Người chơi mỗi mốc một vai khác nhau.
- Phủ **trọn diễn biến** từ nguyên nhân tới kết quả, không chỉ một khoảnh khắc.
- Viết để diễn được: nhân vật muốn gì, sợ gì, thay đổi ra sao; hành động cụ thể, hình cụ thể. Lời thoại phải nghe như người thật nói, có chút hóm hỉnh. Tránh khẩu hiệu và giảng bài.
- Việc của người chơi phải khiến họ **hiểu** sự kiện. Đa dạng giữa các hồi.

File: `docs/kich-ban/<thời kỳ>/<id>.md`. Chạy `node scripts/kiem-kich-ban.mjs <id>` tới khi ĐẠT. Rồi tự đọc lại một lượt như một giáo viên Sử khó tính: sai niên đại, sai trang phục, sai chức danh, lời thoại vô duyên, chỗ nào chỉ kể chứ không làm.

Chỉ tạo file của mình. Không cần commit. Báo cáo cuối thật ngắn: file nào xong, 3–6 điểm giáo viên cần xem nhất, điều chưa kiểm chứng được.
