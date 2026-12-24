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
- Truyện nhiều hồi: kịch bản ở `docs/kich-ban/`, dữ liệu và cảnh ở `src/world/stories/<id>.ts`, máy chạy ở `src/world/story/`. Có file trong `stories/` thì mốc đó tự mở truyện thay cho cảnh đơn. Mẫu: `bach-dang-1288.ts`. Sửa kịch bản trước, rồi mới sửa lời trong game. Mọi lớp chơi chung một bản, không chọn cấp học. Mỗi hồi phải có `brief` (màn tóm tắt cho người chưa biết gì, mẫu ở `QUY_UOC.md`); giao diện ở `src/world/Brief.tsx`, cảnh đơn lấy từ `detail` của sự kiện.
- Mô hình Blender (người, voi, thuyền, cổng, nhà, tháp): nguồn ở `scripts/blender/*.py`, chạy `blender -b --factory-startup -P <file>` để xuất ra `public/models/*.glb`; nạp và thay thế ở `src/world/models.ts`, người có xương ở `kit/rigged.ts`. Thiếu file thì tự dùng mô hình dựng bằng code.
- Lối vẽ Đông Hồ (`src/world/dongho.ts`): bật bằng `style: 'dong-ho'` trong `world` của hồi, hiện có cả 5 hồi của Bạch Đằng 1288. Không phủ vân giấy, hạt bẩn hay lớp mờ cố định lên màn hình. Cảnh vẫn dựng bằng `kit`; vật liệu tự đổi sang bảng màu `PIGMENTS`, nét viền, mặt người, nếp áo vẽ bằng shader. Giao diện của hồi đó theo lớp `.tranh` trong `src/index.css`.
- Hai mức hình, người chơi chọn ở màn tóm tắt (`src/world/quality.ts`): **Nhẹ** (không bóng đổ, bớt người và cây) và **Đẹp**. Mức Đẹp tự làm mịn mọi hình khối sau khi cảnh dựng xong (`refine.ts`) và trồng cỏ, nên cảnh cứ dựng bằng `kit` như thường. Trong `kit` không được đổi số lần gọi `kit.rand()` theo mức hình, nếu không đồ vật sẽ nằm khác chỗ.
- Xem riêng một cảnh: `?canh=<id>&poster=1` hoặc `&cao-trao=1`.
- `npm run dev -- --port 5199` rồi: `npm run chup-canh` chụp lại ảnh thẻ sau khi sửa cảnh, `npm run e2e` kiểm tra giao diện, `npm run e2e -- --canh` chơi thử các cảnh đơn, `npm run truyen` chơi thử truyện nhiều hồi (`-- --phim` để chụp từng bước).
- Đóng gói: `docker compose up -d --build` rồi mở http://localhost:8080 (đổi cổng bằng biến `PORT`). Build bằng Node, phục vụ file tĩnh bằng Nginx (`docker/nginx.conf`). `.dockerignore` chỉ cho vào những gì cần để build; thêm file cấu hình mới ở gốc thì phải khai ở đó và trong `Dockerfile`.
- `npm run phieu-duyet` tạo lại phiếu cho giáo viên sau khi sửa nội dung.
