# Quy ước viết kịch bản

Mỗi mốc lịch sử là một câu chuyện nhiều hồi. Học sinh nhập vai một người bình thường và **tự tay làm** những việc tạo nên sự kiện, thay vì đọc về nó. Bản mẫu: [bach-dang-1288](tu-chu/bach-dang-1288.md).

## 1. Khung câu chuyện
- **4–6 hồi.** Trả lời lần lượt: Vì sao xảy ra? Chuẩn bị ra sao? Diễn ra thế nào? Kết quả gì? Để lại gì hôm nay?
- Không phải mốc nào cũng là trận đánh. Mốc cải cách, văn hóa, kinh tế kể qua đời sống của người dân trước và sau thay đổi. Phải có mâu thuẫn, lựa chọn, hậu quả.
- **10–18 nhân vật** cả câu chuyện, mỗi hồi 3–5 người. Có 2–3 nhân vật đi suốt để người chơi thương và nhớ. Sau biến cố phải gặp lại họ.
- **45–120 câu thoại** cả câu chuyện, tính cả các câu đáp theo lựa chọn (mỗi lần chơi chỉ nghe một nhánh). Mỗi câu **tối đa 14 từ**, mỗi lượt nói tối đa 3 câu.
- Mỗi hồi có **một việc chính** cho người chơi làm và **một khung hình lớn** đáng nhớ.
- **Chim Lạc** bằng đồng là bạn dẫn đường, có mặt trong mọi câu chuyện. Chỉ chim được nói bằng giọng người thời nay (giải thích từ khó, nêu năm, nói điều người trong cảnh chưa thể biết). Mỗi hồi tối đa 2 câu.

## 2. Kho việc làm (chỉ dùng các loại này, để game dựng một lần dùng nhiều nơi)
| Mã | Việc | Ví dụ |
|---|---|---|
| ĐI | Đi theo, dẫn đường, đưa người | Dắt đoàn sơ tán qua cầu |
| TÌM | Tìm vật hoặc người trong cảnh | Tìm 3 dấu mực nước |
| MANG | Mang vật tới đúng chỗ. Ghi rõ cách mang (xem bảng dưới) | Khiêng sọt thóc ra hầm |
| LÀM | Việc tay chân, bấm từng nhát | Đẽo cọc, vun lá, nện cọc, đánh trống |
| CHỌN | Chọn một trong 2–3 cách, thấy ngay hậu quả | Chọn chỗ đóng cọc |
| XẾP | Xếp đúng thứ tự | Xếp 4 bước của kế hoạch |
| CANH | Bấm đúng thời điểm | Đợi triều rút rồi đánh trống |
| LÁI | Chèo thuyền, cưỡi voi, đẩy xe | Chèo thuyền nhử địch |
| NHỊP | Bấm theo nhịp | Trống trận, hò kéo gỗ |
| GHÉP | Ghép các mảnh | Ghép hoa văn, bản đồ, chiếu chỉ |
| NGẮM | Leo lên cao, nhìn, chỉ ra điểm | Đếm thuyền từ vọng gác |

**Cách mang** (game có sẵn hoạt ảnh, đi chậm lại theo sức nặng, đặt xuống nghỉ được): `gio` ôm giỏ, `cui` ôm bó củi, `bat` bưng bát, `bao` vác bao, `ra` vác bó rạ, `day` khoác cuộn dây, `ganh` gánh hai thúng, `nuoc` gánh nước, `khieng` hai người khiêng sọt, `coc` hai người khiêng cọc nhọn, `cot` hai người khiêng cột nhà.

**Việc tay chân** (3–6 nhát mỗi việc): `vo` nện vồ (giữ lấy đà rồi thả), `riu` đẽo, chặt, `cuoc` cuốc, `bua` đóng búa, `dui` đánh trống, `mo` gõ mõ, `keo` kéo dây, `day` đẩy, `phu` vun, phủ, bới, `quat` quạt bếp, `non` phất nón, `co` phất cờ lệnh.

**Chèo thuyền:** `cheo` đứng chèo hai mái, `dam` ngồi chèo mái dầm, `sao` cầm sào dò đáy. Rẽ trái thì mái phải đẩy mạnh, rẽ phải thì mái trái đẩy mạnh.

**Độ sâu mỗi hồi:** 2–4 việc nối nhau thành một chuỗi có lí do (có đồ mới làm được, làm xong thì cảnh đổi), không lặp cùng một cách mang trong một hồi. Mỗi hồi có 1–3 thứ "chạm cho vui", mỗi thứ một câu ngắn.

**Độ sâu cốt truyện:**
- 2–4 "sợi dây" đi qua nhiều hồi: một đồ vật, một lời hứa, một người gặp lại. Gieo ở hồi đầu, trả ở hồi cuối.
- 1–2 lần em **tự chọn câu nói** (không có đúng sai). Hồi sau phải có người nhắc lại đúng câu ấy. Trong mã: bước `choose` có `key`, mỗi lựa chọn có `id`, câu nhắc lại khai `if: 'key=id'`; ai vào thẳng hồi sau thì câu ấy được bỏ qua, nên đoạn thoại vẫn phải trọn nghĩa khi thiếu nó.
- Cảnh xúc động nhất phải do em tự làm (tự nhặt, tự kéo, tự đưa), không để thành đoạn phim ngồi xem.
- Có ít nhất một hồi đổi nhịp: đêm, im lặng, hồi hộp, hoặc nghỉ chân trò chuyện.

