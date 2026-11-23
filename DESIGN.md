# TÀI LIỆU THIẾT KẾ HỆ THỐNG (SYSTEM DESIGN DOCUMENT)
## Dự án: Hệ thống Đặt Tour Du Lịch (Tour Booking System)
- **Kiến trúc:** Modular Monolith (NestJS / TypeScript)
- **Cơ sở dữ liệu:** MySQL / MariaDB (TypeORM)
- **Bộ nhớ đệm & Hàng đợi:** Redis & Bull Queue
- **Tài liệu tham chiếu:** [REQUIREMENT.md](REQUIREMENT.md)

---

## 1. TỔNG QUAN KIẾN TRÚC HỆ THỐNG (SYSTEM ARCHITECTURE)

Hệ thống được xây dựng theo mô hình **Layered Architecture / Modular Monolith** trên nền tảng **NestJS**, phân chia rõ ràng giữa các tầng: **Controller (Routing/Validation)**, **Service (Business Logic)**, **Repository (Data Access)** và **Queue Worker (Async Processing)**.

```mermaid
flowchart TB
    subgraph Clients["Clients"]
        Web["Web Client / Browser"]
        AdminUI["Admin Dashboard"]
        Mobile["Mobile App / Postman"]
    end

    subgraph Gateway["API Gateway / Security Layer"]
        CORS["CORS & Helmet"]
        Throttler["Rate Limiter (Throttler)"]
        GlobalPipes["ValidationPipe (class-validator)"]
        AuthGuard["JwtAuthGuard & RolesGuard"]
    end

    subgraph NestCore["NestJS Core Application"]
        subgraph Modules["Feature Modules"]
            AuthMod["Auth Module"]
            UserMod["User Module"]
            TourMod["Tour & Category Module"]
            BookingMod["Booking Module"]
            ReviewMod["Review Module"]
            UploadMod["Upload Module"]
        end

        subgraph Interceptors["Interceptors & Filters"]
            Serializer["ClassSerializerInterceptor"]
            ExceptionFilter["GlobalExceptionFilter"]
            TransformInt["ResponseTransformInterceptor"]
        end
    end

    subgraph AsyncWorker["Background Processing Layer"]
        BullQueue["Bull Queue Producer"]
        BullConsumer["Bull Queue Consumer (Worker)"]
        MailService["Mailer Service (Nodemailer)"]
    end

    subgraph DataStorage["Data & Cache Layer"]
        TypeORM["TypeORM (MySQL / MariaDB)"]
        RedisDB[("Redis Cache & Session")]
        FileSystem[("Static Uploads Storage")]
    end

    Clients --> Gateway
    Gateway --> NestCore
    Modules --> TypeORM
    Modules --> RedisDB
    Modules --> FileSystem
    BookingMod --> BullQueue
    BullQueue --> RedisDB
    RedisDB --> BullConsumer
    BullConsumer --> MailService
```

---

## 2. CẤU TRÚC THƯ MỤC DỰ ÁN (PROJECT DIRECTORY STRUCTURE)

Cấu trúc mã nguồn tuân thủ tiêu chuẩn modular của NestJS, đảm bảo tính mở rộng cao và dễ bảo trì:

```text
tour-booking/
├── .env.example
├── .gitignore
├── README.md
├── REQUIREMENT.md
├── DESIGN.md
├── nest-cli.json
├── package.json
├── tsconfig.json
├── public/
│   └── uploads/                  # Thư mục lưu trữ ảnh avatar, album tour
└── src/
    ├── app.module.ts
    ├── main.ts
    ├── common/                   # Dùng chung cho toàn hệ thống
    │   ├── constants/            # Enum vai trò, trạng thái, queue name
    │   ├── decorators/           # @CurrentUser, @Roles, @Public
    │   ├── filters/              # GlobalExceptionFilter
    │   ├── guards/               # JwtAuthGuard, RolesGuard
    │   ├── interceptors/         # TransformInterceptor, CacheInterceptor
    │   └── utils/                # Helper hàm tạo slug, format date
    ├── config/                   # Quản lý biến môi trường
    │   ├── configuration.ts
    │   └── typeorm.config.ts
    ├── database/                 # Quản lý Database Migration & Seeds
    │   ├── migrations/
    │   └── seeds/
    └── modules/                  # Các module nghiệp vụ
        ├── auth/                 # Đăng ký, đăng nhập, JWT strategy, logout
        ├── users/                # Quản lý user profile, admin block user
        ├── categories/           # Quản lý danh mục tour
        ├── tours/                # Quản lý tour, tìm kiếm, lọc tour
        ├── bookings/             # Tạo đơn đặt tour, duyệt/hủy booking
        ├── reviews/              # Đánh giá tour, tính điểm sao trung bình
        ├── uploads/              # Xử lý upload ảnh (Multer, polymorphic)
        └── mail/                 # Bull queue processor gửi email thông báo
```

