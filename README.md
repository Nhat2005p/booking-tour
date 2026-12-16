# Tour Booking System — Nhóm 2 (NodeJS Naitei 16)

Hệ thống Backend REST API đặt tour du lịch trực tuyến xây dựng bằng **NestJS + TypeORM + MySQL/MariaDB + Redis + Bull Queue**, hỗ trợ đầy đủ **đa lịch khởi hành (`TourSchedule`)**, **giới hạn ngày đặt trước theo từng Tour (`maxAdvanceBookingDays`)**, **đặt cọc 30%**, **thanh toán nhiều đợt**, **Mock Payment Webhook (HMAC-SHA256 + Idempotency Key)**, **chính sách hủy & hoàn tiền (`Refund`)**, **mã giảm giá (`Voucher`)**, **Redis Cache-Aside / JWT Blacklist**, **Bull Queue gửi email nền** và **thống kê doanh thu/công nợ/tỷ lệ lấp đầy (`Analytics`)**.

---

## 1. Thông tin nhóm & Tài liệu dự án

- **GitHub Project Board:** [awesome-academy/projects/100](https://github.com/orgs/awesome-academy/projects/100)
- **Tài liệu thiết kế & phân công:**
  - [docs/REQUIREMENT.md](docs/REQUIREMENT.md) — Phân tích yêu cầu chức năng & quy tắc nghiệp vụ
  - [docs/DESIGN.md](docs/DESIGN.md) — Thiết kế kiến trúc, API & CSDL 11 bảng
  - [docs/TEAM_ASSIGNMENT.md](docs/TEAM_ASSIGNMENT.md) — Phân công chi tiết 4 thành viên
  - [docs/QA_REGRESSION_CHECKLIST.md](docs/QA_REGRESSION_CHECKLIST.md) — Checklist kiểm thử hồi quy trước Demo

| Thành viên | GitHub | Vai trò & Cụm module phụ trách |
| :--- | :--- | :--- |
| **Phạm Văn Minh Nhật** | `@Nhat2005p` | **TV1 (Leader):** Hạ tầng Base, 11 Entities & Migrations, Seeder, `Auth`, `Users`, `Health`, Guards, `LoggingInterceptor`, Rate Limit, Review & Merge PR |
| **Mai Phúc Thịnh** | `@thinhgangg` | **TV2:** Swagger & Pagination DTO, `Categories`, `Tours`, `Schedules`, `Uploads` (Album ảnh Tour), Redis Cache-Aside, Tối ưu N+1, E2E Catalog/Upload/Cache |
| **Ngô Thế Ngọc** | `@The-Ngoc` | **TV3:** `Vouchers`, `Bookings` (`FOR UPDATE`, giữ chỗ 24h, hủy & hoàn tiền, Expiration Processor), `Payments` (30%/70%/100%, Verify/Reject/Refund, Webhook HMAC), `Mail` (Bull Queue), E2E Booking/Payment |
| **Nguyễn Bảo Phúc** | `@bacxiunong555` | **TV4:** Docker Compose & CI E2E, `Favorites`, `ScheduleCompletion`, `Reviews`, `Analytics`, QA Coverage (`>= 80%`) & E2E Auth/Catalog/Reviews/Analytics |

---

## 2. Công nghệ & Kiến trúc hệ thống

- **Framework & Language:** NestJS 10, TypeScript 5
- **Database & ORM:** TypeORM + MySQL 8.0 / MariaDB (11 bảng, khóa ngoại `RESTRICT`/`CASCADE`, Check Constraints, quản lý qua Migrations)
- **Caching, Blacklist & Background Jobs:**
  - `ioredis`: JWT Access Token Blacklist khi Logout, Redis Cache-Aside (`TTL 10 phút`) cho danh sách Tour kèm tự động xóa cache (Invalidation), Health Check Redis
  - `@nestjs/bull` + `nodemailer`: Hàng đợi gửi email HTML nền (Kích hoạt tài khoản, Xác nhận đặt cọc 30%, Thanh toán đủ 100%, Xác nhận hoàn tiền) retry 3 lần exponential backoff, và tác vụ định kỳ tự hủy đơn quá hạn giữ chỗ 24h (`EXPIRED`)
- **Bảo mật & Vận hành:**
  - `helmet`, `cors`, `@nestjs/throttler` (Global 60 req/phút, Auth 10 req/phút)
  - `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`)
  - `ClassSerializerInterceptor` (ẩn `passwordHash`, `activationTokenHash`)
  - `GlobalExceptionFilter` (chuẩn hóa JSON lỗi kèm `errorCode`)
  - `LoggingInterceptor` (gắn `X-Correlation-Id` và đo thời gian xử lý mọi request)
