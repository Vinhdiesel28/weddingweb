# Thiệp & Trang — Wedding Website

Thiệp cưới garden-vintage gồm intro phong bì/video và 5 trang toàn màn hình:
1. Ảnh cưới, tên và chào mừng.
2. Lời mời trang trọng, hai gia đình, thời gian và bản đồ.
3. Album ảnh (bấm để mở ảnh lớn).
4. RSVP.
5. Hai ô QR minh họa và cảm ơn.

## Chạy và kiểm tra

### Thay ảnh album

Bỏ ảnh JPG/JPEG/PNG/WEBP/AVIF vào thư mục `album/`, rồi tải lại trang. Đặt tên `01.jpg`, `02.jpg`… để sắp xếp. Có sẵn 5 ảnh mẫu, có thể xóa/thay tùy ý. 5 ảnh đầu làm ảnh trang Album; trình xem mở toàn bộ thư mục. Thư mục trống sẽ hiện thông báo thêm ảnh. Server tự tạo bản WebP 640/1024/1600px trong `.album-cache/`, giữ nguyên file gốc. Chức năng này cần chạy `npm start`, không hoạt động bằng cách mở HTML trực tiếp.

Trình xem lưu tối đa 9 texture và tái sử dụng khi quay lại ảnh, không vẽ lại ảnh lớn qua canvas mỗi lượt vuốt. Pixel ratio giới hạn 1 trên mobile và 1.5 trên desktop. Độ mượt thực tế vẫn cần kiểm tra trên thiết bị người dùng.

Máy mới chạy `npm install`, sau đó `npm start`, mở http://127.0.0.1:4173. Không cần build. Three.js được tải cục bộ từ `node_modules` khi mở trình xem ảnh.
Thêm `?intro=1` để xem lại intro. Chạy `npm test` để kiểm tra logic ngưỡng kéo.

## Điều hướng

Album tem thư mở trình xem chiều sâu toàn màn hình tại đúng ảnh được bấm. Vuốt ngang/dọc, cuộn hoặc dùng mũi tên để chuyển; Esc/nút đóng trở lại album. Bản triển khai riêng lấy cảm hứng từ [Atmospheric Depth Gallery](https://github.com/houmahani/codrops-depth-gallery/), không phải bản sao đầy đủ shader của demo. Chỉ giữ 5 lớp ảnh gần vị trí hiện tại, giới hạn texture và pixel ratio trên mobile; dừng render lúc nghỉ/ẩn tab, hủy tài nguyên khi đóng. Có trình xem HTML dự phòng nếu WebGL không khả dụng. Các bài kiểm tra dùng mô phỏng, chưa thay thế kiểm tra hiệu năng GPU trên điện thoại thật.

Cuộn chuột đủ 360px tích lũy hoặc kéo/vuốt dọc đủ 150–240px (26% chiều cao màn hình, có giới hạn) để chuyển một trang.
Kéo chưa đủ rồi thả sẽ trở về; kéo ngược lại có thể hủy trước khi thả.
Hiệu ứng chuyển lớp dọc lấy cảm hứng từ video Vivid: trang hiện tại trượt ra, trang tiếp theo lộ bằng mép ngang, nội dung hiện lệch nhịp nhẹ. Không co/nén hay bo góc. Chuyển cảnh hoàn tất trong 240–600ms tùy phần đường còn lại; kéo chưa đủ trả về trong 260ms.
Lượt vuốt/cuộn đủ ngưỡng trong lúc chuyển cảnh được nhận liên tục và lưu vào hàng đợi một lượt (ý định mới nhất). Khi có lượt mới, cảnh đang chạy tăng tốc nhẹ để nối sang cảnh tiếp theo, không nhảy/cắt ngang và không cần dừng cuộn để mở khóa.
Cuộn liên tục có thể đi tiếp khi chuyển cảnh hoàn tất, không cần khoảng nghỉ để mở khóa; mỗi trang vẫn cần đủ ngưỡng mới chuyển. Không có header/footer. Có thể dùng phím mũi tên/PageUp/PageDown/Home/End.
Màn hình quá thấp hoặc bàn phím mở cho phép cuộn nội dung bên trong trang. Cảm ứng dùng Pointer Events và touch-action để tránh trình duyệt hủy vuốt; khi chạm mép nội dung, phần vuốt còn lại được chuyển sang điều hướng trang. Pinch zoom vẫn được cho phép ở trình duyệt hỗ trợ.
Form và hộp xem ảnh/bản đồ không kích hoạt chuyển trang ngoài ý muốn.
Tôn trọng reduced-motion; video dừng sau intro hoặc khi tab bị ẩn. Không có vòng lặp animation lúc nghỉ.
Intro: mở bao thư 700ms, thư mờ đi 800ms, video thiên nga hiện riêng 0,3 giây, sau đó cả intro trượt lên trong 900ms để lộ trang chính. Không phóng lớn bao thư.

## Nội dung mẫu cần thay trước khi dùng thật

Nhạc nền nằm tại `assets/wedding-music.mp3`: bắt đầu từ cú bấm mở thư, phát lặp ở gain 25%, không hiện điều khiển. Tải trang không tự phát nhạc; dùng `?intro=1` để mở lại thư và nghe thử. Âm lượng thực tế còn phụ thuộc âm lượng thiết bị.

- Trang Invitation đã dùng thông tin Quốc Anh & Khánh Vân, hai gia đình và ngày 29.11.2025 theo nội dung được cung cấp. Các trang còn lại giữ nguyên nội dung cũ; cần đồng bộ trước khi dùng thật.
- Bản đồ tìm kiếm Royal Lotus, 120A Nguyễn Văn Thoại, Đà Nẵng; cần kiểm tra ghim địa điểm trước khi gửi khách.
- Album dùng ảnh minh họa. QR là ô giữ chỗ không quét/thanh toán được.
- RSVP chỉ lưu trên trình duyệt hiện tại (localStorage), chưa gửi cho cô dâu/chú rể. Cần nối backend để nhận phản hồi online.

Intro dùng giấy, phong bì, hoa/bướm trong `ảnh/`, video ngang và 9:16 trong `video/`.
Ảnh mẫu trong `assets/` được tạo riêng bằng ImageGen; bản JPG dùng trên web, PNG gốc giữ để chỉnh sửa.
