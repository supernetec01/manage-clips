# Cách Vũ Manage

Ứng dụng desktop tiếng Việt để quản lý tệp và trạng thái đăng tải theo từng dự án video. Dữ liệu được lưu trên máy và ứng dụng có thể chạy ngoại tuyến sau khi cài phụ thuộc.

## Chạy trên máy tính

### Chạy trực tiếp trên Windows

Giải nén gói ZIP tải về. Mở tệp `Cach-Vu-Manage-V5.2.7z.001` bằng 7-Zip, rồi giải nén vào một thư mục mới. Thoát phiên bản đang mở và chạy **Cách Vũ Manage.exe** trong thư mục mới. Dữ liệu đã lưu được đọc lại khi dùng cùng tài khoản Windows.

### Chạy từ mã nguồn

1. Giải nén mã nguồn và mở PowerShell hoặc Terminal trong thư mục chứa `package.json`.
2. Cài [Node.js 24 LTS](https://nodejs.org/) nếu máy chưa có Node.js.
3. Chạy hai lệnh sau. Lần đầu cần Internet để tải Electron.

   ```sh
   npm ci
   npm start
   ```

Bản này chạy từ mã nguồn với Electron. Trên Linux cần có phiên desktop và Chromium sandbox hoạt động. Có thể kiểm tra cú pháp mã nguồn bằng `npm run check`.

Để tự tạo bộ cài trên Windows x64, chạy `npm ci` rồi `npm run build:win`. Bộ cài được ghi vào thư mục `dist`.

## Luồng làm việc

1. **Chọn thư mục mặc định nếu cần.** Thư mục này chỉ là nơi hộp chọn tệp mở đầu tiên. Bạn có thể chọn mỗi tệp từ một thư mục hoặc ổ đĩa khác nhau.
2. **Thêm dự án.** Bấm **Dự án mới**, nhập tên, rồi chọn **Dịch phim**, **TikTok Store** hoặc **TikTok Affiliate**. Với video nguồn, dùng **Thêm tệp** để chọn nhiều clip cùng lúc hoặc bổ sung từ thư mục khác. Bấm số lượng tệp trong bảng để xem danh sách và mở từng vị trí lưu. Dữ liệu từ phiên bản cũ được xếp mặc định vào Dịch phim và một đường dẫn nguồn cũ trở thành danh sách một tệp.
3. **Cập nhật tiến độ.** Chọn **Chờ đăng tải** khi hoàn thành video và **Đã đăng tải** sau khi đăng. Ứng dụng điền ngày theo máy khi chuyển trạng thái. Bạn có thể sửa ngày trong biểu mẫu. Dùng bộ lọc loại nội dung, trạng thái hoặc ô tìm kiếm để tìm dự án.
4. **Tìm tệp và sao chép caption.** Bấm tên tệp trong bảng để hiện vị trí lưu trong trình quản lý tệp của hệ điều hành. Bấm caption để sao chép nguyên văn.
5. **Gắn lại tệp sau khi di chuyển.** Nếu đổi tên hoặc di chuyển tệp hay thư mục chứa tệp, mở dự án rồi bấm **Đổi tệp** để cập nhật đường dẫn.

Ứng dụng lưu thông tin dự án và đường dẫn đầy đủ của từng tệp. Tệp gốc vẫn ở vị trí bạn chọn. Dữ liệu dự án nằm trong `projects.json` ở thư mục dữ liệu `Clipdesk`. Bản cập nhật đọc các liên kết tương đối trước đây theo thư mục cũ và lưu chúng thành đường dẫn đầy đủ trong lần ghi tiếp theo. Khi sao lưu, giữ cả `projects.json` và các tệp đã gắn.

## Thao tác nhanh trong bảng dự án

- Đổi trạng thái ngay trong cột **Trạng thái**. Khi chọn **Đã đăng tải**, nhập link TikTok và ngày đăng trong hộp xác nhận.
- Mỗi đường dẫn **Video hoàn thiện** chỉ được gắn mới cho một dự án. Khi chọn trùng, ứng dụng báo tên dự án đang dùng tệp. Các liên kết trùng từ bản cũ được đánh dấu trong bảng để bạn tự đối chiếu.
- Hộp chọn tệp mở ở thư mục của lần chọn tệp thành công gần nhất, kể cả sau khi khởi động lại. Nếu thư mục đó không còn, ứng dụng dùng thư mục mặc định còn truy cập được. Bấm **Đổi thư mục** để đặt lại nơi mở.

## Quản lý kênh

Mở **Kênh** để thêm và sửa các kênh. Bản mới có sẵn **KOC A**, **KOC B**, **Store A** và **Store B**. Bạn có thể gắn một tài khoản TikTok cho mỗi kênh. Trong dự án, chọn **Kênh đăng** và **Loại nội dung**. Bảng dự án và hàng chờ đều lọc được theo kênh. Hàng chờ ưu tiên tài khoản của kênh khi đã thiết lập.

Dự án cũ xuất hiện trong **Chưa gán kênh**. Bạn có thể chọn kênh trong từng dự án hoặc bật **Gán các dự án chưa có kênh nếu tài khoản TikTok trùng khớp** khi lưu kênh. Tùy chọn này dùng tài khoản trùng chính xác và giữ nguyên các dự án đã gán.

Đổi tên kênh sẽ cập nhật tên trong dự án và báo cáo. Khi **Lưu trữ**, kênh còn nguyên lịch sử và bạn vẫn có thể sửa dự án đã gán. Dự án mới chỉ chọn được kênh đang hoạt động. Để xóa kênh, chuyển hoặc bỏ gán các dự án trước, rồi xác nhận xóa ở màn hình **Kênh**.

## Lịch đăng

1. Vào **Lịch đăng**, chọn kênh và bấm **Cài khung giờ**. Chọn số video mỗi ngày, khoảng giờ và các ngày đăng. Ví dụ, **3 video** trong khoảng **09:00–19:00** cho các khung **09:00**, **14:00**, **19:00**. Bạn có thể chỉnh riêng từng giờ.
2. Bấm **Gán video** trên lịch để chọn dự án chưa lên lịch của kênh, hoặc mở dự án và dùng **Gợi ý khung trống**. Để dời giờ hoặc bỏ lịch, mở video đã gán trên lịch và sửa ngày giờ trong dự án. Bảng Dự án và Hàng chờ dùng nhãn xanh **Đã lên lịch** và nhãn đỏ **Chưa lên lịch**. Khi lưu, các màn hình dùng cùng dữ liệu và tự cập nhật.
3. Mỗi khung của một kênh chứa một video. Khi đổi cài đặt, giờ đã gán được giữ và vẫn tính vào mục tiêu ngày. Nếu ngày đã đủ số video, chọn ngày khác. Kênh đang lưu trữ giữ lịch cũ để đối chiếu.
4. Lịch hiển thị theo **giờ Việt Nam (UTC+7)**. Thông báo nhắc dùng cài đặt của từng kênh khi ứng dụng đang mở và hệ điều hành cho phép. Video chưa đăng qua giờ sẽ được đánh dấu **Quá giờ đăng**. Sau khi đăng trên TikTok, xác nhận và lưu link như trước. Báo cáo tuần dùng ngày đăng thực tế.

## Hàng chờ đăng TikTok

1. Lưu **Tài khoản TikTok dự kiến**, video hoàn thiện và **Caption đăng tải** trong dự án. Với TikTok Store, giữ nội dung dựng video trong **Kịch bản nội bộ**.
2. Chuyển dự án sang **Chờ đăng tải**. Trong **Hàng chờ đăng**, lọc theo tài khoản, bấm tên tệp để mở vị trí lưu hoặc **Sao chép** để lấy caption.
3. Bấm **Mở Studio** để mở trang tải video TikTok Studio trong trình duyệt mặc định. Kiểm tra tài khoản đang đăng nhập, chọn video, dán caption và đăng trên TikTok.
4. Khi đăng xong, quay lại bấm **Xác nhận đã đăng**, dán link video hoặc link chia sẻ TikTok, kiểm tra ngày đăng rồi lưu. Dự án rời hàng chờ và nút **Xem bài TikTok** xuất hiện trong bảng dự án. Việc mở Studio giữ nguyên trạng thái.

Dự án cũ đã đánh dấu đăng vẫn có thể chỉnh sửa nếu chưa có link. Với **TikTok Affiliate**, có thể lưu **Loại sản phẩm**, **Tên sản phẩm** và **Link hoặc mã sản phẩm** để tra cứu khi gắn thẻ trên TikTok.

## Báo cáo tuần

Mở **Báo cáo tuần** rồi chọn một ngày trong tuần muốn xem. Bảng tính từ thứ Hai đến Chủ nhật theo lịch trên máy, có số tổng, chi tiết theo loại nội dung và chi tiết theo kênh. **Video hoàn thành** dựa trên ngày hoàn thành, còn **Video đã đăng** dựa trên ngày đăng. Một dự án có thể xuất hiện ở hai tuần khác nhau nếu hai ngày rơi vào hai tuần khác nhau. Dự án cũ thiếu ngày chỉ được tính khi đã bổ sung ngày tương ứng. Khi sửa trạng thái về **Chưa xong**, ngày hoàn thành và đăng được xóa khỏi báo cáo. Khi sửa từ **Đã đăng tải** về **Chờ đăng tải**, chỉ ngày đăng bị xóa.

## Lỗi chọn tệp và cách xử lý

Trong biểu mẫu dự án, bấm **Chọn tệp** hoặc **Thêm tệp** ở đúng dòng, rồi chọn trực tiếp tệp trong hộp thoại. Ví dụ, chọn `video.mp4` ở dòng **Video gốc**, `am-thanh.mp3` ở dòng **Âm thanh gốc** và `phu-de.srt` ở dòng **Bản dịch tiếng Việt**. Trên Windows, bạn cũng có thể dán đường dẫn đầy đủ vào ô **File name** và bấm **Gắn tệp**.

| Hiện tượng | Cách xử lý |
| --- | --- |
| Hộp thoại Windows hiện **Select Folder**, ô **Folder** và danh sách trống | Hộp thoại đang lọc theo thư mục, nên tệp bên trong có thể bị ẩn. Trong bản cập nhật, **Chọn tệp** mở hộp chọn tệp ngay cả khi chưa chọn thư mục mặc định. **Chọn thư mục** trên màn hình chính vẫn mở hộp chọn thư mục. |
| Thiếu một tệp trong danh sách chọn | Kiểm tra bộ lọc định dạng. Có thể chuyển sang **Tất cả tệp** để nhìn thấy tệp. Nếu chọn sai định dạng, ứng dụng sẽ báo danh sách đuôi được hỗ trợ. Phụ đề phải có đuôi `.srt`, kể cả khi Windows đang ẩn phần mở rộng. |
| Bấm tên tệp nhưng vị trí lưu không mở | Kiểm tra xem tệp đã bị đổi tên, di chuyển, ổ đĩa đã ngắt kết nối hay thư mục đồng bộ chưa sẵn sàng. Sau khi kiểm tra, mở dự án và dùng **Đổi tệp** nếu đường dẫn đã đổi. |

## Các tình huống cần kiểm tra trước khi phát hành

- Trên Windows, dùng thư mục như `Downloads\TẾT 2027` và tệp có tên tiếng Việt hoặc khoảng trắng. Từ màn hình chưa chọn thư mục mặc định, bấm **Chọn tệp** và xác nhận hộp thoại cho phép chọn tệp. Kiểm tra riêng **Chọn thư mục** trên màn hình chính.
- Hủy hộp chọn tệp rồi mở lại. Gắn một tệp và hủy toàn bộ dự án. Cả hai thao tác phải giữ nguyên thư mục mặc định và dữ liệu đã lưu.
- Gắn video, âm thanh và phụ đề từ các thư mục khác nhau. Kiểm tra đuôi `.SRT` viết hoa và tệp sai định dạng. Đổi thư mục mặc định rồi kiểm tra các đường dẫn đã gắn.
- Lưu dự án với tệp đầu tiên, khởi động lại và kiểm tra trạng thái, caption và các liên kết. Thử xóa một tệp và di chuyển một tệp khác, rồi bấm tên từng tệp để kiểm tra thông báo gắn lại. Các mục còn lại của dự án vẫn phải chỉnh sửa được.
- Khi kiểm tra lỗi ghi dữ liệu, giữ một bản sao `projects.json`. Lỗi lưu phải hiện trong biểu mẫu và giữ dữ liệu đã nhập để người dùng có thể thử lại.
