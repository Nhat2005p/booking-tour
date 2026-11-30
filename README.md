# Tour Booking System (Hệ thống Đặt Tour Du Lịch)

Dự án Hệ thống Đặt Tour Du Lịch trực tuyến được phát triển trên nền tảng **NestJS**, **TypeScript**, **MySQL / MariaDB (TypeORM)**, **Redis** & **Bull Queue**.

## 📚 Tài liệu dự án

1. **[Tài liệu Yêu cầu & Đặc tả API (REQUIREMENT.md)](REQUIREMENT.md)**: Mô tả nghiệp vụ, Ma trận phân quyền, Sơ đồ cơ sở dữ liệu ERD, Chi tiết các Endpoints API và Kế hoạch 10 ngày.
2. **[Tài liệu Thiết kế Hệ thống (DESIGN.md)](DESIGN.md)**: Kiến trúc hệ thống tổng thể, Cấu trúc thư mục NestJS chuẩn, Biểu đồ Sequence các luồng trọng yếu (JWT Blacklist, Booking concurrency lock, Background Bull Queue gửi mail ngầm, Review validation), Chiến lược Caching và Bảo mật.
3. **[Bảng tính Yêu cầu & Hạng mục bàn giao (Nhom2_MockProject_NodeJS_Tour-booking.xlsx)](Nhom2_MockProject_NodeJS_Tour-booking.xlsx)**: Định dạng bảng tính chuẩn theo mẫu Mock Project gồm 8 phần chi tiết (Mục 8.1 File requirement & Mục 8.2 Tài liệu thiết kế).