- **Tài liệu API:** Swagger UI chuẩn hóa 100% tại `/api/docs` (hỗ trợ `persistAuthorization: true`)

---

## 3. Các quy tắc nghiệp vụ cốt lõi (`QT1–QT8`)

| Quy tắc | Mô tả nghiệp vụ đã cài đặt |
| :--- | :--- |
| **QT1** | **Chống quá tải chỗ (Anti-Overbooking):** Dùng `dataSource.transaction` + khóa dòng bi quan `SELECT ... FOR UPDATE` (`setLock('pessimistic_write')`) trên `tour_schedules` và `vouchers` khi tạo booking. |
| **QT2** | **Điều kiện đặt, giới hạn ngày đặt trước & giữ chỗ 24h:** Chỉ đặt lịch `OPEN`, từ `1–10` khách/đơn, trước `startDate` tối thiểu `24 giờ` (`BOOKING_DEADLINE_PASSED`), không vượt quá `maxAdvanceBookingDays` của từng Tour nếu có cấu hình (VD: `30`, `60` ngày — `BOOKING_ADVANCE_LIMIT_EXCEEDED`). Đơn chưa thanh toán giữ chỗ tối đa 24h (`holdExpiresAt`), quá hạn tự chuyển `EXPIRED` & nhả chỗ. |
| **QT3** | **Phân loại giá theo độ tuổi, Đặt cọc 30% & Snapshot giá:** Hỗ trợ cấu hình giá Người lớn (`price`), Trẻ em (`childPrice`, mặc định 70%) và Em bé (`infantPrice`, mặc định miễn phí `0`) trên từng `TourSchedule`; lưu chi tiết hành khách đi cùng (`booking_passengers`: họ tên, ngày sinh, CCCD/Passport, ghi chú ăn uống/dị ứng) và snapshot `unitPrice`, `discountAmount`, `totalAmount`, `depositAmount` (30%). Luồng trạng thái `PENDING_PAYMENT → DEPOSITED → PAID → COMPLETED`. |
| **QT4** | **Chính sách hủy & Hoàn tiền tự động:** Khi khách hủy đơn, hệ thống nhả `bookedCount` về `TourSchedule` và tự tính số tiền hoàn theo số ngày trước khởi hành (`>= 7 ngày`: **80%**, `3–6 ngày`: **50%**, `< 3 ngày`: **0%**), đồng thời tạo bản ghi `Payment(REFUND)` chờ Admin xác nhận. |
| **QT5** | **Kiểm tra Voucher:** Kiểm tra trạng thái `ACTIVE`, thời gian hiệu lực `startAt..endAt`, giới hạn `usedCount < usageLimit` và giá trị đơn tối thiểu `minOrderAmount`. |
| **QT6** | **Đánh giá Tour:** Chỉ khách có đơn `COMPLETED` thuộc Tour mới được đánh giá (`403 REVIEW_REQUIRES_COMPLETED_BOOKING`), mỗi khách 1 đánh giá/Tour; đánh giá mới ở trạng thái `PENDING`, chỉ hiển thị & tính điểm trung bình khi Admin duyệt `APPROVED`. |
| **QT7** | **Toàn vẹn dữ liệu khi xóa:** Chặn xóa `Category` khi còn `Tour`; chặn xóa `Tour` hoặc `TourSchedule` khi còn đơn hiệu lực (`PENDING_PAYMENT`, `DEPOSITED`, `PAID`). |
| **QT8** | **Bảo mật tài khoản & Webhook:** Chặn user `INACTIVE`/`LOCKED`, vô hiệu hóa JWT qua Redis Blacklist khi Logout, xoay vòng Refresh Token (Rotation), thu hồi toàn bộ Refresh Token khi Admin khóa user; Webhook thanh toán xác thực chữ ký HMAC-SHA256 bằng `crypto.timingSafeEqual` + chống cộng tiền lặp qua `Idempotency Key`. |

---

## 4. Danh sách đầy đủ chức năng & API Endpoints (Prefix: `/api/v1`)

