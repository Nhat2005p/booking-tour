# Tour Booking System (Hệ thống Đặt Tour Du Lịch)

Dự án Hệ thống Đặt Tour Du Lịch trực tuyến được phát triển trên nền tảng **NestJS**, **TypeScript**, **MySQL / MariaDB (TypeORM)**, **Redis** & **Bull Queue**.

## 📚 Tài liệu dự án

1. [Tài liệu Yêu cầu & Đặc tả API (REQUIREMENT.md)](REQUIREMENT.md): Mô tả nghiệp vụ, Ma trận phân quyền, Sơ đồ cơ sở dữ liệu ERD, Chi tiết các Endpoints API và Kế hoạch 10 ngày.
2. [Tài liệu Thiết kế Hệ thống (DESIGN.md)](DESIGN.md): Kiến trúc hệ thống tổng thể, Cấu trúc thư mục NestJS, Biểu đồ Sequence các luồng quan trọng (JWT Blacklist, Booking concurrency, Background Bull Queue gửi email, Review logic), Chiến lược Caching và Bảo mật.
