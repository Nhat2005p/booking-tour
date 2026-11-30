# TÀI LIỆU THIẾT KẾ HỆ THỐNG (SYSTEM DESIGN DOCUMENT — NHÓM 2)
## Dự án: Hệ thống Đặt Tour Du Lịch, Đặt Cọc & Thanh Toán (Tour Booking System)
- **Quy mô nhóm:** 4 thành viên (168 giờ dev: Milestone 2 = 90h, Milestone 3 = 78h)
- **Kiến trúc:** Modular Monolith (NestJS / TypeScript)
- **Cơ sở dữ liệu:** MySQL / PostgreSQL (TypeORM — 11 bảng chuẩn hóa)
- **Bộ nhớ đệm & Hàng đợi:** Redis & Bull Queue
- **Tài liệu Excel chuẩn Template 5 Tabs:** [8.2_Tai_Lieu_Thiet_Ke_Tour_Booking.xlsx](8.2_Tai_Lieu_Thiet_Ke_Tour_Booking.xlsx)
- **Tài liệu Yêu cầu (8.1):** [8.1_File_Requirement_Tour_Booking.xlsx](8.1_File_Requirement_Tour_Booking.xlsx) | [REQUIREMENT.md](REQUIREMENT.md)

---

## 1. KIẾN TRÚC HỆ THỐNG TỔNG THỂ (SYSTEM ARCHITECTURE)

```mermaid
flowchart TB
    subgraph Clients["Clients & External"]
        Web["Web / Mobile / Swagger UI"]
        Webhook["Mock Payment Gateway Webhook (HMAC)"]
    end

    subgraph Gateway["Security & Gateway Layer"]
        Helmet["CORS, Helmet & Rate Limiter (Throttler)"]
        Guards["JwtAuthGuard (Redis Blacklist), ActiveUserGuard, RolesGuard"]
        Pipes["Global ValidationPipe & LoggingInterceptor (Correlation ID)"]
    end

    subgraph NestCore["NestJS Modular Monolith (6 Feature Modules)"]
        AuthMod["Auth & Users Module (TV1)"]
        CatalogMod["Catalog, Schedules & Uploads Module (TV2)"]
        BookingMod["Booking, Voucher & Payment Module (TV3)"]
        EngageMod["Wishlist, Reviews & Analytics Module (TV4)"]
    end

    subgraph AsyncWorker["Background Jobs & Scheduler"]
        BullMail["Bull Mail Queue (SMTP Nodemailer)"]
        BullExpire["Bull Delayed Job / Cron (Auto-Expire 24h Hold)"]
    end

    subgraph Storage["Data, Cache & Static Files"]
        DB[("MySQL / PostgreSQL (11 Tables)")]
        Redis[("Redis (Blacklist, Cache-Aside, Bull Queue)")]
        Uploads[("Static Storage (/public/uploads)")]
    end

    Clients --> Gateway --> NestCore
    NestCore --> DB
    NestCore --> Redis
    CatalogMod --> Uploads
    BookingMod --> BullMail
    BookingMod --> BullExpire
    BullMail --> Redis
    BullExpire --> Redis
    BullExpire --> DB
```

---