### 4.1. Xác thực & Tài khoản (`Auth` & `Users`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :---: | :--- |
| `POST` | `/auth/register` | Public | `G01` — Đăng ký tài khoản (bcrypt + gửi email kích hoạt nền 24h) |
| `POST` | `/auth/activate` | Public | `G02` — Kích hoạt tài khoản bằng token |
| `POST` | `/auth/resend-activation` | Public | `G02` — Gửi lại email kích hoạt tài khoản (sinh token mới 24h) |
| `POST` | `/auth/forgot-password` | Public | Quên mật khẩu — Gửi mã OTP 6 chữ số qua email (Redis TTL 15 phút, tối đa 5 lần nhập sai) |
| `POST` | `/auth/reset-password` | Public | Đặt lại mật khẩu mới bằng email + mã OTP 6 chữ số (dùng 1 lần) & thu hồi Refresh Token cũ |
| `POST` | `/auth/login` | Public | `U01` — Đăng nhập JWT (chặn `INACTIVE`/`LOCKED` - QT8) |
| `POST` | `/auth/refresh` | Public | `U02` — Làm mới Access Token (Refresh Token Rotation) |
| `POST` | `/auth/logout` | Auth | `U02` — Đăng xuất (đưa Access Token vào Redis Blacklist + thu hồi Refresh Token) |
| `GET` | `/users/me` | Auth | `U03` — Xem hồ sơ cá nhân kèm `avatarUrl` |
| `PATCH` | `/users/me` | Auth | `U03` — Cập nhật thông tin cá nhân |
| `PATCH` | `/users/me/password` | Auth | `U04` — Đổi mật khẩu (bắt buộc xác minh mật khẩu cũ) |
| `POST` | `/users/me/avatar` | Auth | `U13` — Upload ảnh đại diện (Multer `jpg/png/webp <= 5MB`) |
| `GET` | `/admin/users` | Admin | `A01` — Danh sách người dùng (tìm kiếm, lọc role/status, phân trang) |
| `GET` | `/admin/users/:id` | Admin | `A01` — Xem chi tiết người dùng |
| `PATCH` | `/admin/users/:id/status` | Admin | `A02` — Khóa / Mở khóa tài khoản (`ACTIVE`/`LOCKED` + thu hồi token) |

### 4.2. Danh mục, Tour, Đợt khởi hành & Album ảnh (`Categories`, `Tours`, `Schedules`, `Uploads`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :---: | :--- |
| `GET` | `/categories` | Public | `G03` — Danh sách danh mục công khai kèm `tourCount` |
| `GET` | `/tours` | Public | `G04`, `N05` — Tìm kiếm & lọc Tour đa tiêu chí (Redis Cache-Aside 10 phút, tối ưu N+1) |
| `GET` | `/tours/filters` | Public | Lấy danh sách điểm khởi hành & điểm đến động từ CSDL để đổ bộ lọc Frontend |
| `GET` | `/tours/:slug` | Public | `G05` — Chi tiết Tour theo slug (lịch trình, dịch vụ bao gồm/không bao gồm, album ảnh, lịch còn chỗ `availableSlots`, review & điểm TB) |
| `GET/POST/PATCH/DELETE` | `/admin/categories(/:id)` | Admin | `A03` — CRUD Danh mục Tour (chặn xóa QT7, tự xóa cache Tour) |
| `GET/POST/PATCH/DELETE` | `/admin/tours(/:id)` | Admin | `A04` — CRUD Tour (tự sinh slug, cấu hình `maxAdvanceBookingDays` & dịch vụ, chặn xóa QT7, tự xóa cache) |
| `GET/POST/DELETE` | `/admin/tours/:tourId/images(/:imageId)` | Admin | `N01` — Quản lý & upload album nhiều ảnh Tour lên Cloudflare R2 (fallback ổ đĩa local) & xóa đồng bộ |
| `GET/POST/PATCH/DELETE` | `/admin/schedules(/:id)` | Admin | `A05` — CRUD Đợt khởi hành (`startDate < endDate`, `max >= booked`, giá Người lớn/Trẻ em/Em bé, chặn xóa QT7) |
| `PATCH` | `/admin/schedules/:id/complete` | Admin | `A11` — Xác nhận hoàn thành chuyến đi (chuyển các đơn `PAID → COMPLETED` + gửi thông báo Realtime) |
| `GET` | `/admin/schedules/:id/passengers` | Admin | Xem danh sách hành khách (họ tên, ngày sinh, CCCD/Passport, ghi chú dị ứng) để mua bảo hiểm & điều hành đoàn |
| `GET` | `/admin/schedules/:id/passengers/export` | Admin | Xuất file **Excel (`.xlsx`)** hoặc **PDF** (`?format=xlsx\|pdf`) danh sách đoàn hành khách (font Unicode tiếng Việt) |