---

## 3. BIỂU ĐỒ TRÌNH TỰ CÁC NGHIỆP VỤ TRỌNG YẾU (SEQUENCE DIAGRAMS)

### 3.1. Luồng Xác thực & Đăng xuất an toàn (JWT + Redis Blacklist)

Để vô hiệu hóa JWT trước khi hết hạn (khi người dùng chủ động Logout), hệ thống lưu JTI/Token vào Redis với TTL tương ứng thời gian còn lại của Token.

```mermaid
sequenceDiagram
    autonumber
    actor User as Khách / Người dùng
    participant API as AuthController / AuthService
    participant DB as MySQL (Users Table)
    participant Redis as Redis (Token Blacklist)

    Note over User, Redis: Đăng nhập (Login)
    User->>API: POST /api/auth/login { email, password }
    API->>DB: Tìm User theo email
    DB-->>API: Trả về User (kèm password_hash)
    API->>API: bcrypt.compare(password, password_hash)
    API->>API: Ký JWT Access Token (payload: userId, role)
    API-->>User: Trả về Token { accessToken, expiresIn, user }

    Note over User, Redis: Gọi API cần xác thực
    User->>API: GET /api/auth/profile (Header: Bearer Token)
    API->>Redis: Kiểm tra Token có trong Blacklist không?
    alt Token bị Blacklist
        Redis-->>API: Token tồn tại trong Blacklist
        API-->>User: 401 Unauthorized (Token đã đăng xuất)
    else Token hợp lệ
        Redis-->>API: Không tìm thấy (Hợp lệ)
        API->>API: JwtStrategy giải mã payload & nạp req.user
        API-->>User: 200 OK (Thông tin Profile)
    end

    Note over User, Redis: Đăng xuất (Logout)
    User->>API: POST /api/auth/logout (Header: Bearer Token)
    API->>Redis: Lưu Token vào Blacklist với TTL = thời gian hết hạn còn lại
    Redis-->>API: OK
    API-->>User: 200 OK ("Đăng xuất thành công")
```

---

### 3.2. Luồng Đặt Tour & Kiểm soát Giới hạn Chỗ (Booking & Concurrency)

Đảm bảo khi nhiều khách cùng đặt tour tại một thời điểm, tổng số chỗ đã đặt không vượt quá `max_participants`.

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Khách hàng (User)
    participant BookingCtrl as BookingController
    participant BookingSvc as BookingService
    participant DB as MySQL (Tours & Bookings)

    Customer->>BookingCtrl: POST /api/bookings { tourId, numPeople, note }
    BookingCtrl->>BookingSvc: createBooking(userId, dto)
    
    rect rgb(240, 248, 255)
        Note over BookingSvc, DB: Bắt đầu Database Transaction
        BookingSvc->>DB: Query Tour theo ID & Khóa dòng (FOR UPDATE)
        DB-->>BookingSvc: Thông tin Tour (price, max_participants, status)
        
        BookingSvc->>BookingSvc: Kiểm tra Tour có status == 'published' không?
        BookingSvc->>DB: Tính tổng numPeople các booking đã 'approved' + 'pending'
        DB-->>BookingSvc: currentBookedCount
        
        alt (currentBookedCount + numPeople) > max_participants
            BookingSvc-->>BookingCtrl: Throw BadRequestException ("Tour đã hết chỗ trống")
            BookingCtrl-->>Customer: 400 Bad Request
        else Còn đủ chỗ trống
            BookingSvc->>BookingSvc: Tính totalPrice = tour.price * numPeople
            BookingSvc->>DB: INSERT INTO bookings (user_id, tour_id, num_people, total_price, status='pending')
            DB-->>BookingSvc: Created Booking Record
            Note over BookingSvc, DB: Commit Transaction
            BookingSvc-->>BookingCtrl: Booking Entity
            BookingCtrl-->>Customer: 201 Created (Đơn đặt tour đang chờ duyệt)
        end
    end
