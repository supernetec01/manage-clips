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

1. **Chọn thư mục chung.** Chọn một thư mục đã có sẵn trên máy. Có thể để các tệp trong thư mục con theo từng dự án.
2. **Thêm dự án.** Bấm **Dự án mới**, nhập tên và gắn video gốc, âm thanh gốc, phụ đề tiếng Việt `.srt` và video hoàn thiện. Các tệp và caption có thể bổ sung dần. Trạng thái mặc định là **Chưa xong**.
3. **Cập nhật tiến độ.** Bấm vào tên dự án hoặc biểu tượng bút để sửa, sau đó chọn **Chờ đăng tải** hoặc **Đã đăng tải** khi phù hợp. Bấm ô thống kê để lọc, hoặc dùng ô tìm kiếm theo tên, caption hay tên tệp.
4. **Tìm tệp và sao chép caption.** Bấm tên tệp trong bảng để hiện vị trí lưu trong trình quản lý tệp của hệ điều hành. Bấm caption để sao chép nguyên văn.
5. **Di chuyển thư mục khi cần.** Nếu chuyển cả thư mục chung sang nơi khác, giữ nguyên cấu trúc thư mục con rồi dùng **Đổi thư mục**. Nếu từng tệp bị đổi tên hoặc chuyển riêng, mở dự án và gắn lại tệp.

Ứng dụng chỉ lưu thông tin dự án và liên kết tương đối, nên thao tác đổi hoặc bỏ liên kết không di chuyển hay xóa tệp gốc. Dữ liệu dự án nằm trong `projects.json` trong thư mục dữ liệu `Clipdesk` để bản đổi tên tiếp tục đọc được các dự án đã lưu. Khi sao lưu, giữ cả tệp này và thư mục chung chứa các tệp video, âm thanh và phụ đề.