### 4.3. Yêu thích & Đánh giá (`Favorites` & `Reviews`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :---: | :--- |
| `POST` | `/tours/:id/favorite` | Auth | `U05` — Toggle thêm/bỏ Tour yêu thích |
| `GET` | `/users/me/favorites` | Auth | `U05` — Danh sách Tour yêu thích có phân trang |
| `GET` | `/tours/:tourId/reviews` | Public | Danh sách đánh giá đã duyệt (`APPROVED`) & điểm trung bình |
| `POST` | `/tours/:tourId/reviews` | Auth | `U12` — Viết đánh giá cho Tour đã hoàn thành (QT6) |
| `GET` | `/admin/reviews` | Admin | `A12` — Danh sách đánh giá cho Admin kiểm duyệt |
| `PATCH` | `/admin/reviews/:id/status` | Admin | `A12` — Kiểm duyệt đánh giá (`APPROVED` / `HIDDEN`) |

### 4.4. Mã giảm giá, Đặt Tour & Thanh toán (`Vouchers`, `Bookings`, `Payments`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :---: | :--- |
| `POST` | `/vouchers/validate` | Auth | `U06` — Kiểm tra hợp lệ & tính số tiền giảm Voucher (QT5) |
| `GET/POST/PATCH/DELETE` | `/admin/vouchers(/:id)` | Admin | `A06` — CRUD & vô hiệu hóa mã giảm giá |
| `POST` | `/bookings` | User | `U07` — Đặt tour kèm Voucher, khóa dòng `FOR UPDATE`, check `maxAdvanceBookingDays`, tính cọc 30%, giữ chỗ 24h |
| `GET` | `/bookings/me` | User | `U08` — Danh sách đơn đặt tour của cá nhân (lọc trạng thái, ngày) |
| `GET` | `/bookings/:id` | User | `U08` — Chi tiết đơn & lịch sử thanh toán (đơn người khác trả `403`) |
| `GET` | `/bookings/:id/invoice/pdf` | User | Xuất **Hóa đơn điện tử PDF** (tiếng Việt chuẩn Unicode) cho đơn đặt tour của chính mình |
| `PATCH` | `/bookings/:id/cancel` | User | `U11` — Hủy đơn, hoàn chỗ về `TourSchedule`, tự tính hoàn tiền (QT4) |
| `GET` | `/admin/bookings(/:id)` | Admin | `A07` — Lọc & xem chi tiết toàn bộ đơn đặt tour (kèm `passengers` & `payments`) |
| `GET` | `/admin/bookings/:id/invoice/pdf` | Admin | Xuất **Hóa đơn điện tử PDF** cho bất kỳ đơn đặt tour nào |
| `POST` | `/admin/bookings/process-final-payments` | Admin | Quét thủ công hạn đóng nốt 70%: gửi email nhắc hạn (3–5 ngày trước khởi hành) & tự hủy đơn quá hạn (< 3 ngày, hoàn chỗ) |
| `POST` | `/bookings/:id/payments` | Auth | `U09` — Tạo yêu cầu cọc 30%, thanh toán 100% hoặc thanh toán 70% còn lại |
| `POST` | `/bookings/:id/payments/mock-gateway` | Auth | Thanh toán tức thì qua Cổng thanh toán giả lập (VNPay/MoMo) — tự ký & xử lý qua Webhook HMAC-SHA256 |
| `GET` | `/bookings/:id/payments` | Auth | `U10` — Lịch sử giao dịch thanh toán của đơn |
| `POST` | `/payments/webhook/mock` | Public (HMAC) | `N04` — Mock Payment Webhook xác thực HMAC-SHA256 (`x-webhook-signature`) & Idempotency Key |
| `PATCH` | `/admin/payments/:id/verify` | Admin | `A08` — Xác nhận giao dịch cọc/thanh toán trong Transaction + gửi email nền |
| `PATCH` | `/admin/payments/:id/reject` | Admin | `A09` — Từ chối giao dịch thanh toán không hợp lệ |
| `PATCH` | `/admin/payments/:id/refund` | Admin | `A10` — Xác nhận đã hoàn tiền (`REFUND → REFUNDED`) kèm `transactionRef` + gửi email nền |

