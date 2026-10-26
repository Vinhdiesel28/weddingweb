# Quản trị album local

1. Dừng server cũ bằng Ctrl+C và chạy `npm run start`.
2. Mở `http://127.0.0.1:4173/quan-ly-album.html`.
3. Chọn 8–60 ảnh JPG/PNG/WebP/AVIF, tối đa 16 MB mỗi ảnh.
4. Kéo thả để đổi thứ tự; trên điện thoại có nút ↑ ↓ và ×.
5. Bấm **Xử lý ảnh thành WebP**. Ảnh được xoay theo EXIF và xuất ba bản 640/1024/1920px, không phóng lớn ảnh nhỏ, không giữ EXIF/GPS trong WebP.
6. Bấm **Xem thử thiệp**. Bản nháp chỉ dùng trên local, chưa đổi album chính.
7. Khi đã kiểm tra, bấm **Áp dụng vào web local** và xác nhận.

Tám ảnh đầu nằm ngoài mosaic; trình xem mới dùng toàn bộ danh sách. Hai phần dùng chung file WebP, không cần chép ảnh vào `New folder/ảnh`.

## Thay thế trực tiếp và đưa lên web thật

- Không tạo bản sao lưu và không có mục khôi phục. Sau khi áp dụng thành công, các WebP cũ không còn dùng trong `album/webp` và ảnh gốc cũ nằm trực tiếp trong `album/` bị xóa. Không đụng ảnh ở `assets` hoặc `ảnh`.
- Danh sách và đường dẫn được cập nhật trước khi dọn ảnh cũ. Nếu xử lý/áp dụng thất bại thì chưa dọn album hiện tại. Không xóa ảnh trong lúc chỉ chọn ảnh hoặc xem thử.
- Bản staging vừa áp dụng và thư mục backup của cơ chế cũ được dọn sau khi áp dụng. Nếu file đang bị khóa, trang quản trị thông báo tên file chưa dọn được.
- Để lên web thật, kiểm tra rồi commit/push `index.html`, `album/manifest.json` và các WebP mới trong `album/webp`. Trang quản trị không tự chạy Git.
- Bản nháp nằm trong `.album-admin/drafts`, không public qua đường dẫn tĩnh và không đưa lên GitHub. Bản nháp mất hiệu lực sau khi khởi động lại server; chọn và xử lý lại ảnh khi cần. Không cần upload ảnh gốc lên GitHub.
- Lệnh cũ `npm run images:webp` tạo lại album từ ảnh gốc trong `album/`; không chạy lệnh này để xuất bản album đã tạo qua trang quản trị.

## Giới hạn

Chỉ phục vụ tại `127.0.0.1`/`localhost`. API ghi dữ liệu kiểm tra Host, Origin và token ngẫu nhiên của phiên server; không mở cổng này ra Internet. GitHub Pages không chạy API upload. Trình duyệt không được giữ token GitHub hay có chức năng push tự động.
