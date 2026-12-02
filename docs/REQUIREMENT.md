# TÀI LIỆU YÊU CẦU DỰ ÁN & ĐẶC TẢ NGHIỆP VỤ (MOCK PROJECT REQUIREMENT — NHÓM 2)
## Đề tài: Hệ thống Đặt Tour Du Lịch, Đặt Cọc & Thanh Toán (Tour Booking System)
- **Quy mô nhóm:** 4 thành viên (Thực tập Mock Project)
- **Framework backend:** NestJS (TypeScript)
- **Database:** MySQL / PostgreSQL (TypeORM)
- **Cache & Queue:** Redis, Bull Queue
- **Tài liệu API:** Swagger / OpenAPI (`/api/docs`)
- **Tổng ngân sách triển khai:** 168 giờ dev (Milestone 2: 90 giờ, Milestone 3: 78 giờ)
- **File Excel chuẩn bàn giao:** [8.1_File_Requirement_Tour_Booking.xlsx](8.1_File_Requirement_Tour_Booking.xlsx)

---

## 1. TỔNG QUAN HỆ THỐNG
Hệ thống phục vụ hoạt động tìm kiếm, đặt chỗ, **đặt cọc 30%** và **thanh toán 100%** tour du lịch trực tuyến cho doanh nghiệp lữ hành.
- Mỗi tour du lịch có nhiều **đợt khởi hành (`TourSchedule`)** với ngày đi/về, giá bán và giới hạn số chỗ độc lập.
- Khách hàng tra cứu tour, đặt chỗ kèm **mã giảm giá (`Voucher`)**, lựa chọn **đặt cọc 30% (`DEPOSIT`)** hoặc **thanh toán toàn bộ 100% (`FULL`)**, theo dõi lịch sử giao dịch, hoàn tất thanh toán phần còn lại (**70%**) trước ngày khởi hành, hủy đơn theo **chính sách hoàn tiền** theo mốc thời gian và viết đánh giá sau chuyến đi.
- Quản trị viên quản lý danh mục, tour, lịch khởi hành, mã giảm giá, xác nhận giao dịch đặt cọc/thanh toán, duyệt hoàn tiền, xác nhận hoàn tất chuyến đi, kiểm duyệt đánh giá và xem thống kê doanh thu/công nợ cọc.
- Hệ thống tích hợp **Bull Queue + Redis** gửi email tự động và tự động nhả chỗ khi đơn quá hạn giữ chỗ 24 giờ.

---

## 2. TÁC NHÂN VÀ PHẠM VI

| Tác nhân | Mô tả |
| :--- | :--- |
| **Guest** | Khách vãng lai chưa có tài khoản. Tra cứu danh mục, tìm kiếm/lọc tour và các đợt khởi hành còn chỗ, xem chi tiết lịch trình, xem đánh giá đã duyệt, đăng ký và kích hoạt tài khoản. |
| **User** | Khách hàng đã kích hoạt tài khoản. Đăng nhập/đăng xuất, quản lý hồ sơ và avatar, lưu tour yêu thích, tạo đơn đặt tour (áp dụng voucher), thực hiện đặt cọc 30% hoặc thanh toán 100%, thanh toán phần còn lại, hủy đơn theo chính sách hoàn tiền, đánh giá tour sau khi hoàn thành. |
| **Admin** | Quản trị viên hệ thống. Quản lý tài khoản người dùng (khóa/mở khóa), CRUD danh mục, tour, album ảnh, lịch khởi hành và mã giảm giá; quản lý đơn đặt tour, xác nhận thanh toán/đặt cọc, xử lý hoàn tiền, hoàn tất chuyến đi, kiểm duyệt đánh giá và xem thống kê doanh thu/công nợ. |

> **Ngoài phạm vi:** Giao diện người dùng (Frontend Web/Mobile); Kết nối cổng thanh toán tiền thật (dùng luồng chuyển khoản xác nhận thủ công + Mock Payment Gateway mô phỏng webhook chuẩn thực tế có HMAC & Idempotency); Đăng nhập OAuth bên thứ ba; Chat thời gian thực.

---