### 4.5. Thông báo Realtime, Thống kê & Vận hành (`Notifications`, `Analytics`, `Health`)
| Method | Endpoint | Quyền | Chức năng |
| :--- | :--- | :---: | :--- |
| `WS` | `/notifications` (Socket.IO) | Auth (JWT) | Kênh WebSocket Realtime đẩy thông báo tức thì theo phòng `user:<id>` và `admins` |
| `GET` | `/notifications` | Auth | Lấy danh sách thông báo đã lưu trong CSDL (kèm số lượng chưa đọc) |
| `PATCH` | `/notifications/:id/read` | Auth | Đánh dấu 1 thông báo là đã đọc |
| `PATCH` | `/notifications/read-all` | Auth | Đánh dấu tất cả thông báo là đã đọc |
| `DELETE` | `/notifications` | Auth | Xóa toàn bộ thông báo cá nhân |
| `GET` | `/admin/analytics/revenue` | Admin | `N06` — Doanh thu thực thu (`SUM(PAID) - SUM(REFUNDED)`) theo tháng & danh mục |
| `GET` | `/admin/analytics/deposit-receivables` | Admin | `N06` — Công nợ đặt cọc đang chờ đóng nốt 70% |
| `GET` | `/admin/analytics/occupancy` | Admin | `N06` — Tỷ lệ lấp đầy (`bookedCount / maxParticipants`) các đợt khởi hành |
| `GET` | `/health` | Public | `N09` — Health Check kiểm tra kết nối thật của MySQL & Redis (`service: "tournow-api"`) |
| `GET` | `/` | Public | Service metadata (`TourNow API`) & đường dẫn Swagger |

> **Postman Collection:** Đã xuất sẵn bộ sưu tập đầy đủ toàn bộ API tại [docs/TourNow_API.postman_collection.json](docs/TourNow_API.postman_collection.json) (import trực tiếp vào Postman).

---

## 5. Cấu trúc thư mục dự án

```text
nodejs-naitei16_tour-booking-system/
├── backend/                    # Backend REST API (NestJS + TypeORM + MySQL + Redis + Bull)
│   ├── src/
│   │   ├── common/             # Enums, Decorators, DTOs, GlobalExceptionFilter, Guards, LoggingInterceptor, RedisModule
│   │   ├── database/
│   │   │   ├── entities/       # 12 TypeORM Entities (gồm booking_passengers)
│   │   │   ├── migrations/     # InitialSchema + MaxAdvanceBookingDays + PassengersAndAgePricing
│   │   │   └── seeds/          # Script seed.ts nạp dữ liệu mẫu (idempotent)
│   │   └── modules/            # 15 Modules nghiệp vụ độc lập
│   ├── test/                   # 5 bộ E2E Test suites + helpers
│   ├── Dockerfile              # Multi-stage build + auto migration + healthcheck
│   └── package.json
├── frontend/                   # Frontend Web App (React 18 + Vite + TypeScript + TailwindCSS)
│   ├── src/
│   │   ├── components/         # UI components dùng chung (Modal, Pagination, StatusBadge, TourCard)
│   │   ├── pages/              # Public (Home, TourDetail, Auth OTP), User (Bookings, Favorites, Profile), Admin (Dashboard Analytics, Tours, Schedules Manifest, Bookings, Payments, Reviews, Vouchers, Users)
│   │   ├── services/           # Axios API services nối tới Backend (/api/v1)
│   │   └── types/              # TypeScript interfaces đồng bộ với Backend DTO
│   └── package.json
├── docs/                       # Tài liệu Requirement, Design, Team Assignment, QA Checklist
├── .github/                    # GitHub Actions CI (Backend + Frontend) & PR/Issue Templates
└── docker-compose.yml          # Docker Compose (API + MySQL 8.0 + Redis 7)
```

---

## 6. Hướng dẫn cài đặt & cách chạy dự án

### Yêu cầu môi trường
- **Node.js:** phiên bản `>= 20` (khuyến nghị **Node 22 LTS**) và `npm`
- **Database & Cache:** **MySQL 8.0 / MariaDB** và **Redis 7** (chạy qua **Docker Desktop** hoặc cài trực tiếp trên máy)

---

