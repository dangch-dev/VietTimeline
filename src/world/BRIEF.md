# Đề bài cho người dựng nội dung một thời kỳ

Sản phẩm: học sinh Việt Nam bước vào từng mốc lịch sử như chơi game 3D low-poly: đi lại, gặp 3–4 nhân vật để nghe chuyện, trả lời một câu hỏi, rồi xem đoạn phim cao trào thật hùng vĩ. Rất ít chữ.

Đọc trước: `src/content/types.ts`, `src/content/themes.ts`, `src/world/types.ts`, `src/world/KIT_API.md`, `src/world/kit.ts`.

Bạn chỉ tạo hai file:
1. `src/content/events/<eraId>.json`: mảng HistoryEvent, theo thứ tự thời gian.
2. `src/world/scenes/<eraId>.ts`: `export const scenes: WorldSpec[]`, mỗi sự kiện một cảnh.

## Nội dung
- Đúng sử liệu. Kiểm tra năm, tên, địa danh, kết quả bằng WebSearch và curl. Mỗi sự kiện có 2 nguồn https bạn đã thật sự mở được. Trang bài học VietJack hoặc Loigiaihay dùng được, nên có thêm báo, bảo tàng hoặc cổng thông tin chính thống. Không bịa đường dẫn.
- Tự viết lời, không chép sách giáo khoa. Tiếng Việt giản dị cho học sinh THCS. Tuân thủ giới hạn chữ trong types.ts.
- `reviewStatus`: "draft". Dùng "khai phá vùng đất phía Nam", không dùng "mở cõi".
- Nhân vật trong cảnh là người bình thường (cô lái đò, người lính, thợ đúc...) do ta dựng. Không đặt lời bịa vào miệng nhân vật có thật. Có thể nhắc tên họ, hoặc cho họ xuất hiện từ xa không nói.
- Không máu me, không xác người. Tôn trọng mọi dân tộc.
- Không dựng bản đồ. Cờ: chỉ dùng cờ đỏ sao vàng từ 1945 trở đi (`star: true`, màu #DA251D). Trước đó dùng cờ trơn, không chữ, không quốc kì nước khác.
- `bookEdition`: "Kết nối tri thức" cho lớp 2–12; lớp 1 ghi "Gợi ý của dự án", mention "suggested".

## Cảnh 3D
- Người chơi xuất phát quanh z = 25 tới 35, đi về -z. Đặt NPC dẫn đường, NPC cuối ở chỗ nhìn rõ quang cảnh lớn nhất.
- Mỗi cảnh phải có một khung hình choáng ngợp: đám đông, đoàn thuyền, thành lũy, núi. Dùng crowd, forest, range để có chiều sâu; cận cảnh, trung cảnh, viễn cảnh. Phủ cả bốn phía vì người chơi xoay nhìn được.
- Các cảnh trong một thời kỳ phải khác nhau về giờ trong ngày, địa hình, bố cục.
- Dùng `kit.theme` cho màu áo, cờ, mái; vật liệu tự nhiên giữ màu tự nhiên hơi trầm.
- `build` trả về hàm cập nhật. Khi f chạy 0 → 1 thì cao trào diễn ra (nước rút, thuyền cháy, cờ kéo lên, đoàn quân tiến). Bật tắt lửa, khói bằng `group.visible`. Giữ kết quả khi f = 1.
- Hiệu năng: dưới khoảng 250 lời gọi kit mỗi cảnh; dùng crowd và forest thay cho vòng lặp person, tree. Dùng `kit.rand()` thay Math.random.
- Không đặt vật cản lên NPC, chỗ xuất phát hoặc đường đi giữa họ. NPC không đứng dưới nước.
- Hạn chế tự dựng hình phức tạp; ưu tiên kit, thêm vài khối riêng để cảnh có dấu ấn (dùng kit.box/cyl/cone).

## Kiểm tra
Chạy `npx tsc --noEmit` và sửa lỗi trong file của bạn (bỏ qua file người khác). Các module kit đang được viết song song, nên có thể chưa có trong vài phút đầu; cứ viết theo chữ ký. Khi trang chạy được, xem cảnh ở `http://localhost:5199/?canh=<eventId>&poster=1` (góc poster) và `&cao-trao=1` (cuối phim) bằng playwright-core headless, `channel: 'chrome'`, args `['--use-angle=d3d11','--enable-gpu']`, viewport 960x540, chờ `window.__sanSang === true`. Lưu ảnh vào thư mục scratchpad của bạn, xem bằng Read rồi sửa chỗ xấu hoặc sai. Không khởi động server khác. Không sửa file ngoài hai file của mình.

Hạn: khoảng 10 phút. Nộp bản chạy được sớm rồi mới trau chuốt. Báo cáo cuối thật ngắn: đã làm gì, điều gì giáo viên cần xem, điều gì chưa kiểm tra được.
