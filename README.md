# CineBook – Ứng dụng đặt vé xem phim

Đồ án Aptech eProject: web app đặt vé xem phim với đầy đủ luồng khách hàng (xem phim → chọn suất → giữ ghế → thanh toán → e-ticket → đánh giá) và khu quản trị (phim, rạp/phòng chiếu, suất chiếu, bảng giá, kiểm duyệt đánh giá, báo cáo doanh thu).

## Kiến trúc

| Thành phần | Công nghệ | Thư mục |
| --- | --- | --- |
| API | PHP 8.5, PDO `mysql`, session + CSRF | `backend/` |
| Giao diện | React 19 + Vite (proxy `/api` → PHP) | `frontend/` |
| Cơ sở dữ liệu | MySQL 8 (cloud Railway), charset `utf8mb4` | `backend/database/` |

## Chạy dự án

```bash
# 1. Cập nhật CSDL (chạy migration, chỉ cần một lần)
cd CineBookProject/backend
php bin/migrate.php

# 2. Nạp dữ liệu mẫu: phim, rạp, suất chiếu 7 ngày, bảng giá, khuyến mãi, vé mẫu
php bin/seed_catalog.php          # thêm --force để nạp lại từ đầu

# 3. API (cửa sổ terminal 1)
php -S 127.0.0.1:8000 -t public public/index.php

# 4. Giao diện (cửa sổ terminal 2)
cd CineBookProject/frontend
npm install
npm run dev        # http://127.0.0.1:5173
```

Thông tin kết nối nằm trong `backend/.env` (`DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `DB_CHARSET`).

Script SQL Server cũ được lưu tại `backend/database/sqlserver/` (không còn dùng); migration đang chạy là `backend/database/001_schema.sql` (MySQL).

## Tài khoản demo

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Quản trị viên | admin@cinebook.vn | admin2026 |
| Khách hàng | minhanh@example.com | cinebook2026 |
| Khách hàng (đang bị khoá) | hung.do@example.com | cinebook2026 |

Mã khuyến mãi mẫu: `TUE30` (giảm 30% suất trước 18:00), `CINE50` (giảm 50.000 ₫ cho đơn từ 200.000 ₫).

## Chức năng khách hàng

- Trang chủ: phim đang chiếu / sắp chiếu, rạp gần bạn, khuyến mãi.
- Danh sách phim: tìm kiếm, lọc thể loại / ngôn ngữ, sắp xếp, trạng thái chiếu.
- Chi tiết phim: thông tin, trailer, lịch chiếu theo ngày và thành phố, đánh giá + phân bố số sao.
- Đặt vé: sơ đồ ghế Standard / Gold / Platinum, tối đa 8 ghế, giữ ghế 10 phút, giá theo hạng ghế + cuối tuần + giờ cao điểm + định dạng 2D/3D/IMAX.
- Thanh toán mô phỏng: thẻ / ví điện tử / trả tại quầy, áp mã khuyến mãi, đếm ngược thời gian giữ ghế.
- E-ticket có mã QR mô phỏng, in vé, xem trong “Vé của tôi”; huỷ vé trước giờ chiếu.
- Đánh giá phim: khách đã có vé `paid` được đăng ngay; quản trị viên có thể ẩn, xoá hoặc cấm khách bình luận.
- Thông báo trong ứng dụng: đặt vé, huỷ vé, khuyến mãi, đánh giá; đánh dấu đã đọc.
- Tài khoản: cập nhật hồ sơ, đổi mật khẩu, quên mật khẩu bằng OTP.

## Chức năng quản trị (`/admin`)

- Dashboard: doanh thu hôm nay, vé bán, suất chiếu, tỷ lệ lấp ghế, biểu đồ 7 ngày, giao dịch gần nhất.
- Phim: danh sách + lọc, thêm/sửa/xoá, thể loại, độ tuổi, trạng thái, poster/trailer.
- Rạp & phòng chiếu: quản lý rạp, thêm phòng (tự sinh sơ đồ ghế), sửa/xoá phòng.
- Suất chiếu: lịch theo ngày, thêm/sửa, huỷ/khôi phục, xoá; tự kiểm tra trùng khung giờ.
- Bảng giá: giá cơ bản theo hạng ghế, phụ thu cuối tuần / giờ cao điểm / định dạng, mã khuyến mãi.
- Đánh giá: ẩn, xoá, cấm/bỏ cấm khách bình luận, thống kê điểm trung bình và phân bố số sao.
- Báo cáo: doanh thu 7/14/30 ngày, theo phim, theo rạp, theo phương thức thanh toán.
- Người dùng: tìm kiếm/lọc, đổi vai trò, khoá/mở khoá, tạo tài khoản.

## Bảo mật

- Mật khẩu băm bằng `password_hash` (bcrypt).
- Session cookie `HttpOnly`, `SameSite=Lax`; lưu trong `backend/storage/sessions`.
- CSRF token bắt buộc cho mọi request thay đổi dữ liệu (`X-CSRF-Token`).
- Chống brute force đăng nhập, giới hạn số lần gửi OTP.
- Mọi API `/api/admin/*` kiểm tra quyền `ADMIN`; API đặt vé kiểm tra chủ sở hữu đơn.

## Kiểm thử API

```bash
cd CineBookProject/backend
bash bin/smoke-test.sh   # cần API đang chạy ở cổng 8000
```

## Ghi chú demo

- Chưa cấu hình SMTP nên mã OTP hiển thị trực tiếp trên màn hình quên mật khẩu. Đặt `APP_DEMO_RESET=false` trong `.env` để tắt.
- Thanh toán là mô phỏng, không kết nối cổng thanh toán thật và không lưu thông tin thẻ.
- Ảnh poster dùng nền CSS khi phim chưa có `poster` URL.