### Cách 1: Chạy Local đầy đủ (Backend + Frontend)

#### Bước 1: Clone repository
```bash
git clone https://github.com/awesome-academy/nodejs-naitei16_tour-booking-system.git
cd nodejs-naitei16_tour-booking-system
```

#### Bước 2: Khởi động MySQL & Redis
- **Nếu dùng Docker (khuyên dùng):**
  ```bash
  docker compose up -d mysql redis
  ```
- **Nếu dùng MySQL/MariaDB & Redis cài trực tiếp trên máy (XAMPP, Laragon, WSL...):**
  - Bật service MySQL/MariaDB và Redis.
  - Tạo sẵn database rỗng tên `tour_booking`:
    ```sql
    CREATE DATABASE IF NOT EXISTS tour_booking CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    ```

#### Bước 3: Cấu hình biến môi trường `backend/.env`
- **macOS / Linux / Git Bash:**
  ```bash
  cp backend/.env.example backend/.env
  ```
- **Windows PowerShell:**
  ```powershell
  Copy-Item backend\.env.example backend\.env
  ```
Mở file `backend/.env` và kiểm tra các thông số khớp với máy của bạn:
```env
NODE_ENV=development
PORT=3000
API_PREFIX=api/v1
# Danh sách domain Frontend được phép gọi API & WebSocket (ngăn bằng dấu phẩy)
CORS_ORIGIN=http://localhost:5173,https://your-frontend.vercel.app

DB_HOST=127.0.0.1
DB_PORT=3306          # Đổi thành 3307 nếu dùng MariaDB/XAMPP port khác
DB_USERNAME=root
DB_PASSWORD=rootpassword
DB_DATABASE=tour_booking

REDIS_HOST=127.0.0.1
REDIS_PORT=6379

# Bắt buộc đổi chuỗi bí mật mạnh khi NODE_ENV=production (chặn mọi giá trị change_me_*)
JWT_ACCESS_SECRET=change_me_access_secret_key
JWT_REFRESH_SECRET=change_me_refresh_secret_key
PAYMENT_WEBHOOK_SECRET=change_me_hmac_webhook_secret

# (Tùy chọn) Cấu hình Gmail App Password để gửi email kích hoạt & mã OTP quên mật khẩu thật
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USER=your_email@gmail.com
MAIL_PASS=your_gmail_app_password
MAIL_FROM="TourNow <your_email@gmail.com>"

# (Tùy chọn) Cloudflare R2 Object Storage — tự fallback về backend/public/uploads nếu để trống
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
R2_PUBLIC_URL=
```
*(Nếu chưa cấu hình SMTP thật, hệ thống vẫn chạy bình thường — email sẽ được log/fallback an toàn không làm crash app.)*

#### Bước 4: Khởi chạy Backend — Terminal 1 (Port `3000`)
```bash
cd backend
npm install
npm run migration:run   # Tạo đủ 13 bảng CSDL & ràng buộc khóa ngoại
npm run seed            # Nạp sẵn Admin, User, 10 Danh mục, 30 Tour chi tiết, 60 Đợt khởi hành & 2 Voucher
npm run start:dev       # Chạy server chế độ development (watch mode)
```
Khi thấy log `Application is running on: http://localhost:3000/api/v1` là Backend đã sẵn sàng:
- **API Base URL:** `http://localhost:3000/api/v1`
- **Swagger UI (tài liệu & test API trực tiếp):** `http://localhost:3000/api/docs`
- **Health Check (MySQL + Redis):** `http://localhost:3000/api/v1/health`

#### Bước 5: Khởi chạy Frontend — Terminal 2 (Port `5173`)
Mở **một terminal mới** tại thư mục gốc repo:
```bash
cd frontend
npm install
npm run dev
```
Truy cập ứng dụng tại **`http://localhost:5173`** *(Vite đã cấu hình proxy tự động chuyển `/api`, `/uploads` và `/socket.io` về Backend `http://localhost:3000`)*.

#### Khởi động nhanh cho các lần chạy local tiếp theo (sau khi đã cài đặt lần đầu)
> **Ghi nhớ:** Luôn đảm bảo chạy đủ **4 thành phần** — **MySQL**, **Redis**, **Backend (`3000`)** và **Frontend (`5173`)** — để tránh lỗi `ECONNREFUSED` khi gọi API.