## 3. LUỒNG NGHIỆP VỤ CHÍNH & VÒNG ĐỜI TRẠNG THÁI

1. **Bước 1:** Khách tra cứu tour theo danh mục, địa điểm, khoảng giá, ngày khởi hành và xem số chỗ còn trống của từng đợt khởi hành (`TourSchedule`).
2. **Bước 2:** Khách tạo đơn đặt tour cho 1 đợt khởi hành, nhập số người (1–10), chọn hình thức thanh toán (`DEPOSIT` 30% hoặc `FULL` 100%) và áp dụng `Voucher` (nếu có). Hệ thống khóa dòng `FOR UPDATE`, tạm giữ chỗ trong **24 giờ** và ghi đơn ở `PENDING_PAYMENT`.
3. **Bước 3:** Khách thực hiện giao dịch đặt cọc (30%) hoặc thanh toán 100% (upload ảnh minh chứng chuyển khoản hoặc gọi Mock Payment Gateway). Admin xác nhận (hoặc webhook tự xác nhận): đơn chuyển sang `DEPOSITED` (đã cọc 30%) hoặc `PAID` (đã thanh toán đủ 100%).
4. **Bước 4:** Với đơn `DEPOSITED`, khách phải thanh toán nốt **70% còn lại (`FINAL_PAYMENT`)** trước ngày khởi hành tối thiểu 3 ngày. Đủ 100% đơn chuyển `PAID` và hệ thống gửi email vé qua Bull Queue.
5. **Bước 5:** Nếu quá hạn giữ chỗ 24 giờ (`hold_expires_at`) mà chưa cọc/thanh toán, tác vụ nền tự động chuyển đơn sang `EXPIRED` và hoàn trả số chỗ về `TourSchedule`.
6. **Bước 6:** Khách hủy đơn trước ngày khởi hành: tự động hoàn chỗ về `TourSchedule` và tính tiền hoàn theo chính sách (80% / 50% / 0%), tạo giao dịch `REFUND` chờ Admin xác nhận.
7. **Bước 7:** Sau ngày về (`end_date`), Admin chuyển các đơn `PAID` sang `COMPLETED`. Khách hàng viết đánh giá 1–5 sao; Admin kiểm duyệt (`APPROVED` / `HIDDEN`).

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT: Tạo đơn (giữ chỗ 24h)
    PENDING_PAYMENT --> DEPOSITED: Xác nhận đặt cọc 30%
    PENDING_PAYMENT --> PAID: Xác nhận thanh toán 100%
    PENDING_PAYMENT --> EXPIRED: Quá hạn 24h (tự động nhả chỗ)
    PENDING_PAYMENT --> CANCELLED: Khách hủy (hoàn 0đ, nhả chỗ)

    DEPOSITED --> PAID: Xác nhận thanh toán 70% còn lại (trước ngày đi >= 3 ngày)
    DEPOSITED --> CANCELLED: Hủy (nhả chỗ + sinh REFUND theo chính sách)

    PAID --> COMPLETED: Admin xác nhận hoàn thành chuyến đi
    PAID --> CANCELLED: Hủy trước ngày đi (nhả chỗ + sinh REFUND theo chính sách)

    COMPLETED --> [*]: Mở quyền viết Review
