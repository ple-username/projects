# Trang Web Cập Nhật Tiến Độ Project (Chế độ công khai + Bình luận)

## Quyền hạn
- **Người ngoài:** Xem tiến độ, xem các bản cập nhật được đánh dấu **Công khai**, tải file đính kèm của bài công khai, và **gửi bình luận**.
- **Admin (chủ project):** Đăng nhập bằng mật khẩu để sửa thông tin project, đăng/xóa devlog, chọn bài công khai/riêng tư, xóa bình luận và tải bản xuất JSON/Markdown.

## Cách chạy
1. Cài thư viện:
   ```bash
   npm install
   ```
2. Khởi động server (nên đặt mật khẩu riêng qua biến môi trường):
   - Windows (PowerShell): `$env:ADMIN_PASSWORD="mat-khau-cua-ban"; node server.js`
   - macOS/Linux: `ADMIN_PASSWORD="mat-khau-cua-ban" node server.js`
   - Hoặc chạy mặc định `node server.js` (mật khẩu mặc định là `admin123`).
3. Mở trình duyệt tại: `http://localhost:3000`
