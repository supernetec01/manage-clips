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

1. **Chọn thư mục chung nếu cần.** Nếu dùng nhiều thư mục con, chọn thư mục cha ở màn hình chính. Nếu bỏ qua bước này, ứng dụng sẽ dùng thư mục chứa tệp đầu tiên khi bạn lưu dự án.
2. **Thêm dự án.** Bấm **Dự án mới**, nhập tên và gắn video gốc, âm thanh gốc, phụ đề tiếng Việt `.srt` và video hoàn thiện. Các tệp và caption có thể bổ sung dần. Trạng thái mặc định là **Chưa xong**.
3. **Cập nhật tiến độ.** Bấm vào tên dự án hoặc biểu tượng bút để sửa, sau đó chọn **Chờ đăng tải** hoặc **Đã đăng tải** khi phù hợp. Bấm ô thống kê để lọc, hoặc dùng ô tìm kiếm theo tên, caption hay tên tệp.
4. **Tìm tệp và sao chép caption.** Bấm tên tệp trong bảng để hiện vị trí lưu trong trình quản lý tệp của hệ điều hành. Bấm caption để sao chép nguyên văn.
5. **Di chuyển thư mục khi cần.** Nếu chuyển cả thư mục chung sang nơi khác, giữ nguyên cấu trúc thư mục con rồi dùng **Đổi thư mục**. Nếu từng tệp bị đổi tên hoặc chuyển riêng, mở dự án và gắn lại tệp.

Ứng dụng chỉ lưu thông tin dự án và liên kết tương đối, nên thao tác đổi hoặc bỏ liên kết không di chuyển hay xóa tệp gốc. Dữ liệu dự án nằm trong `projects.json` trong thư mục dữ liệu `Clipdesk` để bản đổi tên tiếp tục đọc được các dự án đã lưu. Khi sao lưu, giữ cả tệp này và thư mục chung chứa các tệp video, âm thanh và phụ đề.

## Lỗi chọn tệp và cách xử lý

Trong biểu mẫu dự án, bấm **Chọn tệp** ở đúng dòng, rồi chọn trực tiếp tệp trong hộp thoại. Ví dụ, chọn `video.mp4` ở dòng **Video gốc**, `am-thanh.mp3` ở dòng **Âm thanh gốc** và `phu-de.srt` ở dòng **Bản dịch tiếng Việt**. Trên Windows, bạn cũng có thể dán đường dẫn đầy đủ vào ô **File name** và bấm **Gắn tệp**.

| Hiện tượng | Cách xử lý |
| --- | --- |
| Hộp thoại Windows hiện **Select Folder**, ô **Folder** và danh sách trống | Hộp thoại đang lọc theo thư mục, nên tệp bên trong có thể bị ẩn. Trong bản cập nhật, **Chọn tệp** mở hộp chọn tệp ngay cả khi chưa có thư mục chung. **Chọn thư mục** trên màn hình chính vẫn mở hộp chọn thư mục. |
| Thiếu một tệp trong danh sách chọn | Kiểm tra bộ lọc định dạng. Có thể chuyển sang **Tất cả tệp** để nhìn thấy tệp. Nếu chọn sai định dạng, ứng dụng sẽ báo danh sách đuôi được hỗ trợ. Phụ đề phải có đuôi `.srt`, kể cả khi Windows đang ẩn phần mở rộng. |
| Ứng dụng báo tệp nằm ngoài thư mục chung | Chọn tệp trong thư mục chung hoặc thư mục con. Nếu các tệp nằm ở nhiều thư mục con và chưa có dự án gắn tệp, hãy chọn thư mục cha ở màn hình chính trước. |
| Bấm tên tệp nhưng vị trí lưu không mở | Kiểm tra xem tệp đã bị đổi tên, di chuyển, ổ đĩa đã ngắt kết nối hay thư mục đồng bộ chưa sẵn sàng. Sau khi kiểm tra, mở dự án và dùng **Đổi tệp** nếu đường dẫn đã đổi. |
| Sau khi đổi thư mục chung, một số liên kết hỏng | Khi chuyển cả kho tệp, hãy giữ cấu trúc thư mục con và đặt đúng thư mục cha mới. Mở thử một vài liên kết sau khi đổi. |

## Các tình huống cần kiểm tra trước khi phát hành

- Trên Windows, dùng thư mục như `Downloads\TẾT 2027` và tệp có tên tiếng Việt hoặc khoảng trắng. Từ màn hình chưa chọn thư mục chung, bấm **Chọn tệp** và xác nhận hộp thoại cho phép chọn tệp. Kiểm tra riêng **Chọn thư mục** trên màn hình chính.
- Hủy hộp chọn tệp rồi mở lại. Gắn một tệp và hủy toàn bộ dự án. Cả hai thao tác phải giữ nguyên thư mục chung và dữ liệu đã lưu.
- Thử `.SRT` viết hoa, sai định dạng, tệp trong thư mục con, tệp ở ngoài thư mục chung và lối tắt trỏ ra ngoài. Chỉ các tệp hợp lệ trong cây thư mục được gắn.
- Lưu dự án với tệp đầu tiên, khởi động lại và kiểm tra thư mục chung, trạng thái, caption và các liên kết. Thử đổi tên một tệp và xác nhận có hướng dẫn gắn lại. Các mục còn lại của dự án vẫn phải chỉnh sửa được.
- Khi kiểm tra lỗi ghi dữ liệu, giữ một bản sao `projects.json`. Lỗi lưu phải hiện trong biểu mẫu và giữ dữ liệu đã nhập để người dùng có thể thử lại.