- **1. Bật MySQL & Redis:**
  - Nếu dùng Docker:
    ```bash
    docker compose up -d mysql redis
    ```
  - Nếu dùng MySQL/MariaDB local trên Windows + Redis qua WSL (mở 1 terminal riêng giữ nguyên):
    ```powershell
    wsl -u root redis-server --bind 0.0.0.0 --protected-mode no
    ```
- **2. Bật Backend (Terminal riêng — Port `3000`):**
  ```powershell
  cd backend
  npm run start:dev
  ```
- **3. Bật Frontend (Terminal riêng — Port `5173`):**
  ```powershell
  cd frontend
  npm run dev
  ```
- Kiểm tra nhanh kết nối trước khi thao tác: mở `http://localhost:3000/api/v1/health` phải thấy `"database":{"status":"up"}` và `"redis":{"status":"up"}`.

---

### Cách 2: Chạy Backend trọn gói bằng Docker Compose
```bash
docker compose up --build -d
```
- Container `api` tự động build từ `./backend`, tự chạy `npm run migration:run` trước khi khởi động `dist/main`, kết nối tới `mysql` & `redis` kèm Docker Healthcheck.
- Nạp dữ liệu mẫu vào container (chạy 1 lần):
  ```bash
  docker compose exec api npm run seed
  ```
- Xem log realtime: `docker compose logs -f api`
- Dừng toàn bộ container: `docker compose down`

---

### Tài khoản & Dữ liệu mẫu (sau khi chạy `npm run seed`)
| Loại | Thông tin đăng nhập / Mã |
| :--- | :--- |
| **Quản trị viên (Admin)** | `admin@tourbooking.local` / `Password123!` |
| **Khách hàng (User)** | `user@tourbooking.local` / `Password123!` |
| **Voucher giảm %** | `WELCOME10` (giảm 10%, tối đa 500.000đ, đơn từ 2.000.000đ) |
| **Voucher giảm thẳng** | `GIAM300K` (giảm 300.000đ, đơn từ 3.000.000đ) |
| **Tour mẫu có sẵn** | Phú Quốc 3N2Đ (`maxAdvanceBookingDays = 60`), Sapa – Fansipan 3N2Đ (`30`), Di sản Đà Nẵng – Hội An – Huế 4N3Đ (`90`) |

### Xử lý nhanh lỗi thường gặp
- **`Unable to connect to the database (ECONNREFUSED)`:** MySQL/MariaDB chưa bật hoặc `DB_PORT` trong `backend/.env` chưa khớp với port MySQL đang chạy trên máy.
- **`Redis connection error`:** Chưa bật Redis (`docker compose up -d redis` hoặc bật `redis-server` trong WSL/local).
- **Frontend không tải được tour / lỗi mạng:** Đảm bảo Terminal 1 (`backend`) đang chạy ở port `3000` trước khi thao tác trên `http://localhost:5173`.

---

## 7. Kiểm thử & Chất lượng mã nguồn

```bash
# Backend (chạy trong thư mục backend/)
cd backend
npm run format     # Format code theo Prettier
npm run lint       # Kiểm tra Prettier + TypeScript (tsc --noEmit)
npm run build      # Build production
npm run test       # Chạy toàn bộ Unit Tests (20 suites)
npm run test:cov   # Chạy Unit Tests + báo cáo độ phủ Coverage (> 83%)
npm run test:e2e   # Chạy toàn bộ 5 bộ E2E Tests (cần MySQL test DB & Redis)

# Frontend (chạy trong thư mục frontend/)
cd ../frontend
npm run build      # Kiểm tra TypeScript (tsc -b) + Vite production build
```

*(Lưu ý cho E2E Test: tạo DB `tour_booking_test` và chạy `NODE_ENV=test npm run migration:run` trước khi chạy `npm run test:e2e`.)*

---

## 8. Quy trình Git của nhóm

1. Thành viên tạo nhánh mới từ `master` mới nhất:
   ```bash
   git pull --rebase origin master
   git checkout -b feat/<issue-id>-<ten-ngan>
   ```
2. Đảm bảo `npm run lint`, `npm run build` và `npm run test` pass trước khi mở Pull Request vào `master` (gắn `Closes #<issue-id>` và Project `#100`).
3. **Nhóm trưởng (`TV1`)** kiểm tra code (review PR), xác minh CI xanh và merge vào `master`.
Admin: admin@tourbooking.local / Password123!
User: user@tourbooking.local / Password123!