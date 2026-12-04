# Tour Booking System — Nhóm 2 (Naitei 16)

Hệ thống Backend REST API đặt tour du lịch trực tuyến hỗ trợ **đa lịch khởi hành (`TourSchedule`)**, **đặt cọc 30%**, **thanh toán nhiều đợt**, **chính sách hủy & hoàn tiền (`Refund`)**, **mã giảm giá (`Voucher`)**, **Redis Cache/Blacklist** và **Bull Queue gửi email nền**.

## 📚 Tài liệu Milestone 1 & Quản lý dự án
- **GitHub Project (Board 5 cột):** [awesome-academy/projects/100](https://github.com/orgs/awesome-academy/projects/100)
- **Tài liệu Yêu cầu & Thiết kế:** Xem tại [docs/README.md](docs/README.md) (chứa link Google Sheets 8.1 Requirement & 8.2 Thiết kế 5 Tabs).

## 🚀 Hướng dẫn cài đặt cho thành viên nhóm

### 1. Clone repo & tạo file `.env`
```bash
git clone https://github.com/awesome-academy/nodejs-naitei16_tour-booking-system.git
cd nodejs-naitei16_tour-booking-system
cp .env.example .env
npm install
```

### 2. Chạy Database (MySQL), Redis, Migration & Seed dữ liệu mẫu
```bash
docker compose up -d mysql redis
npm run migration:run
npm run seed
```
*(Tài khoản mẫu sau khi seed — mật khẩu chung `Password123!`: Admin `admin@tourbooking.local`, User `user@tourbooking.local`)*

### 3. Chạy ứng dụng & kiểm thử
```bash
npm run start:dev   # Swagger UI: http://localhost:3000/api/docs
npm run lint        # Kiểm tra Prettier + TypeScript
npm run build       # Build production
npm run test        # Chạy Unit tests
```

## 🌿 Quy trình Git cho nhóm 4 thành viên
1. **Thành viên (TV2, TV3, TV4):** Không push trực tiếp lên `master`. Tạo nhánh mới cho mỗi task từ `master` mới nhất:
   ```bash
   git pull --rebase origin master
   git checkout -b feat/<issue-id>-<ten-ngan>
   ```
2. Mở Pull Request vào nhánh `master` (gắn `Closes #<issue-id>` và Project #100), đảm bảo GitHub Actions CI xanh.
3. **Nhóm trưởng (Leader — TV1):** Kiểm tra code (review PR), xác nhận CI pass và trực tiếp duyệt/merge code lên nhánh `master`.