```

---

### 3.3. Luồng Phê duyệt Đơn & Gửi Email nền (Bull Queue + Redis)

Tách biệt tiến trình HTTP Response và tiến trình gửi email bằng Message Queue để đảm bảo API phản hồi tức thì (dưới 50ms), không bị treo nếu Mail Server phản hồi chậm.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Quản trị viên
    participant AdminCtrl as BookingAdminController
    participant BookingSvc as BookingService
    participant DB as MySQL Database
    participant Queue as Bull Queue (Redis)
    participant Worker as MailProcessor (Consumer)
    participant Mailer as SMTP Mail Server (Gmail/SendGrid)
    actor Customer as Khách hàng (User)

    Admin->>AdminCtrl: PATCH /api/bookings/:id/status { status: "approved" }
    AdminCtrl->>BookingSvc: updateStatus(id, "approved")
    BookingSvc->>DB: UPDATE bookings SET status = 'approved' WHERE id = :id
    DB-->>BookingSvc: Updated OK
    
    BookingSvc->>Queue: bookingQueue.add('send-booking-status-email', { bookingId, userEmail, status })
    Queue-->>BookingSvc: Job Added (Job ID: #101)
    
    BookingSvc-->>AdminCtrl: Trả về kết quả cập nhật
    AdminCtrl-->>Admin: 200 OK (Cập nhật trạng thái thành công)

    Note over Queue, Worker: Xử lý bất đồng bộ trong Background
    Queue->>Worker: Dispatch Job #101 ('send-booking-status-email')
    Worker->>DB: Lấy thông tin chi tiết Tour & Khách hàng
    DB-->>Worker: Thông tin đầy đủ
    Worker->>Worker: Render HTML Email Template theo trạng thái "approved"
    Worker->>Mailer: Gửi mail xác nhận đặt tour thành công
    Mailer-->>Customer: Nhận email thông báo kèm thông tin vé & lịch trình
    Mailer-->>Worker: Email Sent Success
    Worker->>Queue: Đánh dấu Job Completed
```

---

### 3.4. Luồng Đánh giá Tour (Review Flow với Điều kiện Nghiệp vụ)

Chỉ cho phép khách hàng đã có đơn đặt tour được phê duyệt (`approved`) viết đánh giá và chấm điểm sao cho tour đó.

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Khách hàng
    participant ReviewCtrl as ReviewController
    participant ReviewSvc as ReviewService
    participant DB as MySQL Database

    Customer->>ReviewCtrl: POST /api/tours/:slug/reviews { rating: 5, comment: "..." }
    ReviewCtrl->>ReviewSvc: createReview(userId, tourSlug, dto)
    ReviewSvc->>DB: Tìm Tour theo slug
    DB-->>ReviewSvc: Tour Entity (id)
    
    ReviewSvc->>DB: Kiểm tra: Đã có booking (user_id, tour_id, status='approved') chưa?
    DB-->>ReviewSvc: Kết quả kiểm tra
    
    alt Chưa từng đi tour này (hoặc đơn chưa approved)
        ReviewSvc-->>Customer: 403 Forbidden ("Bạn chỉ có thể đánh giá tour sau khi đã hoàn thành chuyến đi!")
    else Hợp lệ
        ReviewSvc->>DB: Kiểm tra user đã từng review tour này chưa (Unique Constraint)
        alt Đã review trước đó
            ReviewSvc->>DB: UPDATE reviews SET rating = :rating, comment = :comment
        else Lần đầu review
            ReviewSvc->>DB: INSERT INTO reviews (user_id, tour_id, rating, comment)
        end
        DB-->>ReviewSvc: Lưu thành công
        ReviewSvc-->>ReviewCtrl: Review Data
        ReviewCtrl-->>Customer: 201 Created / 200 OK
    end
