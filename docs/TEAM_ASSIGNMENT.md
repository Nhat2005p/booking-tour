# PHÂN CÔNG CÔNG VIỆC CHI TIẾT — NHÓM 2 (4 THÀNH VIÊN)
**Dự án:** Hệ thống Đặt Tour Du Lịch, Đặt Cọc & Thanh Toán (`Tour Booking System`)  
**Tổng ngân sách:** 168 giờ dev (**Milestone 2 (MVP):** 90h | **Milestone 3 (Nâng cao & QA):** 78h)  
**GitHub Project:** [Project #100](https://github.com/orgs/awesome-academy/projects/100)

---

## NGUYÊN TẮC PHÂN CHIA (TRÁNH GIT CONFLICT)
- Mỗi thành viên sở hữu **trọn vẹn 1 cụm module độc lập** trong `src/modules/`.
- Các thành viên tạo nhánh riêng từ `master`: `feat/<so-issue>-<ten-ngan>` và mở Pull Request vào `master`.
- **Nhóm trưởng (TV1)** trực tiếp kiểm tra code (review PR), đảm bảo GitHub Actions CI pass xanh rồi duyệt và merge/đẩy code lên nhánh `master`.
- Các Entity dùng chung đã được chốt sẵn tại `src/database/entities/` từ PR #1.

---

## 1. THÀNH VIÊN 1 — LEADER (44 giờ | 13 tasks)
**Phụ trách:** Hạ tầng Base, Xác thực (`Auth`), Tài khoản (`Users`), Bảo mật & Vận hành (`Security & Ops`)  
**Thư mục sở hữu:** `src/common/`, `src/database/entities/`, `src/modules/auth/`, `src/modules/users/`, `src/modules/health/`  
**Mã chức năng phụ trách:** `G01`, `G02`, `U01`, `U02`, `U03`, `U04`, `U13`, `A01`, `A02`, `N07`, `N08`, `N09`  
**API Endpoints phụ trách:** `API-001` → `API-009`, `API-025` → `API-027`, `/api/v1/health`

### Milestone 2 — MVP (26 giờ)
| STT | Task cụ thể | Chức năng | Giờ | Nhánh gợi ý |
| :---: | :--- | :---: | :---: | :--- |
| 1 | Khởi tạo NestJS Base, Prettier, ConfigModule, `.env.example` & khung module *(Đã xong PR #1)* | Hạ tầng | 3h | `chore/01-init-project-base` |
| 2 | Tạo trọn bộ 11 TypeORM Entities & Initial Schema Migration *(Entities đã xong PR #1)* | Hạ tầng | 4h | `chore/01-init-project-base` |
| 3 | Xây dựng `@CurrentUser`, `@Roles`, `@Public`, `JwtAuthGuard` (check Redis Blacklist), `ActiveUserGuard`, `RolesGuard` | `N08` | 3h | `feat/guards-decorators` |
| 4 | Đăng ký tài khoản (bcrypt hash) + Kích hoạt tài khoản bằng token hạn 24h | `G01`, `G02` | 4h | `feat/auth-register-activate` |
| 5 | Đăng nhập JWT (chặn `INACTIVE`/`LOCKED` - QT8), Refresh Token & Logout (Redis Blacklist + revoke DB) | `U01`, `U02` | 4h | `feat/auth-login-logout` |
| 6 | Xem/sửa hồ sơ cá nhân (`/users/me`), Đổi mật khẩu (verify mật khẩu cũ) & Upload Avatar (Multer) | `U03`, `U04`, `U13` | 4h | `feat/user-profile-avatar` |
| 7 | Admin quản lý Users (tìm kiếm, lọc, phân trang) & Khóa/Mở khóa tài khoản (thu hồi Refresh Token) | `A01`, `A02` | 4h | `feat/admin-users` |

### Milestone 3 — Nâng cao & Vận hành (18 giờ)
| STT | Task cụ thể | Chức năng | Giờ |
| :---: | :--- | :---: | :---: |
| 8 | Xây dựng `LoggingInterceptor` ghi thời gian xử lý & `X-Correlation-Id` xuyên suốt request | `N07` | 3h |
| 9 | Cấu hình `@nestjs/throttler` Rate Limiting (10 req/phút Auth, 60 req/phút Public) & Helmet/CORS | `N07` | 3h |
| 10 | Health Check `/api/v1/health` kiểm tra kết nối thật của MySQL & Redis + Graceful Shutdown | `N09` | 3h |
| 11 | Rà soát `ClassSerializerInterceptor` & DTO toàn dự án đảm bảo không lộ `passwordHash`/token | `QT8` | 3h |
| 12 | Unit & E2E Test cho Rate Limit, Correlation ID, Health Check & Admin Users | `N07`, `N09`, `A01–A02` | 3h |
| 13 | Hoàn thiện `README.md`, Postman Collection & hỗ trợ review PR toàn nhóm | Bàn giao | 3h |

---

## 2. THÀNH VIÊN 2 (42 giờ | 12 tasks)
**Phụ trách:** Danh mục (`Categories`), Tour (`Tours`), Lịch khởi hành (`TourSchedules`), Upload Ảnh (`Uploads`) & Caching (`Redis`)  
**Thư mục sở hữu:** `src/modules/categories/`, `src/modules/tours/`, `src/modules/schedules/`, `src/modules/uploads/`, `src/database/seeds/`  
**Mã chức năng phụ trách:** `G03`, `G04`, `G05`, `A03`, `A04`, `A05`, `N01`, `N05`  
**API Endpoints phụ trách:** `API-010` → `API-013`, `API-028` → `API-038`

### Milestone 2 — MVP (24 giờ)
| STT | Task cụ thể | Chức năng | Giờ | Nhánh gợi ý |
| :---: | :--- | :---: | :---: | :--- |
| 1 | Hoàn thiện cấu hình Swagger (`/api/docs`), chuẩn Pagination DTO & Response format | Hạ tầng | 3h | `chore/swagger-pagination` |
| 2 | Viết Script Seeder dữ liệu mẫu (Admin, User, Categories, Tours, Schedules, Vouchers) | Hạ tầng | 3h | `chore/database-seeder` |
| 3 | CRUD Danh mục Tour (Admin) tuân QT7 (chặn xóa khi còn tour) + API công khai `GET /categories` kèm `tourCount` | `G03`, `A03` | 3h | `feat/categories-crud` |
| 4 | CRUD Tour du lịch (Admin) tự sinh slug duy nhất + chặn xóa khi còn đơn hiệu lực (QT7) | `A04` | 4h | `feat/admin-tours-crud` |
| 5 | CRUD Đợt khởi hành (`TourSchedule`) cho từng Tour (ngày đi/về, giá đợt, `maxParticipants`, trạng thái) | `A05` | 4h | `feat/tour-schedules-crud` |
| 6 | API tìm kiếm & lọc Tour đa tiêu chí (danh mục, địa điểm, khoảng giá, ngày khởi hành, phân trang, sắp xếp) | `G04` | 4h | `feat/tours-search-filter` |
| 7 | API chi tiết Tour (`GET /tours/:slug`) kèm lịch trình, album ảnh, lịch khởi hành còn chỗ (`max - booked`) & review | `G05` | 3h | `feat/tour-detail` |

### Milestone 3 — Nâng cao & Tối ưu (18 giờ)
| STT | Task cụ thể | Chức năng | Giờ |
| :---: | :--- | :---: | :---: |
| 8 | Upload album nhiều ảnh Tour (Multer, `jpg/png/webp <= 5MB`, bảng đa hình `attachments`) & Xóa ảnh đồng bộ file đĩa | `N01` | 4h |
| 9 | Tích hợp Redis Cache-Aside (TTL 10 phút) cho `GET /tours` + tự động xóa cache (Invalidation) khi Admin sửa Tour/Schedule | `N05` | 4h |
| 10 | Tối ưu truy vấn chống N+1 Query (batch query `In(...)` + `Map O(1)` cho ảnh/avatar) & kiểm tra `EXPLAIN` index | `G04`, `G05` | 3h |
| 11 | Chuẩn hóa 100% Swagger annotations (`@ApiTags`, `@ApiResponse`, ví dụ request/response) cho toàn bộ 44 API | Tài liệu | 4h |
| 12 | Viết E2E Test cho Upload album ảnh Tour, Redis Cache hit/invalidate & ràng buộc xóa QT7 | `N01`, `N05` | 3h |

---

## 3. THÀNH VIÊN 3 (44 giờ | 12 tasks)
**Phụ trách:** Nghiệp vụ lõi — Mã giảm giá (`Vouchers`), Đặt tour (`Bookings`), Đặt cọc 30% & Thanh toán (`Payments`), Hoàn tiền (`Refund`) & Mail Queue (`Bull`)  
**Thư mục sở hữu:** `src/modules/vouchers/`, `src/modules/bookings/`, `src/modules/payments/`, `src/modules/mail/`  
**Mã chức năng phụ trách:** `U06`, `U07`, `U08`, `U09`, `U10`, `U11`, `A06`, `A07`, `A08`, `A09`, `A10`, `N02`, `N03`, `N04`, `N10`  
**API Endpoints phụ trách:** `API-016` → `API-022`, `API-024`, `API-039` → `API-041`

### Milestone 2 — MVP (22 giờ)
| STT | Task cụ thể | Chức năng | Giờ | Nhánh gợi ý |
| :---: | :--- | :---: | :---: | :--- |
| 1 | CRUD Mã giảm giá (Admin) & API kiểm tra hợp lệ Voucher (User) tuân QT5 | `A06`, `U06` | 4h | `feat/vouchers-module` |
| 2 | Tạo đơn đặt Tour (`POST /bookings`) kèm Voucher, khóa dòng `FOR UPDATE` trên `tour_schedules` & `vouchers`, tính cọc 30% & giữ chỗ 24h | `U07` | 4h | `feat/booking-create-lock` |
| 3 | Xem danh sách/chi tiết đơn đặt Tour của cá nhân (`User`, chặn xem đơn người khác 403) & quản lý đơn (`Admin`) | `U08`, `A07` | 3h | `feat/booking-list-detail` |
| 4 | Tạo yêu cầu Đặt cọc 30%, Thanh toán 100% hoặc Thanh toán 70% còn lại (QT3) & Xem lịch sử giao dịch | `U09`, `U10` | 4h | `feat/payment-request` |
| 5 | Admin xác nhận giao dịch (`APPROVE`/`REJECT`) trong Transaction: cộng `paidAmount`, chuyển `PENDING_PAYMENT → DEPOSITED → PAID` | `A08`, `A09` | 4h | `feat/admin-payment-verify` |
| 6 | Hủy đơn đặt Tour (`PATCH /bookings/:id/cancel`), nhả chỗ về `TourSchedule`, tự động tính hoàn tiền 80%/50%/0% (QT4) & sinh `Payment(REFUND)` | `U11` | 3h | `feat/booking-cancel-refund` |

### Milestone 3 — Nâng cao & Kiểm thử lõi (22 giờ)
| STT | Task cụ thể | Chức năng | Giờ |
| :---: | :--- | :---: | :---: |
| 7 | Admin xác nhận đã hoàn tiền (`REFUND → REFUNDED`) kèm `transactionRef` | `A10` | 3h |
| 8 | Mock Payment Webhook (`POST /payments/webhook/mock`) xác thực chữ ký HMAC & Idempotency Key chống cộng tiền lặp | `N04` | 4h |
| 9 | Tích hợp `@nestjs/bull` + Redis gửi Email HTML nền (Kích hoạt, Xác nhận cọc, Thanh toán đủ, Hoàn tiền) có retry 3 lần | `N02` | 4h |
| 10 | Tác vụ nền (Bull Delayed Job / Cron) tự động hủy đơn quá hạn giữ chỗ 24h (`EXPIRED`) & hoàn chỗ trong Transaction | `N03` | 4h |
| 11 | Unit Test (mock repository) cho `BookingService` & `PaymentService` phủ đủ nhánh vi phạm `QT1–QT5` | `N10` | 4h |
| 12 | E2E Test kiểm chứng Concurrency Anti-Overbooking (2 request đặt cùng lúc) & luồng trọn vẹn Đặt → Cọc → Thanh toán → Hoàn tiền | `N10` | 3h |

---

## 4. THÀNH VIÊN 4 (38 giờ | 11 tasks)
**Phụ trách:** Docker/CI, Tour yêu thích (`Favorites`), Đánh giá & Kiểm duyệt (`Reviews`), Thống kê doanh thu/công nợ (`Analytics`) & QA Coverage  
**Thư mục sở hữu:** `src/modules/favorites/`, `src/modules/reviews/`, `src/modules/analytics/`, `test/`  
**Mã chức năng phụ trách:** `U05`, `U12`, `A11`, `A12`, `N06`, `N10`  
**API Endpoints phụ trách:** `API-014`, `API-015`, `API-023`, `API-042`, `API-043`, `API-044`

### Milestone 2 — MVP (18 giờ)
| STT | Task cụ thể | Chức năng | Giờ | Nhánh gợi ý |
| :---: | :--- | :---: | :---: | :--- |
| 1 | Hoàn thiện Docker Compose (API + MySQL + Redis) & kiểm chứng chạy sạch bằng `docker compose up` | Hạ tầng | 3h | `chore/docker-compose-verify` |
| 2 | Nâng cấp GitHub Actions CI chạy kèm MySQL + Redis service để chạy tự động cả E2E Test trên PR | Hạ tầng | 3h | `chore/ci-e2e-services` |
| 3 | Toggle Tour yêu thích (`POST /tours/:id/favorite`) & Xem danh sách yêu thích có phân trang | `U05` | 3h | `feat/user-favorites` |
| 4 | Admin xác nhận hoàn thành chuyến đi (`PATCH /admin/schedules/:id/complete` chuyển đơn `PAID → COMPLETED`) | `A11` | 3h | `feat/schedule-complete` |
| 5 | Khách viết đánh giá Tour đã hoàn thành (QT6) & Admin kiểm duyệt đánh giá (`APPROVED`/`HIDDEN`) | `U12`, `A12` | 3h | `feat/reviews-moderation` |
| 6 | Viết Unit & E2E Test đợt 1 cho `AuthModule` (QT8) & `Catalog` (QT7) | `G01–G05`, `U01–U04` | 3h | `test/auth-catalog-e2e` |

### Milestone 3 — Thống kê & QA Tổng duyệt (20 giờ)
| STT | Task cụ thể | Chức năng | Giờ |
| :---: | :--- | :---: | :---: |
| 7 | API thống kê doanh thu thực thu (`SUM(PAID) - SUM(REFUNDED)`) theo tháng & theo danh mục (SQL Aggregation, không N+1) | `N06` | 4h |
| 8 | API thống kê công nợ đặt cọc đang chờ đóng nốt 70% & tỷ lệ lấp đầy (`bookedCount / maxParticipants`) | `N06` | 4h |
| 9 | Unit & E2E Test cho `Reviews` (QT6), kiểm duyệt `HIDDEN` không tính điểm TB & kiểm chứng số liệu `Analytics` | `U12`, `A11–A12`, `N06` | 4h |
| 10 | Đo & nâng độ phủ kiểm thử (`jest --coverage >= 80%`) cho các Service lõi toàn dự án | `N10` | 4h |
| 11 | Tổng duyệt tích hợp toàn hệ thống (Full Regression Test 40 chức năng trên Docker sạch & Swagger UI) trước buổi Demo | Nghiệm thu | 4h |