## 2. SƠ ĐỒ QUAN HỆ THỰC THỂ (ERD — 11 BẢNG)

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : "has"
    USERS ||--o{ BOOKINGS : "places"
    USERS ||--o{ PAYMENTS : "verifies"
    USERS ||--o{ REVIEWS : "writes"
    USERS ||--o{ USER_FAVORITES : "likes"
    CATEGORIES ||--o{ TOURS : "categorizes"
    TOURS ||--o{ TOUR_SCHEDULES : "has departures"
    TOURS ||--o{ REVIEWS : "receives"
    TOURS ||--o{ USER_FAVORITES : "liked by"
    TOUR_SCHEDULES ||--o{ BOOKINGS : "booked in"
    VOUCHERS ||--o{ BOOKINGS : "discounts"
    BOOKINGS ||--o{ PAYMENTS : "has deposit/payment/refund"
    BOOKINGS ||--o| REVIEWS : "verified for"
```

---

## 3. LUỒNG ĐẶT TOUR, ĐẶT CỌC 30%, THANH TOÁN & HOÀN TIỀN (SEQUENCE)

```mermaid
sequenceDiagram
    autonumber
    actor User as Khách hàng
    participant API as Booking / Payment Service
    participant DB as Database (FOR UPDATE)
    participant Queue as Bull Queue (Redis)
    actor Admin as Quản trị viên

    Note over User, DB: 1. Tạo Booking & Giữ chỗ 24h (QT1, QT2, QT5)
    User->>API: POST /api/v1/bookings { tourScheduleId, numPeople, paymentOption: DEPOSIT, voucherCode }
    API->>DB: BEGIN TRANSACTION + SELECT tour_schedules FOR UPDATE
    API->>DB: Kiểm tra booked_count + numPeople <= max_participants & Voucher hợp lệ
    API->>DB: Tăng booked_count, tăng voucher.used_count, INSERT bookings (PENDING_PAYMENT, deposit_amount=30%, hold_expires_at=+24h)
    API->>Queue: Thêm Delayed Job 24h kiểm tra tự động hủy EXPIRED (N03)
    API-->>User: 201 Created (Trả về bookingCode & số tiền cọc 30%)

    Note over User, Admin: 2. Đặt cọc 30% & Thanh toán 70% còn lại (QT3, N04)
    User->>API: POST /api/v1/bookings/:id/payments { paymentType: DEPOSIT, amount: 30% }
    API->>DB: INSERT payments (status=PENDING)
    Admin->>API: PATCH /api/v1/admin/payments/:id/verify { action: APPROVE }
    API->>DB: TRANSACTION: payments.status=PAID, bookings.paid_amount += 30%, bookings.status=DEPOSITED
    API->>Queue: Đẩy job gửi email xác nhận đặt cọc thành công (N02)
    API-->>Admin: 200 OK

    Note over User, Admin: 3. Thanh toán nốt 70% (trước ngày đi >= 3 ngày)
    User->>API: POST /api/v1/bookings/:id/payments { paymentType: FINAL_PAYMENT, amount: 70% }
    Admin->>API: PATCH /api/v1/admin/payments/:id/verify { action: APPROVE }
    API->>DB: TRANSACTION: bookings.paid_amount = 100%, bookings.status = PAID
    API->>Queue: Đẩy job gửi email vé điện tử hoàn tất (N02)

    Note over User, Admin: 4. Chính sách Hủy & Hoàn tiền (QT4)
    User->>API: PATCH /api/v1/bookings/:id/cancel { cancelReason }
    API->>DB: TRANSACTION: bookings.status=CANCELLED, giảm booked_count, tính hoàn 80%/50%/0% -> INSERT payments(REFUND, PENDING)
    Admin->>API: PATCH /api/v1/admin/payments/:id/verify { action: CONFIRM_REFUND, transactionRef }
    API->>Queue: Gửi email xác nhận đã hoàn tiền (N02)
```

---

## 4. PHÂN CÔNG 4 THÀNH VIÊN (168 GIỜ DEV — MILESTONE 2: 90H, MILESTONE 3: 78H)

| Thành viên | Phụ trách chính | Tổng giờ |
| :---: | :--- | :---: |
| **TV1 (Leader)** | Hạ tầng Base, 11 Entities/Migration, Auth (JWT + Redis Blacklist), Profile/Avatar, Admin Users, Security (Guards, Rate Limit, Logging, Health Check) | **44h** |
| **TV2** | Swagger/ExceptionFilter, Seeder, Categories, Tours, TourSchedules, Search/Filter, Album ảnh đa hình (Multer), Redis Cache-Aside, chống N+1 | **42h** |
| **TV3** | Vouchers, Core Booking (khóa dòng `FOR UPDATE`), Đặt cọc 30% & Thanh toán 70%/100%, Hủy & Hoàn tiền, Mock Webhook (HMAC + Idempotency), Bull Queue Mail & Auto-Expire 24h | **44h** |
| **TV4** | Docker Compose, GitHub Actions CI, Wishlist, Reviews & Kiểm duyệt, Analytics (Doanh thu ròng, Công nợ cọc, Lấp đầy), QA Coverage >= 80% & Regression Test | **38h** |

*(Xem chi tiết 44 API Endpoints, 11 Bảng CSDL, 6 Quyết định thiết kế và 48 Tasks chi tiết tại [8.2_Tai_Lieu_Thiet_Ke_Tour_Booking.xlsx](8.2_Tai_Lieu_Thiet_Ke_Tour_Booking.xlsx)).*