```

---

## 4. THIẾT KẾ CHI TIẾT TỪNG MODULE (MODULE DESIGN)

### 4.1. Module Tải lên Tệp tin Đa hình (Polymorphic Attachments)
- **Cơ chế:** Một bảng duy nhất `attachments` phục vụ cho nhiều thực thể khác nhau (`Tour`, `User`, ...).
- **Phân loại qua:** `attachable_type` ('Tour' | 'User') và `attachable_id`.
- **Validation:**
  - Whitelist mimetype: `image/jpeg`, `image/png`, `image/webp`.
  - Giới hạn file size: Tối đa 5MB / file.
  - Tự động sinh tên file ngẫu nhiên (UUID + Timestamp) để chống trùng lặp và tấn công ghi đè file.

### 4.2. Chiến lược Chống N+1 Query & Caching
1. **Chống N+1 Query (TypeORM):**
   - Với danh sách Tour: Sử dụng QueryBuilder `leftJoinAndSelect('tour.category', 'category')` kết hợp batch query danh sách hình ảnh qua toán tử `In(tourIds)` rồi nhóm vào Map $O(1)$.
   - Với danh sách Review: Sử dụng eager join `user` (chỉ select `id`, `name`, `avatar`) tránh lặp câu query lấy user info trong vòng lặp.
2. **Caching với Redis:**
   - Caching danh sách Tour nổi bật / trang chủ với TTL = 10 phút.
   - Cơ chế Cache Invalidation: Bất cứ khi nào Admin thêm mới, sửa hoặc xóa Tour, hệ thống tự động xóa cache key tương ứng (`tours_list_*`).

### 4.3. Thiết kế Bảo mật & Phân quyền (Security Architecture)
- **Bcrypt:** Mã hóa mật khẩu với `saltRounds = 10`.
- **RBAC (Role-based Access Control):**
  - Custom Decorator `@Roles('admin', 'user')`.
  - `RolesGuard` chạy sau `JwtAuthGuard` để kiểm tra `req.user.role`.
- **Data Sanitization & Serialization:**
  - Kích hoạt `ClassSerializerInterceptor` toàn cục.
  - Tất cả các Entity và Response DTO đều gắn `@Exclude()` đối với trường `password`.
- **Rate Limiting:** Sử dụng `@nestjs/throttler` giới hạn tối đa 60 requests/phút đối với các public endpoints và 10 requests/phút đối với login/register nhằm chống Brute-Force.

---

## 5. MÔ HÌNH VÒNG ĐỜI TRẠNG THÁI (STATE MACHINE)

```mermaid
stateDiagram-v2
    [*] --> pending: Khách hàng gửi yêu cầu đặt tour
    
    pending --> approved: Admin phê duyệt
    pending --> rejected: Admin từ chối
    pending --> cancelled: Khách hàng chủ động hủy

    approved --> [*]: Gửi email vé thành công & Hoàn tất
    rejected --> [*]: Gửi email thông báo lý do từ chối
    cancelled --> [*]: Hủy đơn hợp lệ
```

---

## 6. MA TRẬN PHÂN CHIA TRÁCH NHIỆM CODE (DTO - ENTITY - SERVICE)

| Module | Entity | Request DTOs | Response DTO / Serialization | Services & Queue |
| :--- | :--- | :--- | :--- | :--- |
| **Auth** | `User` | `RegisterDto`, `LoginDto` | `AuthResponseDto`, `UserResponseDto` | `AuthService`, `JwtStrategy` |
| **Users** | `User` | `UpdateProfileDto`, `ChangePasswordDto` | `UserResponseDto` | `UsersService` |
| **Categories** | `Category` | `CreateCategoryDto`, `UpdateCategoryDto` | `CategoryResponseDto` | `CategoriesService` |
| **Tours** | `Tour`, `Attachment` | `CreateTourDto`, `UpdateTourDto`, `FilterTourDto` | `TourDetailDto`, `TourListItemDto` | `ToursService`, `RedisCacheService` |
| **Bookings** | `Booking` | `CreateBookingDto`, `UpdateBookingStatusDto` | `BookingResponseDto` | `BookingsService`, `BookingProducer` |
| **Reviews** | `Review` | `CreateReviewDto` | `ReviewResponseDto` | `ReviewsService` |
| **Uploads** | `Attachment` | `UploadFileDto` (Multipart) | `AttachmentResponseDto` | `UploadsService` |
| **Mail** | - | - | - | `MailProcessor` (Bull Consumer) |
