# Ảnh xem trước theo tên người nhận (local, không serverless)

1. Dừng server cũ, chạy `npm run start`, mở `/tao-link.html` trên localhost.
2. Nhập đầy đủ cách xưng hô và tên, ví dụ `Anh Minh và Chị Hà`.
3. Bấm **Xem ảnh phong thư** để xem ảnh 1200×630 có tên. Xem thử chưa ghi file.
4. Bấm **Xuất link kèm ảnh có tên**. Hệ thống tạo `moi/<mã ngẫu nhiên>/index.html` và `preview.jpg`.
5. Dùng **Mở thiệp local** để xem tên bên trong thiệp; dùng **Sao chép link** để lấy URL trên tên miền thật.
6. Commit/push thư mục `moi` và đợi GitHub Pages triển khai. Chỉ gửi khách sau bước này.

Mục tạo nhiều khách nhận mỗi dòng một tên (tối đa 200 dòng mỗi lượt, tối đa 80 ký tự mỗi tên). Tên trùng trong một lượt được gộp lại. Xuất xong tải CSV để giữ bảng tên–link; danh sách trong trình duyệt không được lưu sau khi đóng trang.

## Cách hoạt động

- HTML riêng chứa sẵn `og:title`, `og:url`, `og:image`; không chờ JavaScript để đổi metadata.
- Người mở link được chuyển vào thiệp chính với tham số `guest` tương ứng. Không sao chép toàn bộ website.
- Link và ảnh có mã mới mỗi lần xuất, không ghi đè file/link đã gửi trước đó.
- Không tự push GitHub, không lưu token GitHub trong trình duyệt, không cần backend online.
- Mã ngẫu nhiên không phải mật khẩu. Sau khi push, tên trên ảnh/HTML là công khai với người có link; dữ liệu cũng xuất hiện trong repository nếu repo công khai. Không nhập địa chỉ, số điện thoại hay thông tin riêng tư.
- Messenger có cache riêng. Đổi tên nên xuất link mới; không đảm bảo ảnh của tin nhắn đã gửi sẽ cập nhật.
- Dùng font Respondent bản cá nhân hiện có, không thay đổi điều kiện bản quyền. Cần bản quyền phù hợp trước khi dùng thương mại.
- Trang tạo link trên web công khai vẫn có chế độ cũ `?guest=...`; xuất ảnh và file cá nhân chỉ hoạt động với server local.
