# QA Regression & Clean Docker Verification Checklist (N10)

## 1. Clean Docker Verification Commands
```bash
# Dựng sạch API + MySQL 8 + Redis 7 (auto-migration khi container api start)
docker compose down -v
docker compose up --build -d

# Kiểm tra Health Check (MySQL + Redis UP)
curl http://localhost:3000/api/v1/health

# Chạy Unit Test + Coverage (>= 80%)
npm run test:cov

# Chạy toàn bộ E2E Test trên DB test riêng (tour_booking_test + REDIS_DB=1)
npm run test:e2e
```

## 2. Regression Checklist (Core Flows & QT1–QT8)
- **Auth & Users (`G01–G02`, `U01–U04`, `U13`, `A01–A02`, `QT8`):**
  - [x] Đăng ký (`INACTIVE`), kích hoạt token 24h (`ACTIVE`), từ chối login khi chưa kích hoạt (`403`).
  - [x] Đăng nhập JWT, Refresh Token rotation, Logout đưa `jti` vào Redis Blacklist (`401`).
  - [x] Admin khóa user (`LOCKED`) thu hồi toàn bộ Refresh Token ngay lập tức.
  - [x] Cập nhật hồ sơ, đổi mật khẩu, upload avatar (Multer).
- **Catalog & Cache (`G03–G05`, `A03–A05`, `N01`, `N05`, `QT7`):**
  - [x] CRUD Category / Tour / TourSchedule, chặn xóa khi đang có tour hoặc booking hoạt động (`409`).
  - [x] Tìm kiếm & lọc Tour đa tiêu chí, Redis Cache-Aside + tự động xóa cache khi sửa/xóa.
  - [x] Upload / xóa album nhiều ảnh Tour đồng bộ file đĩa.
- **Bookings, Payments & Refund (`U06–U11`, `A06–A10`, `N02–N04`, `QT1–QT5`):**
  - [x] Voucher validate (`ACTIVE`, thời hạn, `usageLimit`, `minOrderAmount`, trần `maxDiscountAmount`).
  - [x] Tạo Booking khóa dòng `FOR UPDATE` chống overbooking (`QT1`), `numPeople <= 10`, đặt trước `>= 24h` (`QT2`).
  - [x] Đặt cọc 30% / thanh toán 70% / 100% (`QT3`), Admin duyệt `PENDING_PAYMENT -> DEPOSITED -> PAID`.
  - [x] Hủy đơn nhả chỗ + tính hoàn tiền 80% / 50% / 0% (`QT4`), Admin xác nhận `REFUNDED`.
  - [x] Bull Queue gửi email nền (`N02`) & tự động hết hạn đơn quá 24h (`EXPIRED`, `N03`), Webhook HMAC + Idempotency (`N04`).
- **Favorites, Completion, Reviews & Analytics (`U05`, `U12`, `A11–A12`, `N06`, `QT6`):**
  - [x] Toggle Tour yêu thích (`INSERT IGNORE` chống double-click, chặn tour `DRAFT`), danh sách phân trang `GET /users/me/favorites`.
  - [x] Admin hoàn thành đợt khởi hành (`A11`, `pessimistic_write`, `PAID -> COMPLETED`).
  - [x] Khách viết Review chỉ khi có đơn `COMPLETED` (`QT6`, 1 lần/tour, mặc định `PENDING`), Admin kiểm duyệt `APPROVED / HIDDEN` (`A12`), điểm trung bình chỉ tính từ `APPROVED`.
  - [x] Thống kê doanh thu thực thu (`PAID - REFUNDED`), công nợ cọc 70%, tỷ lệ lấp đầy (`N06`, SQL Aggregation).
