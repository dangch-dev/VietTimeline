# VietTimeline

POC lịch sử Việt Nam cho học sinh lớp 1–12: dòng thời gian 33 mốc, 6 thời kỳ; mỗi mốc là một thế giới 3D để đi lại, gặp nhân vật và xem một đoạn phim ngắn. Kế hoạch ban đầu: `KE_HOACH_POC.md` (phạm vi 938 – 1527, đã được mở rộng).

## Quy tắc nội dung
- Rất ít chữ: câu dẫn tối đa 12 từ, mỗi mục Sổ tay tối đa 28 từ, mỗi câu nhân vật tối đa 14 từ. Chữ dài chỉ nằm trong Sổ tay.
- Không chép văn bản hoặc ảnh sách giáo khoa. Chỉ dẫn lớp, số bài, tên bài.
- Mỗi sự kiện phải có nguồn. Giữ `reviewStatus: "draft"` tới khi giáo viên duyệt.
- Nhân vật trò chuyện là người dân, người lính vô danh. Không đặt lời bịa cho nhân vật có thật.
- Bản đồ toàn quốc hiện đại phải có Hoàng Sa, Trường Sa và được người duyệt trước khi thêm.
- Dùng "khai phá vùng đất phía Nam", không dùng "mở cõi".
- Lớp 1 chưa học lịch sử, liên kết lớp 1 là `suggested` và giao diện phải nói rõ.

## Kỹ thuật
- Vite, React, TypeScript, Tailwind 4, three.js. Không thêm thư viện nếu chưa thật cần.
- Nội dung: `src/content/eras.json`, `src/content/events/<thời kỳ>.json`. Màu theo thời kỳ: `src/content/themes.ts`; phông và màu chung: `src/index.css`.
- Thế giới 3D: `src/world/engine.ts` (đi lại, trò chuyện, phim), `src/world/kit.ts` + `kit/` (mô hình dùng chung, xem `KIT_API.md`), `src/world/scenes/<thời kỳ>.ts` (từng cảnh, quy tắc ở `BRIEF.md`).
- Truyện nhiều hồi: kịch bản ở `docs/kich-ban/`, dữ liệu và cảnh ở `src/world/stories/<id>.ts`, máy chạy ở `src/world/story/`. Có file trong `stories/` thì mốc đó tự mở truyện thay cho cảnh đơn. Mẫu: `bach-dang-1288.ts`. Sửa kịch bản trước, rồi mới sửa lời trong game. Mọi lớp chơi chung một bản, không chọn cấp học. Mỗi hồi phải có `brief` (màn tóm tắt cho người chưa biết gì, mẫu ở `QUY_UOC.md`); trong truyện hiện thành tranh cuộn mở hồi rồi ba trang đọc, hết hồi có màn khép hồi lấy từ `closing` (`src/world/story/Pages.tsx`); cảnh đơn dùng `src/world/Brief.tsx`, lấy từ `detail` của sự kiện.
- Hành động trong truyện: mang đồ ở `story/carry.ts` (ôm, vác, gánh, khiêng), việc tay chân ở `story/work.ts` (đẽo, nện, cuốc, vun, đẩy, kéo, đánh trống), chèo thuyền ở `story/rowing.ts` (rẽ trái thì mái phải đẩy). Danh sách mã ở `docs/kich-ban/QUY_UOC.md`; bước `errand` khai `load`, `work`, `stand` cho từng chỗ, bước `work` làm tại chỗ, `things` của hồi là thứ chạm cho vui. Tay và thân người khai qua `userData.act` (`kit/rigged.ts`), không tự xoay xương trong cảnh. Tìm đường ở `src/world/path.ts`.
- Độ sâu truyện: `choose` có `key` thì nhớ câu em chọn (localStorage `viettimeline-nho-<id>`), hồi sau nhắc lại bằng `if: 'key=id'` ở câu hoặc bước; người vào thẳng hồi sau chưa có gì để nhớ nên đoạn ấy vẫn phải trọn nghĩa khi bỏ câu đi. Bước `sneak` lẻn qua lính canh, `row` tự lái thuyền, `errand` có `find` là đi tìm, `follow` cho người chạy theo sau em, `signal` phất cờ lệnh ba hướng; `work` có `who` là người khác làm, `sneak` có `call` là tiếng ếch báo an toàn, cảnh phim có `note` để ghi chỗ tưởng tượng.
- Mô hình Blender (người, voi, thuyền, cổng, nhà, tháp): nguồn ở `scripts/blender/*.py`, chạy `blender -b --factory-startup -P <file>` để xuất ra `public/models/*.glb`; nạp và thay thế ở `src/world/models.ts`, người có xương ở `kit/rigged.ts`. Thiếu file thì tự dùng mô hình dựng bằng code.
- Lối vẽ đổi theo thời kỳ, khai bằng `style` trong cảnh hoặc `world` của hồi, bảng màu và nét ở `src/world/looks.ts`: Cổ đại `dong-son`, Bắc thuộc `dat-nung`, Tự chủ `dong-ho`, Phân tranh `men-lam`, Cận đại `tranh-in`, 1945–1975 `co-dong`, từ 1986 `hien-dai`. Càng về sau càng ít nét viền, sáng tối càng thật. Nắng tia ở `co-dong` phải màu vàng, không dùng mặt trời đỏ tia đỏ trắng. Máy vẽ chung là `src/world/dongho.ts`. Không phủ vân giấy, hạt bẩn hay lớp mờ cố định lên màn hình. Cảnh vẫn dựng bằng `kit`; vật liệu tự đổi sang bảng màu `PIGMENTS`, nét viền, mặt người, nếp áo vẽ bằng shader. Giao diện theo lớp `.tranh` và `data-loi` trong `src/index.css`. Vật li ti đặt `userData.net = 'hat'` để không bị viền đen.
- Hai mức hình, người chơi chọn ở màn tóm tắt (`src/world/quality.ts`): **Nhẹ** (không bóng đổ, bớt người và cây) và **Đẹp**. Mức Đẹp tự làm mịn mọi hình khối sau khi cảnh dựng xong (`refine.ts`) và trồng cỏ, nên cảnh cứ dựng bằng `kit` như thường. Trong `kit` không được đổi số lần gọi `kit.rand()` theo mức hình, nếu không đồ vật sẽ nằm khác chỗ.
- Xem riêng một cảnh: `?canh=<id>&poster=1` hoặc `&cao-trao=1`.
- `npm run dev -- --port 5199` rồi: `npm run chup-canh` chụp lại ảnh thẻ sau khi sửa cảnh, `npm run e2e` kiểm tra giao diện, `npm run e2e -- --canh` chơi thử các cảnh đơn, `npm run truyen` chơi thử truyện nhiều hồi (`-- --phim` để chụp từng bước).
- Đóng gói: `docker compose up -d --build` rồi mở http://localhost:8080 (đổi cổng bằng biến `PORT`). Build bằng Node, phục vụ file tĩnh bằng Nginx (`docker/nginx.conf`). `.dockerignore` chỉ cho vào những gì cần để build; thêm file cấu hình mới ở gốc thì phải khai ở đó và trong `Dockerfile`.
- `npm run phieu-duyet` tạo lại phiếu cho giáo viên sau khi sửa nội dung.
