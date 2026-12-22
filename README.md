# Liên Âm · Thư viện truyện audio

[Nghe truyện trên Liên Âm](https://maithanhtrung123.github.io/Audio-Manhua/)

Thư viện truyện dịch tiếng Việt có hỗ trợ AI kèm trình phát audio giọng nữ Ngọc Huyền ([KorvaTTS](https://github.com/dogenthq/KorvaTTS)) và chế độ đọc chữ trực tiếp. Mở trang chính để chọn bộ truyện muốn nghe hoặc đọc:

1. **Thê tử của ta là đại lão Đại Thừa kỳ** (*我的妻子是大乘期大佬* — Hàm Ngư Lão Bạch): 70 chương dịch kèm đủ 70 bản đọc MP3 giọng Ngọc Huyền (nguồn [iQIYI](https://wenxue.iqiyi.com/book/detail-2dvqqg8367l.html) chương 1–50 và [czbooks](https://czbooks.net/n/uip8p1) từ chương 51).
2. **Nam sinh của học viện nữ sinh** (*女子学院的男生* — Ma Thần Thôn Thiên): 15 chương đầu dịch từ [bản chữ trên 8book](https://8book.com/novelbooks/141985), đầy đủ bản đọc chữ và audio giọng Ngọc Huyền.
3. **I Don't Want to Shrink!** (*我不想变小啊* — Ah Jiu): 5 chương đầu dịch sang tiếng Anh từ [czbooks](https://czbooks.net/n/s6gdd36h), kèm bản đọc tiếng Anh giọng châu Á (`en-SG-LunaNeural`).
4. **Ta Mô Phỏng Trường Sinh Lộ** (*我的模拟长生路* — Phẫn Nộ Đích Ô Tặc) có [25 chương đầu](stories/ta-mo-phong-truong-sinh-lo/chapters/) dịch từ [czbooks](https://czbooks.net/n/s6pal3) kèm bản đọc giọng Ngọc Huyền.

## Tính năng trình phát

Nhấn **Phát** một lần để bắt đầu; trang tự chuyển sang chương tiếp theo có audio. Người nghe có thể đổi tốc độ phát, tua 15 giây, chuyển qua lại giữa danh sách chương và phần đọc chữ, tải từng tệp MP3 hoặc dùng **Chọn truyện** để quay về thư viện. Vị trí nghe được lưu riêng cho từng truyện trên trình duyệt và có thể chia sẻ qua liên kết **Chia sẻ**.

## Cập nhật bản đọc

Danh mục truyện được khai báo trong `library.json`. Bộ đầu tiên nằm tại thư mục gốc (`chapters/`, `titles.txt`, `tracks/`), các bộ tiếp theo nằm dưới `stories/<id>/`. Giữ số thứ tự gồm hai chữ số cho các tệp từng chương.

1. Sửa lời đọc hoặc tiêu đề trên nhánh chính.
2. Chạy tác vụ **Đọc truyện** trên GitHub Actions, chọn mã truyện (`story`) và nhập danh sách chương cần tạo lại, ví dụ `[1,2,3,4,5]`.
3. Chạy **Kiểm tra và ghép bộ truyện** với cùng `story` và mã lần chạy ở bước 2. Tác vụ kiểm tra âm thanh, cập nhật `playlist.json` cùng `library.json` và lưu kết quả trên nhánh riêng để nghe thử trước khi hợp nhất.

Khi làm trên máy, dùng Python 3.12, FFmpeg và `korvatts==0.1.3`:

```bash
python tools/narrate.py --story nam-sinh-hoc-vien-nu-sinh 1 2 3 4 5
python tools/catalog.py --story nam-sinh-hoc-vien-nu-sinh
```

Dùng máy chủ HTTP hỗ trợ yêu cầu Range trên `127.0.0.1` để thử chức năng tua.

Với **Ta Mô Phỏng Trường Sinh Lộ**, tùy chọn `simplePunctuation` giữ một giọng Ngọc Huyền xuyên suốt và dùng dấu chấm, dấu phẩy để ngắt nhịp. Phần chữ trong trình đọc vẫn giữ dấu câu gốc.

```bash
python tools/narrate.py --story ta-mo-phong-truong-sinh-lo --assets-dir ../audio-work/korva/assets 1
python tools/catalog.py --story ta-mo-phong-truong-sinh-lo
```