**Các việc lớn máy có sẵn thêm:** `sneak` lẻn qua lính canh theo bụi cây, `row` tự lái thuyền tới từng chỗ, `errand` có `find` là đi tìm người hoặc vật, `follow` cho một người chạy theo sau em, `signal` phất cờ lệnh sang trái, giữa, phải theo dấu hiện trên cảnh. Bước `work` có `who` là xem người khác làm việc ấy. `sneak` có `call` là tiếng kêu báo an toàn, im bặt khi lính canh tới gần. Chỗ của `errand` có `gone` thì đồ mang tới biến mất sau khi đặt. Cảnh phim có `note` là dòng chữ nhỏ, dùng để nói rõ chỗ nào là tưởng tượng.

- Làm sai không thua, không mất điểm: nhân vật nhắc nhẹ rồi cho làm lại. Lựa chọn trái lịch sử thì cho thấy hậu quả trong vài giây rồi quay lại.
- Người chơi không trực tiếp đâm chém, bắn người. Vai của em là đưa tin, chèo thuyền, đánh trống, cứu người, dựng, tìm.

## 3. Một bản chơi cho mọi lớp
Chủ dự án quyết ngày 24/12/2026: mọi người chơi giống nhau, không chọn cấp học. Khi đưa vào game, dựng hết các đoạn trong kịch bản.
- **[TH]**, **[THCS]**, **[THPT]** chỉ còn là ghi chú cho giáo viên biết đoạn ấy gắn với chương trình cấp nào.
- Vì học sinh nhỏ cũng gặp đoạn khó: lời phải dễ hiểu, thẻ chữ thật ngắn, không bắt trả lời đúng mới được đi tiếp.
- Phần [TH] đứng riêng vẫn phải kể trọn câu chuyện.

## 4. Đúng sử
- Điều nói như sự thật phải có nguồn đã mở đọc. Không nhớ chắc thì ghi "chưa kiểm chứng" ở mục 8 của kịch bản.
- **Nhân vật có thật không nói lời bịa.** Họ xuất hiện từ xa, làm việc có thật, hoặc nói câu có trong sử liệu: ghi `(sử liệu: tên sách)` và giữ đúng lời trích. Người dân, người lính kể lại việc họ làm.
- Truyền thuyết phải để nhân vật nói "người ta kể rằng" và ghi vào bảng Thật và hư cấu.
- Số quân, ngày tháng có tranh cãi: lời thoại nói ước lượng ("hàng vạn"), con số và tranh cãi ghi ở mục giáo viên.
- Dùng "khai phá vùng đất phía Nam", không dùng "mở cõi". Tôn trọng mọi dân tộc; đối phương là con người, tránh lời miệt thị ("giặc" chỉ dùng trong lời người đương thời).
- Không máu me, không xác người. Mất mát thể hiện bằng im lặng, chỗ ngồi trống, chiếc nón để lại.
- Cờ đỏ sao vàng chỉ dùng từ 1945 (năm 1940–1945 chỉ khi có nguồn). Không quốc kì nước khác. Bản đồ toàn quốc hiện đại phải có Hoàng Sa, Trường Sa.
- Không chép văn bản sách giáo khoa. "Yêu cầu cần đạt" của chương trình được trích ngắn.

## 5. Mẫu một kịch bản (giữ đúng tên mục và cách viết, vì có script đọc)
```
# <Năm>: <Tên câu chuyện>
Bảng thông tin: id, thời kỳ, lớp, thời lượng, vai của em, nhân vật đi suốt, câu hỏi lớn
## 1. Cần học được gì        bảng: Yêu cầu | Lớp | Thể hiện ở hồi nào
## 2. Tóm tắt câu chuyện     5–8 câu
## 3. Nhân vật               bảng: Tên | Là ai | Thật/hư cấu | Tính cách, mong muốn | Hồi
## 4. Kịch bản
### Hồi 1. <Tên> [TH]
**Tóm tắt mở hồi:** cho người chưa biết gì về lịch sử. Bốn dòng gạch đầu dòng:
- Bối cảnh (hồi 1) hoặc Trước đó (các hồi sau): tối đa 28 từ
- Ở hồi này: chuyện gì xảy ra, tối đa 28 từ, không làm lộ đáp án của việc phải chọn
- Việc của em: một câu
- Từ cần biết: 2–4 từ khó, mỗi từ giải thích tối đa 14 từ
**Học được:** ...
**Nơi chốn:** nơi, thời gian, giờ, thời tiết, âm thanh
**Khung hình lớn:** ...
**Diễn biến:** các bước đánh số. Lời thoại mỗi câu một dòng:
> **Tên:** Câu nói.
**Việc của em (MÃ):** cách chơi, khi đúng, khi sai
**Chuyển cảnh:** ...

**Khép hồi:** việc vừa xong, tối đa 14 từ. *Câu dẫn:* một câu hỏi mở sang hồi sau, tối đa 14 từ. Hiện ở màn khép hồi trong game (`closing`).
## 5. Đoạn phim cao trào     bảng: Giây | Hình | Tiếng | Chữ trên màn hình
## 6. Ôn bài                 4 câu, ưu tiên dạng xếp, ghép, chỉ trên hình; có đáp án
## 7. Thật và hư cấu         bảng: Chi tiết | Mức chắc chắn | Ghi chú
## 8. Cho giáo viên          điểm cần duyệt, tranh cãi, câu hỏi thảo luận
## 9. Cho người dựng game    bối cảnh, mô hình, hiệu ứng: có sẵn / cần thêm
## 10. Nguồn                 link đã mở được
```
Lời của chim viết `> **Chim Lạc:** ...`. Lựa chọn viết `- (A) ... → hậu quả`. Đoạn chỉ dành cho mức cao đặt trong dòng bắt đầu bằng `[THCS]` hoặc `[THPT]`.

Kiểm tra: `node scripts/kiem-kich-ban.mjs <đường dẫn file>` phải sạch lỗi.
