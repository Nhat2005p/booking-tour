# TÀI LIỆU YÊU CẦU DỰ ÁN & ĐẶC TẢ API (MOCK PROJECT REQUIREMENT)
## Đề tài: Hệ thống Đặt Tour Du Lịch (Tour Booking System)
- **Framework backend:** NestJS (TypeScript)
- **Database:** MySQL / MariaDB (TypeORM)
- **Cache & Queue:** Redis, Bull Queue
- **Tài liệu API:** Swagger / OpenAPI
- **Thời gian thực hiện dự kiến:** 10 ngày làm việc

---

## MỤC LỤC
1. [Tổng quan dự án](#1-tổng-quan-dự-án)
2. [Ma trận vai trò & Chức năng (Actor Matrix)](#2-ma-trận-vai-trò--chức-năng-actor-matrix)
3. [Thiết kế Cơ sở dữ liệu (Database Schema & ERD)](#3-thiết-kế-cơ-sở-dữ-liệu-database-schema--erd)
4. [Đặc tả chi tiết các API Endpoints (API Specification)](#4-đặc-tả-chi-tiết-các-api-endpoints-api-specification)
   - 4.1. Module Xác thực & Tài khoản (`Auth`)
   - 4.2. Module Danh mục Tour (`Categories`)
   - 4.3. Module Tour Du Lịch (`Tours`)
   - 4.4. Module Đặt Tour (`Bookings`)
   - 4.5. Module Đánh giá (`Reviews`)
   - 4.6. Module Quản trị Người dùng (`Admin Users`)
   - 4.7. Module Tải lên Tệp tin (`Uploads`)
5. [Yêu cầu Kỹ thuật & Phi chức năng (Non-functional Requirements)](#5-yêu-cầu-kỹ-thuật--phi-chức-năng)
6. [Kế hoạch triển khai chi tiết 10 ngày (10-Day Roadmap)](#6-kế-hoạch-triển-khai-chi-tiết-10-ngày)

---

## 1. TỔNG QUAN DỰ ÁN
Hệ thống **Tour Booking System** là nền tảng quản lý và cung cấp dịch vụ đặt tour du lịch trực tuyến. Hệ thống cho phép:
- Khách vãng lai và người dùng dễ dàng tìm kiếm, lọc tour theo ngày khởi hành, khoảng giá, địa điểm, xem chi tiết lịch trình và đánh giá thực tế.
- Khách hàng đã đăng nhập có thể gửi yêu cầu đặt tour, theo dõi trạng thái booking và tự hủy yêu cầu khi chưa được duyệt.
- Quản trị viên (Admin) quản lý danh mục tour, nội dung tour, album ảnh, kiểm soát đánh giá và xét duyệt/từ chối các đơn đặt tour.
- Hệ thống tự động kích hoạt tiến trình chạy ngầm (Background Job qua Redis & Bull Queue) gửi email xác nhận cho khách hàng ngay khi đơn đặt tour được phê duyệt hoặc từ chối.

---

## 2. MA TRẬN VAI TRÒ & CHỨC NĂNG (ACTOR MATRIX)

| Chức năng | Guest (Khách) | User (Khách hàng) | Admin (Quản trị viên) | System (Hệ thống) |
| :--- | :---: | :---: | :---: | :---: |
| **Đăng ký tài khoản** | ✅ | ❌ | ❌ | ❌ |
| **Đăng nhập / Đăng xuất (Blacklist JWT)** | ✅ (Login) | ✅ | ✅ | ❌ |
| **Xem & Cập nhật Profile, Avatar** | ❌ | ✅ | ✅ | ❌ |
| **Xem danh sách & chi tiết Tour** | ✅ | ✅ | ✅ | ❌ |
| **Tìm kiếm tour theo ngày, giá, từ khóa** | ✅ | ✅ | ✅ | ❌ |
| **Xem đánh giá (Reviews) của Tour** | ✅ | ✅ | ✅ | ❌ |
| **Gửi yêu cầu đặt Tour (Booking)** | ❌ | ✅ | ❌ | ❌ |
| **Xem lịch sử các đơn đặt tour cá nhân** | ❌ | ✅ | ❌ | ❌ |
| **Hủy đơn đặt tour (khi còn `pending`)** | ❌ | ✅ | ❌ | ❌ |
| **Viết đánh giá & cho điểm Tour (1-5 sao)**| ❌ | ✅ | ❌ | ❌ |
| **CRUD Danh mục (Category)** | ❌ | ❌ | ✅ | ❌ |
| **CRUD Tour & Upload album ảnh Tour** | ❌ | ❌ | ✅ | ❌ |
| **Quản lý & Phê duyệt / Từ chối Booking** | ❌ | ❌ | ✅ | ❌ |
| **Quản lý, ẩn / xóa đánh giá không phù hợp**| ❌ | ❌ | ✅ | ❌ |
| **Quản lý danh sách Users & Khóa tài khoản**| ❌ | ❌ | ✅ | ❌ |
| **Gửi email thông báo Approve / Reject booking**| ❌ | ❌ | ❌ | ✅ (Queue) |

---

## 3. THIẾT KẾ CƠ SỞ DỮ LIỆU (DATABASE SCHEMA & ERD)

### 3.1. Sơ đồ Quan hệ Thực thể (ERD)
```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : "places"
    USERS ||--o{ REVIEWS : "writes"
    CATEGORIES ||--o{ TOURS : "categorizes"
    TOURS ||--o{ BOOKINGS : "has"
    TOURS ||--o{ REVIEWS : "receives"
    TOURS ||--o{ ATTACHMENTS : "has images"
    USERS ||--o{ ATTACHMENTS : "has avatar"

    USERS {
        int id PK
        varchar email UK
        varchar password
        varchar name
        varchar phone
        varchar role "admin | user"
        varchar status "active | blocked"
        datetime created_at
        datetime updated_at
    }

    CATEGORIES {
        int id PK
        varchar name
        varchar slug UK
        text description
        datetime created_at
        datetime updated_at
    }

    TOURS {
        int id PK
        int category_id FK
        varchar title
        varchar slug UK
        text description
        text itinerary "Lịch trình tour"
        decimal price
        int max_participants
        varchar departure_location
        datetime start_date
        datetime end_date
        varchar status "draft | published | closed"
        datetime created_at
        datetime updated_at
    }

    BOOKINGS {
        int id PK
        int user_id FK
        int tour_id FK
        int num_people
        decimal total_price
        varchar status "pending | approved | rejected | cancelled"
        text note
        datetime created_at
        datetime updated_at
    }

    REVIEWS {
        int id PK
        int user_id FK
        int tour_id FK
        int rating "1 - 5 sao"
        text comment
        datetime created_at
        datetime updated_at
    }

    ATTACHMENTS {
        varchar id PK "UUID"
        varchar attachable_type "Tour | User"
        int attachable_id
        varchar url
        varchar file_name
        varchar file_type
        int file_size
        datetime created_at
    }
```

### 3.2. Chi tiết các bảng (Tables & Columns)

#### Bảng `users`
| Cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | Primary Key, Auto Increment | Mã người dùng |
| `email` | `VARCHAR(255)` | Unique, Not Null | Email đăng nhập |
| `password` | `VARCHAR(255)` | Not Null | Mật khẩu hash bằng bcrypt |
| `name` | `VARCHAR(255)` | Not Null | Họ và tên |
| `phone` | `VARCHAR(20)` | Nullable | Số điện thoại liên hệ |
| `role` | `VARCHAR(50)` | Default: `'user'` | Vai trò: `user` hoặc `admin` |
| `status` | `VARCHAR(50)` | Default: `'active'` | Trạng thái: `active` hoặc `blocked` |
| `created_at` | `DATETIME` | Default: `CURRENT_TIMESTAMP` | Ngày tạo |
| `updated_at` | `DATETIME` | Default: `CURRENT_TIMESTAMP` | Ngày cập nhật |

#### Bảng `categories`
| Cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | Primary Key, Auto Increment | Mã danh mục |
| `name` | `VARCHAR(255)` | Not Null | Tên danh mục (ví dụ: Tour biển, Tour leo núi) |
| `slug` | `VARCHAR(255)` | Unique, Not Null | URL thân thiện |
| `description`| `TEXT` | Nullable | Mô tả danh mục |
| `created_at` | `DATETIME` | Default: `CURRENT_TIMESTAMP` | Ngày tạo |
| `updated_at` | `DATETIME` | Default: `CURRENT_TIMESTAMP` | Ngày cập nhật |

#### Bảng `tours`
| Cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | Primary Key, Auto Increment | Mã tour |
| `category_id`| `INT` | FK $\to$ `categories(id)` ON DELETE SET NULL | Danh mục của tour |
| `title` | `VARCHAR(255)` | Not Null | Tiêu đề tour |
| `slug` | `VARCHAR(255)` | Unique, Not Null | Slug nhận diện tour |
| `description`| `TEXT` | Not Null | Giới thiệu ngắn về tour |
| `itinerary` | `TEXT` | Not Null | Lịch trình chi tiết từng ngày |
| `price` | `DECIMAL(12,2)`| Not Null | Giá vé cho 1 người |
| `max_participants` | `INT` | Default: 20 | Số lượng khách tối đa |
| `departure_location` | `VARCHAR(255)` | Not Null | Điểm đón / khởi hành |
| `start_date` | `DATETIME` | Not Null | Ngày bắt đầu tour |
| `end_date` | `DATETIME` | Not Null | Ngày kết thúc tour |
| `status` | `VARCHAR(50)` | Default: `'published'` | `draft`, `published`, `closed` |
| `created_at` | `DATETIME` | Default: `CURRENT_TIMESTAMP` | Ngày tạo |
| `updated_at` | `DATETIME` | Default: `CURRENT_TIMESTAMP` | Ngày cập nhật |

#### Bảng `bookings`
| Cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | Primary Key, Auto Increment | Mã đơn đặt |
| `user_id` | `INT` | FK $\to$ `users(id)` ON DELETE CASCADE | Người đặt tour |
| `tour_id` | `INT` | FK $\to$ `tours(id)` ON DELETE CASCADE | Tour được đặt |
| `num_people` | `INT` | Not Null, Min: 1 | Số lượng khách đăng ký |
| `total_price`| `DECIMAL(12,2)`| Not Null | Tổng tiền = `price * num_people` |
| `status` | `VARCHAR(50)` | Default: `'pending'` | `pending`, `approved`, `rejected`, `cancelled` |
| `note` | `TEXT` | Nullable | Ghi chú đặc biệt từ khách |
| `created_at` | `DATETIME` | Default: `CURRENT_TIMESTAMP` | Ngày đặt |
| `updated_at` | `DATETIME` | Default: `CURRENT_TIMESTAMP` | Ngày cập nhật |

#### Bảng `reviews`
| Cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INT` | Primary Key, Auto Increment | Mã đánh giá |
| `user_id` | `INT` | FK $\to$ `users(id)` ON DELETE CASCADE | Người đánh giá |
| `tour_id` | `INT` | FK $\to$ `tours(id)` ON DELETE CASCADE | Tour được đánh giá |
| `rating` | `TINYINT` | Check 1..5 | Điểm đánh giá (1 đến 5 sao) |
| `comment` | `TEXT` | Not Null | Bình luận, cảm nhận |
| `created_at` | `DATETIME` | Default: `CURRENT_TIMESTAMP` | Ngày đánh giá |
| `updated_at` | `DATETIME` | Default: `CURRENT_TIMESTAMP` | Ngày cập nhật |
*(Chỉ mục Unique trên `[user_id, tour_id]` để mỗi khách đánh giá tối đa 1 lần/tour)*

#### Bảng `attachments` (Mô hình Đa hình - Polymorphic)
| Cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | Primary Key (UUID) | Mã tệp tin |
| `attachable_type` | `VARCHAR(100)` | Not Null | `'User'` hoặc `'Tour'` |
| `attachable_id` | `INT` | Not Null | ID thực thể cha |
| `url` | `VARCHAR(500)` | Not Null | Đường dẫn tĩnh hoặc URL Cloudinary |
| `file_name` | `VARCHAR(255)` | Not Null | Tên file gốc |
| `file_type` | `VARCHAR(100)` | Not Null | Mime-type (`image/jpeg`, `image/png`...) |
| `file_size` | `INT` | Not Null | Kích thước file (bytes) |
| `created_at` | `DATETIME` | Default: `CURRENT_TIMESTAMP` | Ngày tải lên |

---

## 4. ĐẶC TẢ CHI TIẾT CÁC API ENDPOINTS

### 4.1. Module Xác thực & Tài khoản (`/api/auth`)

#### `POST /api/auth/register`
- **Quyền:** Guest
- **Body:**
```json
{
  "email": "user@example.com",
  "password": "Password123!",
  "name": "Nguyễn Văn A",
  "phone": "0987654321"
}
```
- **Response 201 (Created):**
```json
{
  "id": 1,
  "email": "user@example.com",
  "name": "Nguyễn Văn A",
  "phone": "0987654321",
  "role": "user",
  "createdAt": "2026-11-23T12:00:00.000Z"
}
```
- **Lỗi:** 400 (Dữ liệu sai định dạng), 409 (Email đã tồn tại).

#### `POST /api/auth/login`
- **Quyền:** Guest
- **Body:**
```json
{
  "email": "user@example.com",
  "password": "Password123!"
}
```
- **Response 200 (OK):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "name": "Nguyễn Văn A",
    "role": "user"
  }
}
```
- **Lỗi:** 401 (Email hoặc mật khẩu không chính xác; hoặc tài khoản bị khóa).

#### `POST /api/auth/logout`
- **Quyền:** Authenticated (User / Admin)
- **Header:** `Authorization: Bearer <token>`
- **Cơ chế:** Ghi nhận token hiện tại vào Redis Blacklist với thời gian hết hạn bằng `exp` của JWT.
- **Response 200 (OK):**
```json
{
  "message": "Đăng xuất thành công"
}
```

#### `GET /api/auth/profile`
- **Quyền:** Authenticated
- **Response 200 (OK):** Trả về thông tin chi tiết người dùng, bao gồm thông tin avatar (nếu có), ẩn hoàn toàn hash mật khẩu.

#### `PATCH /api/auth/profile`
- **Quyền:** Authenticated
- **Body:** `{ "name": "Nguyễn Văn A (Cập nhật)", "phone": "0912345678" }`
- **Response 200 (OK):** Thông tin người dùng sau khi cập nhật.

#### `POST /api/auth/avatar`
- **Quyền:** Authenticated
- **Content-Type:** `multipart/form-data` (file ảnh tối đa 5MB, định dạng png/jpg/jpeg/webp).
- **Response 200 (OK):** Trả về đối tượng attachment vừa lưu.

---

### 4.2. Module Danh mục Tour (`/api/categories`)

| Method | Endpoint | Quyền | Body / Query | Mô tả |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/categories` | All | `?page=1&limit=20` | Lấy danh sách danh mục kèm số tour |
| `POST` | `/api/categories` | Admin | `{ "name": "Tour Biển Đảo", "description": "Khám phá đảo..." }` | Tạo danh mục mới |
| `PATCH`| `/api/categories/:id`| Admin | `{ "name": "Tên mới", "description": "Mô tả mới" }` | Cập nhật danh mục |
| `DELETE`| `/api/categories/:id`| Admin | Param `id` | Xóa danh mục |

---

### 4.3. Module Tour Du Lịch (`/api/tours`)

#### `GET /api/tours` (Danh sách tour, Tìm kiếm & Lọc nâng cao)
- **Quyền:** All (Guest / User / Admin)
- **Query Params:**
  - `keyword`: Tìm kiếm từ khóa theo tiêu đề hoặc địa điểm khởi hành.
  - `categoryId`: Lọc theo ID danh mục.
  - `startDate`: Ngày bắt đầu từ ngày nào (`>= startDate`).
  - `endDate`: Ngày kết thúc trước ngày nào (`<= endDate`).
  - `minPrice`: Giá vé tối thiểu.
  - `maxPrice`: Giá vé tối đa.
  - `page`: Trang hiện tại (mặc định: 1).
  - `limit`: Số bản ghi mỗi trang (mặc định: 10).
- **Response 200 (OK):**
```json
{
  "data": [
    {
      "id": 1,
      "title": "Tour Khám Phá Vịnh Hạ Long 3N2Đ",
      "slug": "tour-kham-pha-vinh-ha-long-3n2d-a1b2c3d4",
      "description": "Tham quan vịnh Hạ Long kỳ quan thế giới...",
      "price": 2500000,
      "maxParticipants": 25,
      "departureLocation": "Hà Nội",
      "startDate": "2026-12-01T07:00:00.000Z",
      "endDate": "2026-12-03T18:00:00.000Z",
      "status": "published",
      "category": { "id": 1, "name": "Tour Biển Đảo" },
      "images": [ { "url": "/public/uploads/halong1.jpg" } ],
      "avgRating": 4.8,
      "reviewsCount": 15
    }
  ],
  "meta": {
    "total": 50,
    "page": 1,
    "limit": 10,
    "totalPages": 5
  }
}
```

#### `GET /api/tours/:slug` (Xem chi tiết Tour)
- **Quyền:** All
- **Param:** `slug` (hoặc `id`)
- **Response 200 (OK):** Toàn bộ thông tin tour, lịch trình (`itinerary`), album ảnh đầy đủ, điểm đánh giá trung bình.

#### `POST /api/tours` (Admin tạo tour mới)
- **Quyền:** Admin
- **Body:**
```json
{
  "title": "Tour Đà Nẵng - Hội An 4N3Đ",
  "categoryId": 1,
  "description": "Hành trình di sản miền Trung...",
  "itinerary": "Ngày 1: Đón bay Đà Nẵng...\nNgày 2: Bà Nà Hills...\nNgày 3: Phố cổ Hội An...",
  "price": 3800000,
  "maxParticipants": 30,
  "departureLocation": "TP. Hồ Chí Minh",
  "startDate": "2026-12-15T08:00:00.000Z",
  "endDate": "2026-12-18T18:00:00.000Z",
  "status": "published"
}
```

#### `PATCH /api/tours/:id` & `DELETE /api/tours/:id`
- **Quyền:** Admin

#### `POST /api/tours/:id/images` (Admin upload album ảnh tour)
- **Quyền:** Admin
- **Body:** `multipart/form-data` (`files` - hỗ trợ tối đa 5 ảnh/lần).

---

### 4.4. Module Đặt Tour (`/api/bookings`)

#### `POST /api/bookings` (User đặt tour)
- **Quyền:** User
- **Body:**
```json
{
  "tourId": 1,
  "numPeople": 2,
  "note": "Cần phòng hướng biển và đón tại sân bay"
}
```
- **Xử lý nghiệp vụ:**
  - Kiểm tra tour có tồn tại và đang ở trạng thái `published` không.
  - Kiểm tra ngày khởi hành của tour (`startDate` phải ở tương lai).
  - Kiểm tra số chỗ còn lại: Tổng khách đã duyệt (`approved`) + `numPeople` không vượt quá `maxParticipants`.
  - Tự động tính `totalPrice = tour.price * numPeople`.
  - Khởi tạo với status: `pending`.
- **Response 201 (Created):** Chi tiết đơn đặt tour.

#### `GET /api/bookings/my-bookings` (User xem lịch sử đặt tour)
- **Quyền:** User
- **Query:** `status`, `page`, `limit`
- **Response 200 (OK):** Danh sách các booking của chính user đang đăng nhập.

#### `PATCH /api/bookings/:id/cancel` (User tự hủy booking)
- **Quyền:** User (chính chủ sở hữu booking)
- **Điều kiện:** Booking chỉ được hủy khi `status == 'pending'`. Nếu đã `approved` hoặc `rejected` thì không được hủy trực tiếp (báo 400).
- **Response 200 (OK):**
```json
{
  "message": "Hủy yêu cầu đặt tour thành công",
  "booking": { "id": 1, "status": "cancelled" }
}
```

#### `GET /api/admin/bookings` (Admin quản lý toàn bộ yêu cầu đặt tour)
- **Quyền:** Admin
- **Query:** `status`, `tourId`, `searchUser`, `page`, `limit`.

#### `PATCH /api/admin/bookings/:id/status` (Admin phê duyệt / từ chối)
- **Quyền:** Admin
- **Body:**
```json
{
  "status": "approved",
  "reason": "Đã nhận tiền cọc thành công"
}
```
- **Xử lý ngầm (System Background Job):**
  - Cập nhật trạng thái booking thành `approved` hoặc `rejected`.
  - Thêm một job vào **Bull Queue** (`mail-queue`).
  - Worker xử lý gửi email HTML cho khách hàng:
    - Nếu `approved`: Gửi email xác nhận đặt tour thành công, đính kèm thông tin lịch trình, điểm khởi hành, số người, tổng tiền.
    - Nếu `rejected`: Gửi email thông báo lý do không thể duyệt (ví dụ: hết chỗ, trùng lịch).

---

### 4.5. Module Đánh giá (`/api/tours/:slug/reviews`)

#### `GET /api/tours/:slug/reviews`
- **Quyền:** All
- **Response 200 (OK):** Danh sách review của tour (kèm tên tác giả, avatar, điểm sao, ngày đánh giá).

#### `POST /api/tours/:slug/reviews`
- **Quyền:** User
- **Body:**
```json
{
  "rating": 5,
  "comment": "Hướng dẫn viên nhiệt tình, cảnh đẹp, đồ ăn ngon!"
}
```
- **Điều kiện nghiệp vụ:** Khách hàng phải có ít nhất 1 đơn đặt tour thành công (`status == 'approved'`) đối với tour này thì mới được quyền đánh giá. Mỗi khách chỉ được đánh giá 1 lần (hoặc cập nhật đánh giá cũ).

#### `DELETE /api/reviews/:id`
- **Quyền:** Admin hoặc Tác giả của review đó.

---

### 4.6. Module Quản trị Người dùng (`/api/admin/users`)

| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/admin/users` | Admin | Danh sách người dùng hệ thống (`?search=&role=&status=&page=&limit=`) |
| `PATCH`| `/api/admin/users/:id/status` | Admin | Khóa / Mở khóa tài khoản (`{ "status": "blocked" \| "active" }`) |

---

## 5. YÊU CẦU KỸ THUẬT & PHI CHỨC NĂNG

1. **Hiệu năng & Tối ưu truy vấn (Chống N+1 Query):**
   - Áp dụng triệt để bài học từ Tutorials: Khi lấy danh sách Tour hoặc Review, không query `category`, `author`, `images` lặp trong vòng for loop.
   - Sử dụng `leftJoinAndSelect` hoặc Batch Query bằng toán tử `In(...)` và gom avatar/image qua Map/Set trong bộ nhớ $O(1)$.
2. **Bảo mật & Phân quyền (Security & Authorization):**
   - Mật khẩu mã hóa 1 chiều với `bcryptjs` (salt rounds: 10).
   - JWT Access Token đi kèm cơ chế Redis Blacklist khi đăng xuất.
   - Guard phân quyền theo vai trò (`RolesGuard` kết hợp decorator `@Roles('admin')`).
   - Sử dụng `ClassSerializerInterceptor` và `plainToInstance(..., { excludeExtraneousValues: true })` để tuyệt đối không lộ hash password ra API response.
3. **Validation & Exception Handling:**
   - Sử dụng `class-validator` và `ValidationPipe` toàn cục (`whitelist: true`, `transform: true`).
   - Xử lý lỗi tập trung, trả về format chuẩn JSON: `{ statusCode, message, error }`.
4. **Xử lý Tệp tin (Uploads):**
   - Sử dụng `Multer` cấu hình whitelist chỉ cho phép định dạng ảnh hợp lệ: `image/jpeg`, `image/png`, `image/webp`. Giới hạn dung lượng tối đa 5MB.
   - Đường dẫn ảnh được phục vụ an toàn qua `ServeStaticModule`.
5. **Tiến trình chạy ngầm & Email Queue:**
   - Tích hợp `@nestjs/bull` và Redis.
   - Mail template định dạng HTML đẹp mắt, thông báo chi tiết khi booking được duyệt hoặc từ chối.
6. **Đa ngôn ngữ (i18n):**
   - Hỗ trợ tiếng Việt (`vi`) và tiếng Anh (`en`) qua `nestjs-i18n`.
7. **Tài liệu API (Swagger):**
   - Đầy đủ `@ApiTags`, `@ApiOperation`, `@ApiResponse`, `@ApiBearerAuth` tại tất cả endpoints để kiểm thử trực quan trên giao diện `/api/docs`.
8. **Kiểm thử (Testing):**
   - Tối thiểu 80% độ phủ cho các Service nghiệp vụ quan trọng (Tour, Booking, Review).
   - E2E tests bao phủ toàn bộ luồng Auth, Đặt tour, Phê duyệt và Phân quyền Admin.

---

## 6. KẾ HOẠCH TRIỂN KHAI CHI TIẾT 10 NGÀY

```mermaid
flowchart TD
    D1["Day 1: Khởi tạo Project & Database Entities/Migrations"] --> D2["Day 2: Authentication, RBAC Guard & i18n"]
    D2 --> D3["Day 3: CRUD Danh mục & Tour (Admin)"]
    D3 --> D4["Day 4: Tìm kiếm, Lọc Tour theo ngày & giá (Guest/User)"]
    D4 --> D5["Day 5: Upload Avatar & Album ảnh Tour (Multer)"]
    D5 --> D6["Day 6: Quy trình Đặt Tour & User tự hủy Booking"]
    D6 --> D7["Day 7: Admin duyệt Booking & Gửi Email ngầm (Bull Queue + Redis)"]
    D7 --> D8["Day 8: Hệ thống Đánh giá Review & Tính điểm trung bình"]
    D8 --> D9["Day 9: Quản trị User, Seeder dữ liệu mẫu & Swagger Docs"]
    D9 --> D10["Day 10: Unit/E2E Tests, Tối ưu Code & Review tổng kết"]
```

- **Day 1:** Khởi tạo cấu trúc dự án NestJS trong thư mục `tour-booking`, cấu hình kết nối TypeORM MySQL, thiết kế toàn bộ Entities và file Migration 1.
- **Day 2:** Hoàn thiện Auth Module (Đăng ký, Đăng nhập, Đăng xuất với Redis Blacklist), `JwtAuthGuard`, `RolesGuard` (`admin` / `user`), cấu hình `i18n`.
- **Day 3:** Xây dựng Module Danh mục (Category) và Module Tour cơ bản dành cho Admin (CRUD tour, tạo slug tự động, validate DTO).
- **Day 4:** Xây dựng các API xem và tìm kiếm Tour dành cho Khách/User: lọc theo khoảng ngày đi/về, khoảng giá, từ khóa, sắp xếp và phân trang.
- **Day 5:** Xây dựng tính năng upload file an toàn: upload avatar cho người dùng và upload album nhiều ảnh cho tour.
- **Day 6:** Triển khai Booking Module: User gửi yêu cầu đặt tour, kiểm tra số chỗ còn trống, tính tổng tiền, User tự hủy booking khi còn `pending`.
- **Day 7:** Admin phê duyệt/từ chối booking. Tích hợp `@nestjs/bull` với Redis để gửi email HTML tự động khi trạng thái booking thay đổi.
- **Day 8:** Triển khai Review Module: Khách đã đi tour được đánh giá và viết nhận xét (1-5 sao). Tối ưu truy vấn tránh N+1 khi hiển thị review.
- **Day 9:** Quản lý User (Admin khóa/mở tài khoản), hoàn thiện tài liệu Swagger UI, viết script Seeder tạo tài khoản admin và dữ liệu tour mẫu.
- **Day 10:** Viết bộ kiểm thử Unit tests và E2E tests, chạy linter, format Prettier, tổng duyệt toàn bộ dự án sẵn sàng cho buổi meeting review.
