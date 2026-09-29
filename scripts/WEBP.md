# Ảnh WebP cho website

Chạy `npm run images:webp` từ thư mục dự án sau khi thay ảnh nguồn.

- `assets/webp/`: ảnh nền, poster video, phong bì và trang trí đang được tham chiếu trong website.
- `album/webp/`: mỗi ảnh album có bản 640 px, 1024 px và 1920 px (cạnh dài tối đa, không phóng to ảnh nhỏ).
- `album/manifest.json`: đường dẫn ảnh tối ưu dùng cho GitHub Pages, không cần server xử lý ảnh.

Script giữ nguyên ảnh gốc, cập nhật cơ học đường dẫn trong HTML/CSS và tạo lại manifest từ ảnh nằm trực tiếp trong `album/`. Không thay đổi bố cục hoặc giới hạn số ảnh của trình xem. PNG trong suốt được xuất WebP có alpha.

Khi triển khai, cần đưa cả hai thư mục WebP, manifest, HTML và CSS lên GitHub. Chạy lại script sẽ ghi đè các bản WebP được tạo trước đó; không xóa ảnh gốc. Muốn đổi ảnh nền nguồn, sửa danh sách `assets` trong `export-webp.mjs`.
