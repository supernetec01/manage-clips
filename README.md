# Cách Vũ Manage

Ứng dụng desktop tiếng Việt để quản lý tệp và trạng thái đăng tải theo từng dự án video. Dữ liệu được lưu trên máy và ứng dụng có thể chạy ngoại tuyến sau khi cài phụ thuộc.

## Chạy trên máy tính

1. Giải nén mã nguồn và mở PowerShell hoặc Terminal trong thư mục chứa `package.json`.
2. Cài [Node.js 24 LTS](https://nodejs.org/) nếu máy chưa có Node.js.
3. Chạy hai lệnh sau. Lần đầu cần Internet để tải Electron.

   ```sh
   npm ci
   npm start
   ```

Bản này chạy từ mã nguồn với Electron. Trên Linux cần có phiên desktop và Chromium sandbox hoạt động. Có thể kiểm tra cú pháp mã nguồn bằng `npm run check`.

## Luồng làm việc

1. **Chọn thư mục mặc định nếu cần.** Thư mục này chỉ là nơi hộp chọn tệp mở đầu tiên. Bạn có thể chọn mỗi tệp từ một thư mục hoặc ổ đĩa khác nhau.
2. **Thêm dự án.** Bấm **Dự án mới**, nhập tên và gắn video gốc, âm thanh gốc, phụ đề tiếng Việt `.srt` và video hoàn thiện. Các tệp và caption có thể bổ sung dần. Trạng thái mặc định là **Chưa xong**.
3. **Cập nhật tiến độ.** Bấm vào tên dự án hoặc biểu tượng bút để sửa, sau đó chọn **Chờ đăng tải** hoặc **Đã đăng tải** khi phù hợp. Bấm ô thống kê để lọc, hoặc dùng ô tìm kiếm theo tên, caption hay tên tệp.
4. **Tìm tệp và sao chép caption.** Bấm tên tệp trong bảng để hiện vị trí lưu trong trình quản lý tệp của hệ điều hành. Bấm caption để sao chép nguyên văn.
5. **Gắn lại tệp sau khi di chuyển.** Nếu đổi tên hoặc di chuyển tệp hay thư mục chứa tệp, mở dự án rồi bấm **Đổi tệp** để cập nhật đường dẫn.

Ứng dụng lưu thông tin dự án và đường dẫn đầy đủ của từng tệp. Tệp gốc vẫn ở vị trí bạn chọn. Dữ liệu dự án nằm trong `projects.json` ở thư mục dữ liệu `Clipdesk`. Bản cập nhật đọc các liên kết tương đối trước đây theo thư mục cũ và lưu chúng thành đường dẫn đầy đủ trong lần ghi tiếp theo. Khi sao lưu, giữ cả `projects.json` và các tệp đã gắn.

## Lỗi chọn tệp và cách xử lý

Trong biểu mẫu dự án, bấm **Chọn tệp** ở đúng dòng, rồi chọn trực tiếp tệp trong hộp thoại. Ví dụ, chọn `video.mp4` ở dòng **Video gốc**, `am-thanh.mp3` ở dòng **Âm thanh gốc** và `phu-de.srt` ở dòng **Bản dịch tiếng Việt**. Trên Windows, bạn cũng có thể dán đường dẫn đầy đủ vào ô **File name** và bấm **Gắn tệp**.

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
