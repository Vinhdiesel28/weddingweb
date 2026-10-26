# Trang xuất bản thiệp online

Phần mã đã sẵn sàng; cần tạo project Vercel và cấu hình secrets trước khi hoạt động. GitHub Pages vẫn phục vụ thiệp chính, Vercel chỉ phục vụ trang quản trị và API tạo ảnh. Không đổi DNS thuongiu.com.

## Thiết lập một lần

1. Push các file mã mới lên GitHub.
2. Vào Vercel → Add New Project → import repository `Vinhdiesel28/weddingweb`. Framework: Other, root là thư mục gốc. `vercel.json` đã đặt build command và output; không dùng `npm run start`.
3. Tạo GitHub fine-grained personal access token, chỉ chọn repository weddingweb, quyền Repository permissions → Contents: Read and write. Đặt hạn dùng phù hợp và thay khi hết hạn. Nếu nhánh được bảo vệ, cần cấu hình quyền xuất bản phù hợp; API không vượt bảo vệ nhánh và không force push.
4. Trong Vercel → Project Settings → Environment Variables, đặt cho Production:
   - Không cần `INVITATION_ADMIN_PASSWORD` nữa; có thể xóa biến cũ.
   - `INVITATION_GITHUB_TOKEN`: token vừa tạo.
   - `INVITATION_GITHUB_REPO`: `Vinhdiesel28/weddingweb`.
   - `INVITATION_GITHUB_BRANCH`: `main`.
5. Trong project Vercel → Security / Deployment Protection → bật **Vercel Authentication**, chọn **All Deployments**, Save. Bảo vệ cả Production, không chỉ Preview. Không đặt exception hay chia sẻ link bypass cho trang quản trị. Sau khi đã bật, thêm biến `INVITATION_PROTECTED_DEPLOYMENT=true`, rồi redeploy. Biến này chỉ là xác nhận cấu hình của quản trị viên, không tự kiểm tra hay thay thế bảo vệ Vercel. Khi tắt bảo vệ phải xóa biến này để khóa API. Mở domain `.vercel.app` bằng tài khoản Vercel có quyền; không còn ô nhập mật khẩu riêng. Không đưa token vào chat/repository.
6. Có thể tắt auto-deployment của project Vercel cho các commit chỉ thay `moi/` để tránh dựng lại trang quản trị mỗi lần xuất thiệp. GitHub Pages vẫn phải tự triển khai main.

## Dùng

- Nhập 1–25 tên (mỗi tên một dòng, tối đa 80 ký tự), xem trước rồi bấm Xuất bản lên GitHub.
- Một lượt là một commit chứa ảnh JPEG 1200×630 và HTML riêng cho mỗi khách. Chỉ thêm `moi/<id>/`; giữ nguyên file web, album, các thiệp đã gửi.
- Tải CSV sau mỗi lượt. Link được trả về ngay khi commit thành công, **chưa có nghĩa Pages đã triển khai xong**. Theo dõi link Actions, chờ xanh rồi mở link trước khi gửi.
- Vercel Authentication kiểm soát truy cập trước khi API chạy. API không tự xác thực người dùng; bắt buộc giữ All Deployments được bảo vệ. Không có CORS cho website khác. Có thể bật thêm rate limit trên Vercel.
- Nếu request mất kết nối, kiểm tra commit trên GitHub trước khi xuất lại: yêu cầu trước có thể đã hoàn tất. Xuất lại sẽ tạo link mới.
- **Trước khi sửa và push bằng máy local, chạy `git pull --rebase`** vì trang online đã ghi commit trực tiếp vào main. Xử lý thay đổi local trước khi pull, không force push.
- Các ảnh và tên trong thiệp là tài nguyên công khai. Không dùng cho thông tin bí mật.

## Giới hạn

GitHub Pages: website xuất bản tối đa 1 GB, băng thông mềm 100 GB/tháng, giới hạn mềm 10 lần build/giờ với build nhánh thông thường. Workflow Actions tùy chỉnh có quy tắc khác cho giới hạn build. Không có giới hạn riêng về số ảnh; cả album lẫn preview đều chiếm dung lượng. Xem https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits .

25 người/lượt là giới hạn ứng dụng online hiện tại, không phải tổng số khách. Tạo nhiều đợt được nhưng nên gộp danh sách thay vì xuất mỗi người thành một lần. Màn hình trả số KB thực tế của lượt; ví dụ 1.000 ảnh × 200 KB ≈ 200 MB (ước tính, không phải dung lượng đã đo). Vercel và GitHub API có hạn mức riêng theo tài khoản/gói; lỗi quota sẽ hiện thông báo, không tự mua thêm.

Chưa chạy thử render, triển khai hay push thật trong lần sửa này. Cần xác nhận ảnh/font trên Linux Vercel sau deploy. Font Respondent đang dùng là bản personal-use hiện có; không mặc định có quyền dùng thương mại.