```

---

## 4. QUY TẮC NGHIỆP VỤ (QT1 – QT8)

| Mã | Nội dung quy tắc |
| :---: | :--- |
| **QT1** | **Chống Overbooking:** Tổng số người của các đơn ở trạng thái `PENDING_PAYMENT`, `DEPOSITED`, `PAID` trong 1 `TourSchedule` không vượt quá `max_participants`. Kiểm tra và cập nhật `booked_count` trong Transaction dùng khóa dòng (`SELECT ... FOR UPDATE`). |
| **QT2** | **Điều kiện đặt tour & Giữ chỗ:** Số khách từ 1 đến 10 người và $\le$ chỗ trống. Chỉ đặt đợt có `status = OPEN` và `start_date` cách hiện tại tối thiểu 24 giờ. Hạn giữ chỗ (`hold_expires_at`) là 24 giờ kể từ lúc tạo đơn. |
| **QT3** | **Đặt cọc & Thanh toán:** Tiền đặt cọc bắt buộc bằng **30%** tổng tiền sau giảm giá (`deposit_amount = ROUND(total_amount * 0.3)`). Đơn `DEPOSITED` phải đóng nốt 70% trước ngày khởi hành tối thiểu 3 ngày. Tổng `paid_amount` không được vượt `total_amount`. |
| **QT4** | **Chính sách Hủy & Hoàn tiền:** Chỉ được hủy trước ngày khởi hành. Hủy khi `PENDING_PAYMENT`: hoàn 0đ; hủy trước $\ge 7$ ngày: hoàn **80%** số tiền đã đóng; hủy trước 3–6 ngày: hoàn **50%**; hủy $< 3$ ngày: hoàn **0%**. Không hủy được đơn `COMPLETED` hoặc đã khởi hành. |
| **QT5** | **Mã giảm giá (Voucher):** Chỉ áp dụng khi `ACTIVE`, trong hạn `[start_at, end_at]`, đạt `min_order_amount` và `used_count < usage_limit`. Tăng `used_count` trong cùng Transaction tạo booking. |
| **QT6** | **Đánh giá (Review):** Chỉ khách có đơn `COMPLETED` cho tour đó mới được đánh giá. Mỗi khách đánh giá 1 tour tối đa 1 lần (1–5 sao). Mặc định trạng thái `PENDING` chờ Admin duyệt. |
| **QT7** | **Ràng buộc xóa tài nguyên:** Không xóa danh mục khi còn tour; không xóa tour hoặc lịch khởi hành khi còn đơn `PENDING_PAYMENT`, `DEPOSITED` hoặc `PAID`. |
| **QT8** | **Tài khoản & Phiên:** Tài khoản `INACTIVE` hoặc `LOCKED` không được đăng nhập, đặt tour, thanh toán hay đánh giá. Logout đưa Access Token vào Redis Blacklist và thu hồi Refresh Token. |

---

## 5. TỔNG HỢP CHỨC NĂNG (40 CHỨC NĂNG: 30 CƠ BẢN + 10 NÂNG CAO)
- **Guest (`G01–G05`):** Đăng ký, Kích hoạt tài khoản, Xem danh mục, Tìm kiếm/lọc tour, Xem chi tiết tour & lịch khởi hành.
- **User (`U01–U13`):** Đăng nhập, Đăng xuất/Refresh token, Hồ sơ cá nhân, Đổi mật khẩu, Tour yêu thích (Wishlist), Kiểm tra Voucher, Tạo Booking (khóa dòng), Xem lịch sử Booking, Tạo yêu cầu Đặt cọc / Thanh toán, Xem lịch sử giao dịch, Hủy đơn & tính hoàn tiền, Viết Review, Upload Avatar.
- **Admin (`A01–A12`):** Quản lý Users, Khóa/mở khóa tài khoản, CRUD Danh mục, CRUD Tour, CRUD Lịch khởi hành, CRUD Voucher, Xem tất cả Booking, Xác nhận Đặt cọc / Thanh toán, Từ chối thanh toán / Hủy đơn quá hạn, Xác nhận Hoàn tiền (Refund), Xác nhận hoàn thành chuyến đi, Kiểm duyệt Review.
- **Nâng cao (`N01–N10`):** Upload/xóa album ảnh tour, Bull Queue gửi email nền, Tự động hủy đơn quá hạn giữ chỗ 24h, Mock Payment Webhook (HMAC + Idempotency), Redis Caching danh sách tour, Thống kê doanh thu & công nợ cọc & tỷ lệ lấp đầy, Logging Interceptor + Correlation ID + Rate Limit, Custom Decorator & Guard, Health Check & Graceful Shutdown, Unit Test & E2E Test bao phủ QT1–QT8.

*(Xem bảng chi tiết 40 chức năng, 11 thực thể dữ liệu và tiêu chí nghiệm thu tại [8.1_File_Requirement_Tour_Booking.xlsx](8.1_File_Requirement_Tour_Booking.xlsx)).*
