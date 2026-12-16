# Thê tử của ta là đại lão Đại Thừa kỳ

[Nghe truyện trên Liên Âm](https://maithanhtrung123.github.io/Th-t-c-a-ta-l-i-l-o-i-Th-a-K-/)

70 chương đầu của *我的妻子是大乘期大佬* do Hàm Ngư Lão Bạch (咸鱼老白) sáng tác. Bản dịch tiếng Việt có hỗ trợ AI dựa trên [bản chữ của iQIYI](https://wenxue.iqiyi.com/book/detail-2dvqqg8367l.html) (chương 1–50) và [bản lưu trữ công khai](https://czbooks.net/n/uip8p1) (từ chương 51). [Trang giới thiệu trên Rongshuxia](https://www.rongshuxia.com/bqx/foclamycur) dẫn tới một ấn bản khác trên Qidian. Hai bản có thể khác nhau đôi chút.

Nhấn **Phát** một lần để bắt đầu. Trang tự phát chương tiếp theo cho đến hết chương 70. Bạn có thể đổi tốc độ, tua 15 giây, đọc phần chữ hoặc tải từng tệp MP3. Giọng nữ Ngọc Huyền được tổng hợp bằng [KorvaTTS](https://github.com/dogenthq/KorvaTTS).

Vị trí nghe được lưu riêng trên từng trình duyệt. Để nghe tiếp trên máy khác, chọn **Chia sẻ**, sao chép liên kết rồi mở trên máy đó và nhấn **Phát**.

## Cập nhật bản đọc

Mỗi chương có một tệp văn bản trong `chapters/`, một dòng tiêu đề tương ứng trong `titles.txt` và một tệp MP3 trong `tracks/`. Giữ số thứ tự gồm hai chữ số cho các tệp từng chương.

1. Sửa lời đọc hoặc tiêu đề trên nhánh chính.
2. Chạy tác vụ **Đọc truyện** trên GitHub Actions với danh sách chương cần tạo lại, ví dụ `[2,3]`.
3. Chạy **Kiểm tra và ghép bộ truyện** với mã lần chạy ở bước 2. Tác vụ kiểm tra âm thanh, cập nhật `playlist.json` và lưu kết quả trên nhánh riêng để nghe thử trước khi hợp nhất.

Khi làm trên máy, dùng Python 3.12, FFmpeg và `korvatts==0.1.3`. Lệnh `python tools/narrate.py 2 3` tạo lại hai chương. Sau đó chạy `python tools/catalog.py` để kiểm tra và cập nhật thời lượng. Dùng máy chủ HTTP hỗ trợ yêu cầu Range để thử chức năng tua.
