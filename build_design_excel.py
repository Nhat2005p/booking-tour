import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

wb = openpyxl.Workbook()

# Common Styles (Times New Roman 11pt, Navy Section Headers, Gray Table Headers)
font_title = Font(name="Times New Roman", size=13, bold=True, color="1F3864")
font_subtitle = Font(name="Times New Roman", size=10, italic=True, color="444444")
font_section = Font(name="Times New Roman", size=11, bold=True, color="FFFFFF")
font_header = Font(name="Times New Roman", size=11, bold=True, color="000000")
font_regular = Font(name="Times New Roman", size=11, bold=False, color="000000")
font_bold = Font(name="Times New Roman", size=11, bold=True, color="000000")

fill_section = PatternFill(start_color="1F3864", end_color="1F3864", fill_type="solid")
fill_header = PatternFill(start_color="D9D9D9", end_color="D9D9D9", fill_type="solid")
fill_highlight = PatternFill(start_color="E2EFDA", end_color="E2EFDA", fill_type="solid")
fill_m3 = PatternFill(start_color="FBF4E6", end_color="FBF4E6", fill_type="solid")

thin = Side(border_style="thin", color="000000")
border = Border(left=thin, right=thin, top=thin, bottom=thin)

align_left = Alignment(horizontal="left", vertical="center", wrap_text=True)
align_center = Alignment(horizontal="center", vertical="center", wrap_text=True)

def write_section(ws, row_idx, title, num_cols):
    for c in range(1, num_cols + 1):
        cell = ws.cell(row=row_idx, column=c, value=title if c == 1 else "")
        cell.font = font_section
        cell.fill = fill_section
        cell.alignment = align_left
        cell.border = border
    ws.merge_cells(start_row=row_idx, start_column=1, end_row=row_idx, end_column=num_cols)
    ws.row_dimensions[row_idx].height = 24

def write_row(ws, row_idx, values, num_cols, font=font_regular, fill=None, center_cols=None, height=None):
    center_cols = center_cols or []
    for c in range(1, num_cols + 1):
        val = values[c - 1] if c - 1 < len(values) else ""
        cell = ws.cell(row=row_idx, column=c, value=val)
        cell.font = font
        if fill:
            cell.fill = fill
        cell.alignment = align_center if c in center_cols else align_left
        cell.border = border
    if height:
        ws.row_dimensions[row_idx].height = height

# ==============================================================================
# TAB 0: 0. Hướng dẫn
# ==============================================================================
ws0 = wb.active
ws0.title = "0. Hướng dẫn"

ws0.cell(1, 1, "BIỂU MẪU MILESTONE 1 — HỌC PHẦN MOCK PROJECT (TECH STACK NODE.JS)").font = font_title
ws0.merge_cells("A1:D1")
ws0.row_dimensions[1].height = 28

r = 4
write_section(ws0, r, "1. Mục đích và cách dùng", 4); r += 1
guides = [
    "• Đây là toàn bộ tài liệu thiết kế (output Milestone 1) của Nhóm 2 — Đề tài: Hệ thống Đặt Tour Du Lịch, Đặt Cọc & Thanh Toán (Tour Booking System).",
    "• Link bản đã điền được ghi vào file README.md trong repository GitHub: https://github.com/Nhat2005p/booking-tour",
    "• Trainer review bốn tab (Tab 1 → Tab 4) để chấm KPI 1 (Requirements definition and analysis) và KPI 2 (Software Design).",
    "• Mọi mã chức năng (G01–G05, U01–U13, A01–A12, N01–N10) và mã quy tắc (QT1–QT8) bám sát 100% file 8.1_File_Requirement_Tour_Booking.xlsx.",
    "• Biểu mẫu này thống nhất kiến trúc API, mô hình dữ liệu 11 bảng, quy tắc đặt cọc/thanh toán/hoàn tiền và kế hoạch chia task 168 giờ cho 4 thành viên trước khi bước vào Milestone 2."
]
for g in guides:
    write_row(ws0, r, [g], 4, height=26)
    ws0.merge_cells(start_row=r, start_column=1, end_row=r, end_column=4)
    r += 1

r += 1
write_section(ws0, r, "2. Cấu trúc 4 Tab thiết kế phục vụ chấm KPI", 4); r += 1
write_row(ws0, r, ["Tab", "Nội dung chính", "Phục vụ KPI", "Trạng thái"], 4, font=font_header, fill=fill_header, center_cols=[1, 2, 3, 4], height=24); r += 1
tabs_info = [
    ("1. Phân tích yêu cầu", "Thông tin nhóm 4 người, làm rõ phạm vi & điểm chưa rõ, cách hiện thực 8 quy tắc nghiệp vụ (QT1–QT8), vòng đời trạng thái Booking/Payment/Schedule", "KPI 1", "Đã hoàn thành"),
    ("2. Tài liệu API", "Quy ước chung (/api/v1), 28 mã lỗi nghiệp vụ và danh sách 44 endpoint đầy đủ đường dẫn, vai trò, dữ liệu vào, mã trả về", "KPI 2", "Đã hoàn thành"),
    ("3. Thiết kế CSDL", "11 bảng dữ liệu chi tiết từng cột, ràng buộc, chỉ mục, khóa ngoại (ON DELETE) và 6 quyết định thiết kế cốt lõi", "KPI 2", "Đã hoàn thành"),
    ("4. Break tasks", "Đối chiếu ngân sách 168 giờ (M2: 90h, M3: 78h) và 52 task (<= 4h/task) phân công đồng đều cho 4 thành viên (TV1–TV4)", "KPI 1", "Đã hoàn thành")
]
for ti in tabs_info:
    write_row(ws0, r, list(ti), 4, center_cols=[3, 4], height=34); r += 1

r += 1
write_section(ws0, r, "3. Checklist trước khi nộp", 4); r += 1
checks = [
    "☑ Đã xóa toàn bộ hàng ví dụ nền vàng của đề mẫu.",
    "☑ Mục 1.2 đã ghi rõ cả các điểm đã chốt về nghiệp vụ Đặt cọc 30% / Thanh toán / Hoàn tiền lẫn hạng mục ngoài phạm vi.",
    "☑ Đủ 8 quy tắc QT1–QT8 ở mục 1.3, mỗi quy tắc có cách hiện thực kỹ thuật và test case vi phạm cụ thể.",
    "☑ Mục 2.1 đã bổ sung đầy đủ 28 mã lỗi nghiệp vụ chuẩn cho hệ thống Tour Booking & Payment.",
    "☑ Mục 3.1 khai báo đủ 11 bảng (bao gồm bảng nối user_favorites và bảng đa hình attachments), ghi rõ ON DELETE và chỉ mục.",
    "☑ Mục 3.2 có 6 quyết định thiết kế chuyên sâu giải thích rõ phương án thay thế và lý do chọn.",
    "☑ Tổng ước lượng Tab 4 khớp đúng 168 giờ (M2 = 90h, M3 = 78h) và 0 task vượt quá 4 giờ.",
    "☑ File đã được đồng bộ và gắn link trong README.md của repository GitHub."
]
for ch in checks:
    write_row(ws0, r, [ch], 4, fill=fill_highlight, height=24)
    ws0.merge_cells(start_row=r, start_column=1, end_row=r, end_column=4)
    r += 1

ws0.column_dimensions["A"].width = 24
ws0.column_dimensions["B"].width = 65
ws0.column_dimensions["C"].width = 18
ws0.column_dimensions["D"].width = 22

# ==============================================================================
# TAB 1: 1. Phân tích yêu cầu
# ==============================================================================
ws1 = wb.create_sheet("1. Phân tích yêu cầu")
ws1.cell(1, 1, "TAB 1 — PHÂN TÍCH YÊU CẦU (REQUIREMENTS ANALYSIS)").font = font_title
ws1.merge_cells("A1:E1")
ws1.cell(2, 1, "Tài liệu phân tích chi tiết các quyết định nghiệp vụ, cách hiện thực 8 quy tắc QT1–QT8 và vòng đời trạng thái của hệ thống Đặt Tour, Đặt Cọc & Thanh Toán.").font = font_subtitle
ws1.merge_cells("A2:E2")

r = 4
write_section(ws1, r, "1.1. Thông tin chung", 5); r += 1
write_row(ws1, r, ["Mục", "Nội dung"], 5, font=font_header, fill=fill_header, center_cols=[1, 2], height=24)
ws1.merge_cells(start_row=r, start_column=2, end_row=r, end_column=5); r += 1

gen_info = [
    ("Họ tên học viên (4 thành viên)", "Thành viên 1 (Leader / Auth & Base): [Điền họ tên TV1]\nThành viên 2 (Catalog, Tour & Uploads): [Điền họ tên TV2]\nThành viên 3 (Booking, Deposit & Payment): [Điền họ tên TV3]\nThành viên 4 (Review, Analytics, CI/CD & QA): [Điền họ tên TV4]"),
    ("Nhóm", "Nhóm 2"),
    ("Đề bài đã chọn", "Hệ thống Đặt Tour Du Lịch, Đặt Cọc & Thanh Toán (Tour Booking System)"),
    ("Trainer / Mentor phụ trách", "[Điền tên Trainer / Mentor]"),
    ("Ngày bắt đầu Milestone 1", "30/11/2026"),
    ("Ngày nộp Milestone 1", "01/12/2026"),
    ("Link Repository GitHub", "https://github.com/Nhat2005p/booking-tour"),
    ("Link File Requirement (8.1)", "https://github.com/Nhat2005p/booking-tour/blob/main/8.1_File_Requirement_Tour_Booking.xlsx")
]
for k, v in gen_info:
    write_row(ws1, r, [k, v], 5, font=font_regular, height=62 if "\n" in v else 24)
    ws1.cell(r, 1).font = font_bold
    ws1.merge_cells(start_row=r, start_column=2, end_row=r, end_column=5)
    r += 1

r += 1
write_section(ws1, r, "1.2. Làm rõ phạm vi và điểm chưa rõ", 5); r += 1
write_row(ws1, r, ["STT", "Hạng mục hoặc điểm chưa rõ", "Kết luận đã chốt", "Trạng thái xác nhận", "Ảnh hưởng tới thiết kế hệ thống"], 5, font=font_header, fill=fill_header, center_cols=[1, 2, 3, 4, 5], height=26); r += 1

clarifications = [
    ("1", "Tỷ lệ đặt cọc và thời hạn đóng phần còn lại?", "Đặt cọc cố định 30% tổng tiền sau giảm giá (làm tròn nguyên VND). Khách chọn cọc 30% phải thanh toán 70% còn lại trước ngày khởi hành tối thiểu 3 ngày.", "Đã chốt (QT3)", "Lưu cố định deposit_amount = ROUND(total_amount * 0.3) trên bảng bookings; PaymentService kiểm tra số tiền cọc khớp 30% và chặn thanh toán muộn."),
    ("2", "Cơ chế giữ chỗ khi khách mới tạo booking nhưng chưa chuyển tiền?", "Tạm giữ chỗ ngay khi tạo đơn (tăng booked_count) với thời hạn giữ chỗ hold_expires_at = created_at + 24 giờ. Quá 24h chưa cọc sẽ tự động chuyển EXPIRED và hoàn chỗ.", "Đã chốt (QT2, N03)", "Bổ sung cột hold_expires_at trên bookings và tạo Bull Delayed Job / Cron Job quét đơn quá hạn, hoàn trả booked_count trong Transaction."),
    ("3", "Tích hợp cổng thanh toán thật (VNPAY/Momo) hay mô phỏng?", "Ngoài phạm vi tích hợp tiền thật. Hệ thống hỗ trợ 2 luồng: (1) Chuyển khoản ngân hàng (khách gửi mã giao dịch + ảnh bill, Admin duyệt); (2) Mock Payment Gateway Webhook có chữ ký HMAC + Idempotency Key.", "Đã chốt (N04)", "Thiết kế bảng payments có payment_method (BANK_TRANSFER, CASH, MOCK_GATEWAY), transaction_ref, idempotency_key (UNIQUE) chống cộng tiền lặp."),
    ("4", "Chính sách hủy tour và hoàn tiền theo mốc thời gian?", "Hủy khi PENDING_PAYMENT: hoàn 0đ; hủy trước ngày đi >= 7 ngày: hoàn 80% số tiền đã đóng; trước 3–6 ngày: hoàn 50%; dưới 3 ngày: hoàn 0%. Không hủy khi đã khởi hành.", "Đã chốt (QT4)", "BookingService.cancel() tính refundAmount tự động theo (start_date - now), tạo bản ghi Payment(type=REFUND, status=PENDING) chờ Admin xác nhận hoàn."),
    ("5", "Một tour có nhiều ngày khởi hành khác nhau xử lý thế nào?", "Tách thực thể Tour (thông tin chung, lịch trình, ảnh) và TourSchedule (đợt khởi hành cụ thể có start_date, end_date, price, max_participants, booked_count).", "Đã chốt", "Booking gắn với tour_schedule_id thay vì tour_id. Giúp quản lý tồn kho chỗ trống chính xác theo từng đợt khởi hành và cho phép định giá mùa cao điểm."),
    ("6", "Xử lý đơn vị tiền tệ và múi giờ?", "Tiền tệ tính theo VND (lưu kiểu DECIMAL(12,2) hoặc BIGINT tránh sai số dấu phẩy động). Múi giờ lưu UTC (timestamptz) trong DB và chuẩn hóa ISO-8601 ở API.", "Đã chốt", "Tránh lỗi làm tròn float khi tính 30% tiền cọc, voucher và hoàn tiền; so sánh ngày khởi hành chuẩn xác không lệch múi giờ.")
]
for cl in clarifications:
    write_row(ws1, r, list(cl), 5, center_cols=[1, 4], height=56); r += 1

r += 1
write_section(ws1, r, "1.3. Quy tắc nghiệp vụ và cách hiện thực (QT1 – QT8)", 5); r += 1
write_row(ws1, r, ["Mã QT", "Chức năng liên quan", "Cách hiện thực kỹ thuật", "Thời điểm kiểm tra", "Trường hợp vi phạm cần viết test"], 5, font=font_header, fill=fill_header, center_cols=[1, 2, 3, 4, 5], height=26); r += 1

qt_impl = [
    ("QT1", "U07, U11, A08, A09, N03", "Bọc BookingService.create() trong DataSource.transaction() dùng pessimistic_write (SELECT ... FROM tour_schedules WHERE id = :id FOR UPDATE). Kiểm tra booked_count + num_people <= max_participants rồi tăng booked_count. Khi hủy/hết hạn, khóa dòng giảm booked_count.", "Khi tạo đơn (U07), khi hủy đơn (U11) và khi job hủy đơn quá hạn (N03).", "Đợt khởi hành còn 2 chỗ, 2 request đặt đồng thời mỗi request 2 chỗ: request 1 thành công (201), request 2 phải trả 409 Conflict (TOUR_SCHEDULE_FULL) và rollback."),
    ("QT2", "U07, N03", "DTO validate numPeople nguyên trong [1, 10]. Service kiểm tra schedule.status === 'OPEN' và schedule.startDate - now >= 24h. Gán hold_expires_at = now + 24h và đẩy delayed job Bull Queue.", "Khi tạo đơn đặt tour (U07).", "(1) Đặt 0 hoặc 11 người -> 400; (2) Đặt đợt đã CLOSED hoặc sát giờ đi < 24h -> 400 (BOOKING_DEADLINE_PASSED); (3) Quá 24h chưa cọc -> đơn tự động sang EXPIRED."),
    ("QT3", "U07, U09, A08, N04", "Khi tạo đơn tính deposit_amount = Math.round(totalAmount * 0.3). Khi tạo Payment(DEPOSIT) bắt buộc amount === deposit_amount; Payment(FINAL_PAYMENT) bắt buộc amount === totalAmount - paidAmount và startDate - now >= 3 ngày. Khi xác nhận khóa dòng booking, kiểm tra paidAmount + amount <= totalAmount.", "Khi tạo yêu cầu thanh toán (U09), Admin xác nhận (A08) và Webhook (N04).", "(1) Gửi số tiền cọc khác 30% -> 400 (INVALID_DEPOSIT_AMOUNT); (2) Thanh toán nốt 70% khi còn dưới 3 ngày trước ngày đi -> 400 (FINAL_PAYMENT_OVERDUE); (3) Webhook gửi trùng Idempotency Key -> không cộng tiền lần 2."),
    ("QT4", "U11, A10", "BookingService.cancel() kiểm tra quyền sở hữu (403) và status thuộc {PENDING_PAYMENT, DEPOSITED, PAID} và now < startDate. Tính daysBefore = diffDays(startDate, now): >=7 ngày hoàn 80% paidAmount; 3–6 ngày hoàn 50%; <3 ngày hoàn 0%. Sinh bản ghi Payment(type=REFUND, status=PENDING) nếu refundAmount > 0.", "Khi khách hủy đơn (U11) và Admin xác nhận hoàn tiền (A10).", "(1) Hủy đơn đã COMPLETED hoặc đã qua startDate -> 409 (BOOKING_CANNOT_CANCEL); (2) Hủy đơn DEPOSITED trước 10 ngày -> sinh REFUND = 80% tiền cọc; (3) Hủy trước 2 ngày -> refund = 0đ."),
    ("QT5", "U06, U07, A06", "Trong cùng transaction tạo booking (U07), khóa dòng bảng vouchers (FOR UPDATE), kiểm tra status === ACTIVE, start_at <= now <= end_at, subtotal >= min_order_amount và used_count < usage_limit. Tính discount (chặn trần max_discount_amount) và tăng used_count += 1.", "Khi kiểm tra voucher (U06) và trong transaction tạo đơn (U07).", "(1) Voucher hết hạn hoặc hết lượt dùng -> 400 (VOUCHER_EXHAUSTED / VOUCHER_EXPIRED); (2) Đơn chưa đạt giá trị tối thiểu -> 400 (VOUCHER_MIN_ORDER_NOT_MET)."),
    ("QT6", "U12, A11, A12", "ReviewService.create() truy vấn bookings kiểm tra tồn tại đơn của currentUser với tour_schedule.tour_id tương ứng có status === COMPLETED. DB đặt UNIQUE(user_id, tour_id) và CHECK(rating BETWEEN 1 AND 5). Đánh giá mới có status = PENDING.", "Khi khách gửi đánh giá (U12) và Admin kiểm duyệt (A12).", "(1) Khách chưa đi tour hoặc đơn mới chỉ DEPOSITED/PAID -> 403 (TOUR_NOT_COMPLETED_FOR_REVIEW); (2) Đánh giá lần 2 cùng tour -> 409 (REVIEW_ALREADY_EXISTS); (3) Rating = 6 -> 400."),
    ("QT7", "A03, A04, A05", "Bảo vệ 2 lớp: (1) Service đếm tour thuộc danh mục hoặc đếm booking có status IN (PENDING_PAYMENT, DEPOSITED, PAID) liên quan tới tour/schedule -> trả 409; (2) Khóa ngoại ON DELETE RESTRICT dưới CSDL làm chốt chặn cuối.", "Khi Admin xóa danh mục (A03), xóa tour (A04) hoặc xóa lịch khởi hành (A05).", "(1) Xóa danh mục đang có tour -> 409 (CATEGORY_HAS_TOURS); (2) Xóa tour/lịch khởi hành đang có đơn cọc/thanh toán -> 409 (RESOURCE_IN_ACTIVE_BOOKING)."),
    ("QT8", "U01, U02, U07, A02", "AuthService.login() và ActiveUserGuard kiểm tra user.status === ACTIVE. Logout lưu accessToken vào Redis (key: bl:<jti>, TTL = exp - now) và cập nhật revoked_at trên refresh_tokens. Admin khóa tài khoản (A02) thu hồi toàn bộ refresh_tokens của user.", "Khi đăng nhập (U01), mọi request qua JwtAuthGuard + ActiveUserGuard và khi Admin khóa (A02).", "(1) Tài khoản INACTIVE hoặc LOCKED đăng nhập -> 403 (ACCOUNT_NOT_ACTIVATED / ACCOUNT_LOCKED); (2) Dùng Access Token đã logout -> 401 (TOKEN_REVOKED).")
]
for qt in qt_impl:
    write_row(ws1, r, list(qt), 5, center_cols=[1, 2], height=74); r += 1

r += 1
write_section(ws1, r, "1.4. Vòng đời trạng thái (State Transitions)", 5); r += 1
write_row(ws1, r, ["Thực thể", "Trạng thái nguồn", "Trạng thái đích", "Tác nhân / Sự kiện kích hoạt", "Điều kiện & Hệ quả dữ liệu"], 5, font=font_header, fill=fill_header, center_cols=[1, 2, 3, 4, 5], height=26); r += 1

states = [
    ("Booking", "Mới tạo", "PENDING_PAYMENT", "User (U07)", "Khóa dòng tăng booked_count += num_people; đặt hold_expires_at = now + 24h."),
    ("Booking", "PENDING_PAYMENT", "DEPOSITED", "Admin (A08) / Webhook (N04)", "Xác nhận giao dịch DEPOSIT (30%). Cập nhật paid_amount = deposit_amount; gửi mail xác nhận cọc."),
    ("Booking", "PENDING_PAYMENT", "PAID", "Admin (A08) / Webhook (N04)", "Xác nhận giao dịch FULL_PAYMENT (100%). Cập nhật paid_amount = total_amount; gửi mail vé điện tử."),
    ("Booking", "PENDING_PAYMENT", "EXPIRED", "System Job (N03) / Admin (A09)", "Quá hold_expires_at (24h) chưa đóng tiền. Khóa dòng giảm booked_count -= num_people (nhả chỗ)."),
    ("Booking", "DEPOSITED", "PAID", "Admin (A08) / Webhook (N04)", "Xác nhận giao dịch FINAL_PAYMENT (70%) trước ngày đi >= 3 ngày. Cập nhật paid_amount = total_amount; gửi mail vé."),
    ("Booking", "PENDING_PAYMENT / DEPOSITED / PAID", "CANCELLED", "User (U11) / Admin (A09)", "Trước start_date. Giảm booked_count -= num_people; tính tiền hoàn theo QT4 và tạo Payment(REFUND, PENDING) nếu > 0."),
    ("Booking", "PAID", "COMPLETED", "Admin (A11)", "Sau end_date của TourSchedule. Mở quyền viết Review (QT6) cho khách hàng."),
    ("Payment", "PENDING", "PAID", "Admin (A08) / Webhook (N04)", "Ghi verified_by, verified_at, paid_at; cộng dồn bookings.paid_amount trong cùng Transaction."),
    ("Payment", "PENDING", "FAILED", "Admin (A09) / Webhook (N04)", "Ghi lý do từ chối vào note; không cộng tiền vào booking."),
    ("Payment (REFUND)", "PENDING", "REFUNDED", "Admin (A10)", "Ghi transaction_ref hoàn tiền, verified_by, verified_at; đẩy Bull Queue gửi mail xác nhận đã hoàn tiền.")
]
for st in states:
    write_row(ws1, r, list(st), 5, center_cols=[1, 2, 3], height=38); r += 1

ws1.column_dimensions["A"].width = 16
ws1.column_dimensions["B"].width = 24
ws1.column_dimensions["C"].width = 48
ws1.column_dimensions["D"].width = 26
ws1.column_dimensions["E"].width = 48

# ==============================================================================
# TAB 2: 2. Tài liệu API
# ==============================================================================
ws2 = wb.create_sheet("2. Tài liệu API")
ws2.cell(1, 1, "TAB 2 — TÀI LIỆU API (API SPECIFICATION)").font = font_title
ws2.merge_cells("A1:G1")
ws2.cell(2, 1, "Chốt quy ước chung, danh mục 28 mã lỗi nghiệp vụ và danh sách 44 endpoint khớp 100% Swagger UI (/api/docs) ở Milestone 2–3.").font = font_subtitle
ws2.merge_cells("A2:G2")

r = 4
write_section(ws2, r, "2.1. Quy ước chung & Danh mục mã lỗi nghiệp vụ", 7); r += 1
write_row(ws2, r, ["Mục", "Quy ước", "Nguồn"], 7, font=font_header, fill=fill_header, center_cols=[1, 2, 3], height=24)
ws2.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6); r += 1

conventions = [
    ("Tiền tố đường dẫn", "/api/v1", "Chuẩn repo"),
    ("Cấu trúc response thành công", "Trả thẳng đối tượng dữ liệu (hoặc { data, meta }). Endpoint danh sách trả kèm khối meta gồm: page, size, total, totalPages.", "Chuẩn repo"),
    ("Cấu trúc response lỗi", "{ statusCode, errorCode, message, timestamp, path } — sinh tự động bởi GlobalExceptionFilter.", "Chuẩn repo"),
    ("Quy ước phân trang", "page bắt đầu từ 1, size mặc định 20, tối đa 100.", "Chuẩn repo"),
    ("Quy ước sắp xếp và lọc", "sort=<trường>,<asc|desc>; tham số lọc đặt tên trùng tên trường camelCase (VD: categoryId, minPrice, startDate).", "Chuẩn repo"),
    ("Cách truyền token xác thực", "Header Authorization: Bearer <accessToken>", "Chuẩn repo"),
    ("Quy ước đặt tên", "camelCase cho trường JSON request/response; snake_case cho tên bảng và cột cơ sở dữ liệu.", "Chuẩn repo"),
    ("Danh mục mã lỗi nghiệp vụ (28 mã)",
     "EMAIL_ALREADY_EXISTS (409); INVALID_CREDENTIALS (401); ACCOUNT_NOT_ACTIVATED (403 - QT8); ACCOUNT_LOCKED (403 - QT8); "
     "INVALID_ACTIVATION_TOKEN (400); ACTIVATION_TOKEN_EXPIRED (400); INVALID_REFRESH_TOKEN (401); TOKEN_REVOKED (401 - QT8); INVALID_CURRENT_PASSWORD (400); "
     "TOUR_SCHEDULE_FULL (409 - QT1); TOUR_SCHEDULE_CLOSED (400 - QT2); BOOKING_DEADLINE_PASSED (400 - QT2); INVALID_PARTICIPANT_COUNT (400 - QT2); "
     "INVALID_DEPOSIT_AMOUNT (400 - QT3); FINAL_PAYMENT_OVERDUE (400 - QT3); PAYMENT_AMOUNT_EXCEEDED (409 - QT3); DUPLICATE_IDEMPOTENCY_KEY (409 - N04); INVALID_WEBHOOK_SIGNATURE (401 - N04); "
     "BOOKING_CANNOT_CANCEL (409 - QT4); INVALID_STATUS_TRANSITION (409); REJECT_REASON_REQUIRED (400); "
     "VOUCHER_INVALID (400 - QT5); VOUCHER_EXPIRED (400 - QT5); VOUCHER_EXHAUSTED (409 - QT5); VOUCHER_MIN_ORDER_NOT_MET (400 - QT5); "
     "TOUR_NOT_COMPLETED_FOR_REVIEW (403 - QT6); REVIEW_ALREADY_EXISTS (409 - QT6); RESOURCE_IN_ACTIVE_BOOKING (409 - QT7); CATEGORY_HAS_TOURS (409 - QT7); "
     "INVALID_UPLOAD_FILE (400 - U13/N01); RESOURCE_NOT_FOUND (404); FORBIDDEN_RESOURCE (403).", "Bổ sung Nhóm 2")
]
for k, v, src in conventions:
    write_row(ws2, r, [k, v, "", "", "", "", src], 7, center_cols=[7], height=96 if "EMAIL_ALREADY_EXISTS" in v else 26)
    ws2.cell(r, 1).font = font_bold
    ws2.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
    r += 1

r += 1
write_section(ws2, r, "2.2. Danh sách API Endpoints (44 Endpoints phủ 100% chức năng G, U, A, N)", 7); r += 1
write_row(ws2, r, ["Mã API", "Chức năng", "Method", "Đường dẫn", "Vai trò gọi được", "Dữ liệu vào (tên trường / tham số)", "Mã trả về (Success / Error)"], 7, font=font_header, fill=fill_header, center_cols=[1, 2, 3, 5, 7], height=26); r += 1

apis = [
    # Auth & Profile
    ("API-001", "G01", "POST", "/api/v1/auth/register", "GUEST", "Body: email, password, fullName, phone", "201 / 400, 409 (EMAIL_ALREADY_EXISTS)"),
    ("API-002", "G02", "POST", "/api/v1/auth/activate", "GUEST", "Body: token", "200 / 400 (INVALID/EXPIRED_TOKEN)"),
    ("API-003", "U01", "POST", "/api/v1/auth/login", "GUEST", "Body: email, password", "200 / 401, 403 (INACTIVE/LOCKED)"),
    ("API-004", "U02", "POST", "/api/v1/auth/refresh", "GUEST", "Body: refreshToken", "200 / 401 (INVALID_REFRESH_TOKEN)"),
    ("API-005", "U02", "POST", "/api/v1/auth/logout", "USER, ADMIN", "Header: Bearer; Body: refreshToken", "200 / 401"),
    ("API-006", "U03", "GET", "/api/v1/users/me", "USER, ADMIN", "Header: Bearer", "200 / 401"),
    ("API-007", "U03", "PATCH", "/api/v1/users/me", "USER, ADMIN", "Body: fullName, phone", "200 / 400, 401"),
    ("API-008", "U04", "PATCH", "/api/v1/users/me/password", "USER, ADMIN", "Body: currentPassword, newPassword", "200 / 400 (INVALID_CURRENT_PASSWORD)"),
    ("API-009", "U13", "POST", "/api/v1/users/me/avatar", "USER, ADMIN", "Multipart Form: file (jpg/png/webp <= 5MB)", "201 / 400 (INVALID_UPLOAD_FILE)"),

    # Public Catalog & Wishlist
    ("API-010", "G03", "GET", "/api/v1/categories", "GUEST, USER, ADMIN", "Query: keyword", "200"),
    ("API-011", "G04, N05", "GET", "/api/v1/tours", "GUEST, USER, ADMIN", "Query: categoryId, departureLocation, destination, minPrice, maxPrice, startDate, endDate, keyword, page, size, sort", "200 / 400"),
    ("API-012", "G05", "GET", "/api/v1/tours/:slug", "GUEST, USER, ADMIN", "Path: slug", "200 / 404"),
    ("API-013", "G05", "GET", "/api/v1/tours/:slug/reviews", "GUEST, USER, ADMIN", "Path: slug; Query: page, size", "200 / 404"),
    ("API-014", "U05", "POST", "/api/v1/tours/:id/favorite", "USER", "Path: id (Toggle thêm/bỏ yêu thích)", "200 / 404"),
    ("API-015", "U05", "GET", "/api/v1/users/me/favorites", "USER", "Query: page, size", "200 / 401"),

    # Voucher, Booking, Deposit & Payment (User)
    ("API-016", "U06", "POST", "/api/v1/vouchers/validate", "USER", "Body: code, tourScheduleId, numPeople", "200 / 400, 409 (VOUCHER_*)"),
    ("API-017", "U07", "POST", "/api/v1/bookings", "USER", "Body: tourScheduleId, numPeople, paymentOption (DEPOSIT|FULL), voucherCode?, note?", "201 / 400, 409 (TOUR_SCHEDULE_FULL)"),
    ("API-018", "U08", "GET", "/api/v1/bookings/me", "USER", "Query: status, fromDate, toDate, page, size", "200 / 401"),
    ("API-019", "U08", "GET", "/api/v1/bookings/:id", "USER, ADMIN", "Path: id", "200 / 403, 404"),
    ("API-020", "U09", "POST", "/api/v1/bookings/:id/payments", "USER", "Path: id; Body: paymentType (DEPOSIT|FINAL_PAYMENT|FULL_PAYMENT), paymentMethod, amount, transactionRef?, proofFile?", "201 / 400, 409 (INVALID_DEPOSIT/OVERDUE)"),
    ("API-021", "U10", "GET", "/api/v1/payments/me", "USER", "Query: bookingId, paymentType, status, page, size", "200 / 401"),
    ("API-022", "U11", "PATCH", "/api/v1/bookings/:id/cancel", "USER", "Path: id; Body: cancelReason", "200 / 403, 409 (BOOKING_CANNOT_CANCEL)"),
    ("API-023", "U12", "POST", "/api/v1/tours/:slug/reviews", "USER", "Path: slug; Body: rating (1-5), comment", "201 / 400, 403 (NOT_COMPLETED), 409 (EXISTS)"),

    # Mock Payment Webhook
    ("API-024", "N04", "POST", "/api/v1/payments/webhook/mock", "SYSTEM (HMAC)", "Header: X-Signature, X-Idempotency-Key; Body: paymentCode, status, amount, transactionRef", "200 / 401 (BAD_SIG), 409 (DUPLICATE)"),

    # Admin Users
    ("API-025", "A01", "GET", "/api/v1/admin/users", "ADMIN", "Query: keyword, role, status, page, size", "200 / 403"),
    ("API-026", "A01", "GET", "/api/v1/admin/users/:id", "ADMIN", "Path: id", "200 / 404"),
    ("API-027", "A02", "PATCH", "/api/v1/admin/users/:id/status", "ADMIN", "Path: id; Body: status (ACTIVE|LOCKED)", "200 / 400, 404"),

    # Admin Catalog & Uploads
    ("API-028", "A03", "POST", "/api/v1/admin/categories", "ADMIN", "Body: name, description?", "201 / 400, 409"),
    ("API-029", "A03", "PATCH", "/api/v1/admin/categories/:id", "ADMIN", "Path: id; Body: name?, description?", "200 / 404, 409"),
    ("API-030", "A03", "DELETE", "/api/v1/admin/categories/:id", "ADMIN", "Path: id", "200 / 409 (CATEGORY_HAS_TOURS)"),
    ("API-031", "A04", "POST", "/api/v1/admin/tours", "ADMIN", "Body: categoryId, title, description, itinerary, basePrice, durationDays, departureLocation, destination, status", "201 / 400"),
    ("API-032", "A04", "PATCH", "/api/v1/admin/tours/:id", "ADMIN", "Path: id; Body: các trường cần cập nhật", "200 / 404"),
    ("API-033", "A04", "DELETE", "/api/v1/admin/tours/:id", "ADMIN", "Path: id", "200 / 409 (RESOURCE_IN_ACTIVE_BOOKING)"),
    ("API-034", "N01", "POST", "/api/v1/admin/tours/:id/images", "ADMIN", "Path: id; Multipart Form: files[] (tối đa 10 ảnh <= 5MB/ảnh)", "201 / 400, 404"),
    ("API-035", "N01", "DELETE", "/api/v1/admin/tours/:id/images/:imageId", "ADMIN", "Path: id, imageId", "200 / 404"),
    ("API-036", "A05", "POST", "/api/v1/admin/tours/:tourId/schedules", "ADMIN", "Path: tourId; Body: startDate, endDate, price, maxParticipants", "201 / 400, 404"),
    ("API-037", "A05", "PATCH", "/api/v1/admin/schedules/:id", "ADMIN", "Path: id; Body: startDate?, endDate?, price?, maxParticipants?, status?", "200 / 400, 404"),
    ("API-038", "A05", "DELETE", "/api/v1/admin/schedules/:id", "ADMIN", "Path: id", "200 / 409 (RESOURCE_IN_ACTIVE_BOOKING)"),
    ("API-039", "A06", "POST / PATCH", "/api/v1/admin/vouchers (/:id)", "ADMIN", "Body: code, discountType, discountValue, maxDiscountAmount, minOrderAmount, usageLimit, startAt, endAt, status", "201/200 / 400, 409"),

    # Admin Bookings, Payments, Reviews & Analytics
    ("API-040", "A07", "GET", "/api/v1/admin/bookings", "ADMIN", "Query: status, tourId, scheduleId, userId, fromDate, toDate, page, size", "200 / 403"),
    ("API-041", "A08, A09, A10", "PATCH", "/api/v1/admin/payments/:id/verify", "ADMIN", "Path: id; Body: action (APPROVE|REJECT|CONFIRM_REFUND), transactionRef?, reason?", "200 / 400, 409"),
    ("API-042", "A11", "PATCH", "/api/v1/admin/schedules/:id/complete", "ADMIN", "Path: id (Chuyển hàng loạt đơn PAID của đợt sang COMPLETED)", "200 / 400, 404"),
    ("API-043", "A12", "PATCH", "/api/v1/admin/reviews/:id/moderate", "ADMIN", "Path: id; Body: status (APPROVED|HIDDEN)", "200 / 404"),
    ("API-044", "N06, N09", "GET", "/api/v1/admin/analytics/revenue & /api/v1/health", "ADMIN / PUBLIC", "Query: fromDate, toDate, groupBy (month|category); /health kiểm tra DB & Redis", "200 / 503")
]
for api in apis:
    write_row(ws2, r, list(api), 7, center_cols=[1, 2, 3, 5], height=34); r += 1

ws2.column_dimensions["A"].width = 14
ws2.column_dimensions["B"].width = 16
ws2.column_dimensions["C"].width = 14
ws2.column_dimensions["D"].width = 36
ws2.column_dimensions["E"].width = 18
ws2.column_dimensions["F"].width = 48
ws2.column_dimensions["G"].width = 34

# ==============================================================================
# TAB 3: 3. Thiết kế CSDL
# ==============================================================================
ws3 = wb.create_sheet("3. Thiết kế CSDL")
ws3.cell(1, 1, "TAB 3 — THIẾT KẾ CƠ SỞ DỮ LIỆU (DATABASE DESIGN)").font = font_title
ws3.merge_cells("A1:G1")
ws3.cell(2, 1, "Mô hình quan hệ chuẩn hóa gồm 11 bảng nghiệp vụ (hỗ trợ đa lịch khởi hành, đặt cọc 30%, thanh toán nhiều đợt, hoàn tiền, voucher, wishlist và ảnh đa hình).").font = font_subtitle
ws3.merge_cells("A2:G2")

r = 4
write_section(ws3, r, "3.1. Bảng dữ liệu (11 Bảng — Chi tiết Cột, Ràng buộc, Chỉ mục & Khóa ngoại)", 7); r += 1
write_row(ws3, r, ["Bảng", "Cột", "Kiểu dữ liệu", "Ràng buộc", "Chỉ mục (Index)", "Khóa ngoại tới", "Hành vi khi xóa (ON DELETE)"], 7, font=font_header, fill=fill_header, center_cols=[1, 3, 5, 6, 7], height=26); r += 1

schema = [
    # 1. users
    ("users", "id", "bigserial / bigint", "PK, AUTO_INCREMENT", "PK", "-", "-"),
    ("users", "email", "varchar(255)", "NOT NULL, UNIQUE", "UNIQUE", "-", "-"),
    ("users", "password_hash", "varchar(255)", "NOT NULL (bcrypt salt 10)", "Không", "-", "-"),
    ("users", "full_name", "varchar(150)", "NOT NULL", "Không", "-", "-"),
    ("users", "phone", "varchar(20)", "NULLABLE", "Không", "-", "-"),
    ("users", "role", "varchar(20)", "NOT NULL, IN (USER, ADMIN), DEFAULT USER", "INDEX", "-", "-"),
    ("users", "status", "varchar(20)", "NOT NULL, IN (INACTIVE, ACTIVE, LOCKED), DEFAULT INACTIVE", "INDEX", "-", "-"),
    ("users", "activation_token_hash", "varchar(255)", "NULLABLE (xóa sau G02)", "INDEX", "-", "-"),
    ("users", "activation_token_expires_at", "timestamptz", "NULLABLE (hạn 24h)", "Không", "-", "-"),
    ("users", "created_at / updated_at", "timestamptz", "NOT NULL, DEFAULT NOW()", "Không", "-", "-"),

    # 2. refresh_tokens
    ("refresh_tokens", "id", "bigserial", "PK", "PK", "-", "-"),
    ("refresh_tokens", "user_id", "bigint", "NOT NULL", "INDEX", "users.id", "CASCADE"),
    ("refresh_tokens", "token_hash", "varchar(255)", "NOT NULL, UNIQUE", "UNIQUE", "-", "-"),
    ("refresh_tokens", "expires_at", "timestamptz", "NOT NULL", "INDEX", "-", "-"),
    ("refresh_tokens", "revoked_at", "timestamptz", "NULLABLE", "Không", "-", "-"),

    # 3. categories
    ("categories", "id", "bigserial", "PK", "PK", "-", "-"),
    ("categories", "name", "varchar(120)", "NOT NULL, UNIQUE", "UNIQUE", "-", "-"),
    ("categories", "slug", "varchar(140)", "NOT NULL, UNIQUE", "UNIQUE", "-", "-"),
    ("categories", "description", "text", "NULLABLE", "Không", "-", "-"),

    # 4. tours
    ("tours", "id", "bigserial", "PK", "PK", "-", "-"),
    ("tours", "category_id", "bigint", "NOT NULL", "INDEX", "categories.id", "RESTRICT (QT7)"),
    ("tours", "title", "varchar(255)", "NOT NULL", "INDEX", "-", "-"),
    ("tours", "slug", "varchar(255)", "NOT NULL, UNIQUE", "UNIQUE", "-", "-"),
    ("tours", "description / itinerary", "text", "NOT NULL", "Không", "-", "-"),
    ("tours", "base_price", "decimal(12,2)", "NOT NULL, CHECK >= 0", "INDEX", "-", "-"),
    ("tours", "duration_days", "int", "NOT NULL, CHECK >= 1", "Không", "-", "-"),
    ("tours", "departure_location / destination", "varchar(150)", "NOT NULL", "INDEX", "-", "-"),
    ("tours", "status", "varchar(20)", "NOT NULL, IN (DRAFT, PUBLISHED, CLOSED)", "INDEX", "-", "-"),

    # 5. tour_schedules
    ("tour_schedules", "id", "bigserial", "PK", "PK", "-", "-"),
    ("tour_schedules", "tour_id", "bigint", "NOT NULL", "INDEX (tour_id, start_date)", "tours.id", "RESTRICT (QT7)"),
    ("tour_schedules", "start_date / end_date", "timestamptz", "NOT NULL, CHECK end_date > start_date", "INDEX (start_date)", "-", "-"),
    ("tour_schedules", "price", "decimal(12,2)", "NOT NULL, CHECK >= 0", "INDEX", "-", "-"),
    ("tour_schedules", "max_participants", "int", "NOT NULL, CHECK >= 1", "Không", "-", "-"),
    ("tour_schedules", "booked_count", "int", "NOT NULL, DEFAULT 0, CHECK <= max_participants", "Không", "-", "-"),
    ("tour_schedules", "status", "varchar(20)", "NOT NULL, IN (OPEN, FULL, CLOSED, COMPLETED)", "INDEX", "-", "-"),

    # 6. vouchers
    ("vouchers", "id", "bigserial", "PK", "PK", "-", "-"),
    ("vouchers", "code", "varchar(50)", "NOT NULL, UNIQUE", "UNIQUE", "-", "-"),
    ("vouchers", "discount_type", "varchar(20)", "NOT NULL, IN (PERCENT, FIXED)", "Không", "-", "-"),
    ("vouchers", "discount_value / max_discount_amount", "decimal(12,2)", "NOT NULL / NULLABLE", "Không", "-", "-"),
    ("vouchers", "min_order_amount", "decimal(12,2)", "NOT NULL, DEFAULT 0", "Không", "-", "-"),
    ("vouchers", "usage_limit / used_count", "int", "NOT NULL, CHECK used_count <= usage_limit", "Không", "-", "-"),
    ("vouchers", "start_at / end_at / status", "timestamptz / varchar", "NOT NULL, IN (ACTIVE, INACTIVE)", "INDEX (status, end_at)", "-", "-"),

    # 7. bookings
    ("bookings", "id", "bigserial", "PK", "PK", "-", "-"),
    ("bookings", "booking_code", "varchar(30)", "NOT NULL, UNIQUE (VD: TB-20261130-001)", "UNIQUE", "-", "-"),
    ("bookings", "user_id", "bigint", "NOT NULL", "INDEX (user_id, status)", "users.id", "RESTRICT"),
    ("bookings", "tour_schedule_id", "bigint", "NOT NULL", "INDEX (tour_schedule_id, status)", "tour_schedules.id", "RESTRICT (QT7)"),
    ("bookings", "voucher_id", "bigint", "NULLABLE", "INDEX", "vouchers.id", "SET NULL"),
    ("bookings", "num_people", "int", "NOT NULL, CHECK BETWEEN 1 AND 10", "Không", "-", "-"),
    ("bookings", "unit_price / discount_amount / total_amount", "decimal(12,2)", "NOT NULL (snapshot giá tại thời điểm đặt)", "Không", "-", "-"),
    ("bookings", "deposit_amount", "decimal(12,2)", "NOT NULL (= ROUND(total_amount * 0.3))", "Không", "-", "-"),
    ("bookings", "paid_amount", "decimal(12,2)", "NOT NULL, DEFAULT 0, CHECK <= total_amount", "Không", "-", "-"),
    ("bookings", "payment_option", "varchar(20)", "NOT NULL, IN (DEPOSIT, FULL)", "Không", "-", "-"),
    ("bookings", "status", "varchar(30)", "NOT NULL, IN (PENDING_PAYMENT, DEPOSITED, PAID, COMPLETED, EXPIRED, CANCELLED)", "INDEX (status, hold_expires_at)", "-", "-"),
    ("bookings", "hold_expires_at", "timestamptz", "NOT NULL (= created_at + 24h)", "INDEX", "-", "-"),
    ("bookings", "cancel_reason / cancelled_at / note", "text / timestamptz", "NULLABLE", "Không", "-", "-"),

    # 8. payments
    ("payments", "id", "bigserial", "PK", "PK", "-", "-"),
    ("payments", "booking_id", "bigint", "NOT NULL", "INDEX (booking_id, status)", "bookings.id", "RESTRICT"),
    ("payments", "payment_code", "varchar(40)", "NOT NULL, UNIQUE", "UNIQUE", "-", "-"),
    ("payments", "payment_type", "varchar(20)", "NOT NULL, IN (DEPOSIT, FINAL_PAYMENT, FULL_PAYMENT, REFUND)", "INDEX", "-", "-"),
    ("payments", "payment_method", "varchar(20)", "NOT NULL, IN (BANK_TRANSFER, CASH, MOCK_GATEWAY)", "Không", "-", "-"),
    ("payments", "amount", "decimal(12,2)", "NOT NULL, CHECK > 0", "Không", "-", "-"),
    ("payments", "status", "varchar(20)", "NOT NULL, IN (PENDING, PAID, FAILED, REFUNDED)", "INDEX (status, paid_at)", "-", "-"),
    ("payments", "idempotency_key", "varchar(100)", "NULLABLE, UNIQUE (chống webhook gọi lặp)", "UNIQUE", "-", "-"),
    ("payments", "transaction_ref / note", "varchar(120) / text", "NULLABLE", "Không", "-", "-"),
    ("payments", "verified_by / verified_at / paid_at", "bigint / timestamptz", "NULLABLE", "INDEX (verified_by)", "users.id", "SET NULL"),

    # 9. reviews
    ("reviews", "id", "bigserial", "PK", "PK", "-", "-"),
    ("reviews", "user_id / tour_id / booking_id", "bigint", "NOT NULL, UNIQUE(user_id, tour_id)", "UNIQUE (user_id, tour_id)", "users.id / tours.id / bookings.id", "CASCADE / CASCADE / RESTRICT"),
    ("reviews", "rating", "smallint", "NOT NULL, CHECK BETWEEN 1 AND 5", "Không", "-", "-"),
    ("reviews", "comment", "text", "NOT NULL", "Không", "-", "-"),
    ("reviews", "status", "varchar(20)", "NOT NULL, IN (PENDING, APPROVED, HIDDEN)", "INDEX (tour_id, status)", "-", "-"),

    # 10. user_favorites
    ("user_favorites", "user_id / tour_id", "bigint", "PK kép (user_id, tour_id)", "PK kép", "users.id / tours.id", "CASCADE / CASCADE"),
    ("user_favorites", "created_at", "timestamptz", "NOT NULL, DEFAULT NOW()", "Không", "-", "-"),

    # 11. attachments
    ("attachments", "id", "uuid", "PK", "PK", "-", "-"),
    ("attachments", "attachable_type / attachable_id", "varchar(50) / bigint", "NOT NULL, IN (User, Tour, Payment)", "INDEX (attachable_type, attachable_id)", "-", "-"),
    ("attachments", "url / file_name / file_type / file_size", "varchar / int", "NOT NULL (jpg/png/webp <= 5MB)", "Không", "-", "-")
]
for sc in schema:
    write_row(ws3, r, list(sc), 7, center_cols=[1, 3, 5, 6, 7], height=26); r += 1

r += 1
write_section(ws3, r, "3.2. Quyết định thiết kế CSDL & Kiến trúc (Design Decisions)", 7); r += 1
write_row(ws3, r, ["STT", "Quyết định thiết kế", "Lý do chọn & Phương án thay thế đã cân nhắc", "Ảnh hưởng tới hệ thống"], 7, font=font_header, fill=fill_header, center_cols=[1, 2, 3, 4], height=26)
ws3.merge_cells(start_row=r, start_column=3, end_row=r, end_column=5)
ws3.merge_cells(start_row=r, start_column=6, end_row=r, end_column=7); r += 1

decisions = [
    ("1", "Tách bảng tours và tour_schedules (1-n)", "Thay vì lưu trực tiếp start_date, end_date, max_participants trên bảng tours (chỉ đi được 1 lần), tách sang tour_schedules giúp 1 tour mở bán nhiều đợt khởi hành với giá mùa cao/thấp điểm và tồn kho chỗ độc lập.", "Tăng tính thực tế của đồ án 4 người; mọi booking và kiểm tra chỗ trống khóa dòng thực hiện trực tiếp trên tour_schedules."),
    ("2", "Tách riêng bảng payments (1-n với bookings) hỗ trợ Cọc 30% / 70% / Hoàn tiền", "Nếu chỉ lưu 1 cột is_paid trên bookings sẽ không thể theo dõi lịch sử cọc 30%, đóng nốt 70%, giao dịch bị từ chối và giao dịch hoàn tiền (REFUND). Tách bảng payments kết hợp cột idempotency_key đảm bảo kế toán đối soát chính xác tuyệt đối.", "Hỗ trợ đa phương thức thanh toán, webhook idempotency (N04) và báo cáo doanh thu thực thu = SUM(PAID) - SUM(REFUNDED) (N06)."),
    ("3", "Snapshot giá (unit_price, total_amount, deposit_amount) trên bảng bookings", "Giá của TourSchedule có thể được Admin điều chỉnh theo thời điểm. Lưu snapshot giá tại thời điểm khách đặt giúp hóa đơn lịch sử và số tiền hoàn không bị sai lệch khi Admin đổi giá tour sau này.", "Đảm bảo toàn vẹn dữ liệu tài chính và minh bạch khi đối chiếu công nợ cọc."),
    ("4", "Dùng Pessimistic Write Lock (SELECT ... FOR UPDATE) trên tour_schedules và vouchers", "So với Optimistic Lock (phải retry nhiều lần ở ứng dụng khi tranh chấp cao), khóa dòng bi quan trong transaction đảm bảo tuyệt đối không bao giờ xảy ra Overbooking (QT1) hoặc vượt lượt dùng Voucher (QT5).", "Phù hợp hoàn hảo cho hệ thống bán vé/đặt tour có tranh chấp cao trên cùng một đợt khởi hành."),
    ("5", "Áp dụng mô hình đa hình (Polymorphic) cho bảng attachments", "Thay vì tạo 3 bảng riêng (user_avatars, tour_images, payment_proofs), dùng 1 bảng attachments chung với composite index (attachable_type, attachable_id) giúp tái sử dụng trọn vẹn UploadsModule.", "Tối ưu truy vấn batch bằng toán tử In(...) chống N+1 query khi trả danh sách tour kèm ảnh đại diện."),
    ("6", "Kết hợp Redis Blacklist (Access Token) + DB Refresh Tokens + Cache-Aside", "Access Token có hạn ngắn (15p) và có thể bị thu hồi tức thì khi logout/khóa tài khoản qua Redis TTL; danh sách tour công khai cache 10p và tự invalidate khi Admin sửa tour/lịch.", "Vừa đạt tiêu chuẩn bảo mật cao (QT8) vừa đảm bảo hiệu năng phản hồi API tìm kiếm tour nhanh.")
]
for stt, title, reason, impact in decisions:
    write_row(ws3, r, [stt, title, reason, "", "", impact, ""], 7, center_cols=[1], height=56)
    ws3.cell(r, 2).font = font_bold
    ws3.merge_cells(start_row=r, start_column=3, end_row=r, end_column=5)
    ws3.merge_cells(start_row=r, start_column=6, end_row=r, end_column=7)
    r += 1

ws3.column_dimensions["A"].width = 18
ws3.column_dimensions["B"].width = 28
ws3.column_dimensions["C"].width = 20
ws3.column_dimensions["D"].width = 36
ws3.column_dimensions["E"].width = 24
ws3.column_dimensions["F"].width = 22
ws3.column_dimensions["G"].width = 22

# ==============================================================================
# TAB 4: 4. Break tasks
# ==============================================================================
ws4 = wb.create_sheet("4. Break tasks")
ws4.cell(1, 1, "TAB 4 — BREAK TASKS & PHÂN CÔNG NHÓM 4 THÀNH VIÊN").font = font_title
ws4.merge_cells("A1:I1")
ws4.cell(2, 1, "Mỗi dòng tương ứng 1 Issue trên GitHub Project (đặt tại cột BACKLOGS). Không task nào vượt quá 4 giờ; tổng ngân sách khớp 168 giờ dev cho 4 người (M2: 90h, M3: 78h).").font = font_subtitle
ws4.merge_cells("A2:I2")

r = 4
write_section(ws4, r, "4.1. Đối chiếu ngân sách giờ (Tự động tính bằng công thức Excel)", 9); r += 1
write_row(ws4, r, ["Mục", "Giá trị (giờ)", "Ghi chú"], 9, font=font_header, fill=fill_header, center_cols=[1, 2, 3], height=24)
ws4.merge_cells(start_row=r, start_column=3, end_row=r, end_column=9); r += 1

# Rows 6..12 will hold the budget summary; Tasks start at row 16 (header at 15)
tasks_m2 = [
    # Base Infrastructure (TV1, TV2, TV4) - 22h
    ("Milestone 2", "dev task", "[Base] Khởi tạo NestJS, ESLint, Prettier, ConfigModule, .env.example và khung 6 module", "Hạ tầng chung", "Chạy npm run start:dev và npm run lint pass 0 lỗi; có khung auth, catalog, booking, payment, engagement, mail.", "Cao", 3, "TV1"),
    ("Milestone 2", "dev task", "[Base] Cấu hình Docker Compose (NestJS API + DB MySQL/Postgres + Redis) & TypeORM", "Hạ tầng chung", "Chạy docker compose up dựng đủ API, Database và Redis sạch; kết nối TypeORM ổn định theo .env.", "Cao", 3, "TV4"),
    ("Milestone 2", "dev task", "[Base] Tạo trọn bộ 11 TypeORM Entities và 1 Initial Schema Migration theo Tab 3", "Hạ tầng chung", "Migration up/down chạy sạch đủ 11 bảng, khóa ngoại RESTRICT/CASCADE và toàn bộ index/check constraint.", "Cao", 4, "TV1"),
    ("Milestone 2", "dev task", "[Base] Cấu hình Swagger (/api/docs), ValidationPipe, GlobalExceptionFilter & chuẩn response", "Hạ tầng chung", "Truy cập /api/docs có Bearer Auth; mọi lỗi trả đúng {statusCode, errorCode, message, timestamp, path}.", "Cao", 3, "TV2"),
    ("Milestone 2", "feature", "[Base] Xây dựng Custom Decorators (@CurrentUser, @Roles, @Public) & bộ Guard dùng lại", "N08", "JwtAuthGuard (check Redis blacklist), ActiveUserGuard (QT8), RolesGuard dùng chung toàn hệ thống.", "Cao", 3, "TV1"),
    ("Milestone 2", "dev task", "[Base] Thiết lập GitHub Actions CI chạy lint, build, unit test và e2e test", "Hạ tầng chung", "Workflow CI tự chạy khi mở/cập nhật PR vào main và pass 100%.", "Cao", 3, "TV4"),
    ("Milestone 2", "dev task", "[Base] Viết script Seeder dữ liệu mẫu (Admin, User, Categories, Tours, Schedules, Vouchers)", "Hạ tầng chung", "Chạy 1 lệnh seed tạo đủ dữ liệu mẫu giúp 4 thành viên dev và test độc lập từng module.", "Cao", 3, "TV2"),

    # Auth & Users (TV1) - 16h
    ("Milestone 2", "feature", "[Auth] Đăng ký tài khoản (hash bcrypt) và kích hoạt tài khoản bằng token 24h", "G01, G02", "POST /auth/register trả activationToken hạn 24h (201); POST /auth/activate kích hoạt đúng (200), sai/hết hạn trả 400.", "Cao", 4, "TV1"),
    ("Milestone 2", "feature", "[Auth] Đăng nhập JWT, làm mới token và đăng xuất (Redis Blacklist + thu hồi Refresh)", "U01, U02", "Login trả access+refresh token; chặn INACTIVE/LOCKED (403 - QT8); logout đưa JWT vào Redis TTL và revoke refresh token.", "Cao", 4, "TV1"),
    ("Milestone 2", "feature", "[User] Xem/cập nhật hồ sơ cá nhân, đổi mật khẩu và upload ảnh đại diện (Avatar)", "U03, U04, U13", "GET/PATCH /users/me chỉ sửa chính mình; đổi mật khẩu xác minh mật khẩu cũ; upload avatar jpg/png/webp <= 5MB.", "Trung bình", 4, "TV1"),
    ("Milestone 2", "feature", "[Admin] Quản lý người dùng (tìm kiếm, lọc, phân trang) và khóa/mở khóa tài khoản", "A01, A02", "GET /admin/users lọc tốt; PATCH /admin/users/:id/status khóa user và thu hồi ngay toàn bộ refresh token (QT8).", "Cao", 4, "TV1"),

    # Catalog & Schedules (TV2) - 18h
    ("Milestone 2", "feature", "[Catalog] CRUD danh mục tour (Admin) và API công khai danh sách danh mục kèm số tour", "G03, A03", "CRUD /admin/categories tuân QT7 trả 409 nếu còn tour; GET /categories trả đúng tourCount không N+1.", "Cao", 3, "TV2"),
    ("Milestone 2", "feature", "[Catalog] CRUD quản lý tour du lịch (Admin) với tự sinh slug & kiểm tra xóa QT7", "A04", "POST/PATCH/DELETE /admin/tours hoạt động trên Swagger; chặn xóa khi còn booking hiệu lực (409).", "Cao", 4, "TV2"),
    ("Milestone 2", "feature", "[Catalog] CRUD quản lý đợt khởi hành (TourSchedule) cho từng tour & ràng buộc QT7", "A05", "Tạo/sửa/đóng mở/xóa TourSchedule, kiểm tra endDate > startDate; chặn xóa khi còn đơn hiệu lực.", "Cao", 4, "TV2"),
    ("Milestone 2", "feature", "[Catalog] API tìm kiếm, lọc tour đa tiêu chí (giá, ngày đi, địa điểm, phân trang, sắp xếp)", "G04", "GET /tours lọc kết hợp nhiều tiêu chí, phân trang chuẩn meta, trả giá thấp nhất & điểm sao trung bình.", "Cao", 4, "TV2"),
    ("Milestone 2", "feature", "[Catalog] API xem chi tiết tour kèm lịch trình, album ảnh, lịch khởi hành còn chỗ & review", "G05", "GET /tours/:slug dùng QueryBuilder/batch query chống N+1, hiển thị chính xác availableSeats = max - booked.", "Cao", 3, "TV2"),

    # Core Booking, Deposit & Payment MVP (TV3) - 22h
    ("Milestone 2", "feature", "[Voucher] CRUD mã giảm giá (Admin) và API kiểm tra hợp lệ Voucher (User)", "A06, U06", "Admin tạo/sửa voucher %/FIXED; POST /vouchers/validate kiểm đủ điều kiện QT5 và trả số tiền giảm.", "Cao", 4, "TV3"),
    ("Milestone 2", "feature", "[Booking] Tạo đơn đặt tour (Booking) kèm Voucher, khóa dòng FOR UPDATE & giữ chỗ 24h", "U07", "POST /bookings kiểm QT1, QT2, QT5 trong 1 Transaction khóa dòng tour_schedules & vouchers; tính deposit_amount = 30%.", "Cao", 4, "TV3"),
    ("Milestone 2", "feature", "[Booking] Xem danh sách/chi tiết booking của cá nhân (User) và quản lý booking (Admin)", "U08, A07", "User chỉ xem được đơn của mình (đơn người khác trả 403); Admin lọc theo trạng thái, tour, lịch, ngày.", "Cao", 3, "TV3"),
    ("Milestone 2", "feature", "[Payment] Tạo yêu cầu đặt cọc 30%, thanh toán 100% và thanh toán 70% còn lại (User)", "U09, U10", "POST /bookings/:id/payments kiểm QT3 (đúng 30% cọc, trước ngày đi >= 3 ngày cho 70%); xem lịch sử giao dịch.", "Cao", 4, "TV3"),
    ("Milestone 2", "feature", "[Payment] Admin xác nhận giao dịch cọc/thanh toán hoặc từ chối (Transaction + cập nhật trạng thái)", "A08, A09", "PATCH /admin/payments/:id/verify cộng dồn paid_amount, tự chuyển PENDING_PAYMENT -> DEPOSITED (30%) -> PAID (100%).", "Cao", 4, "TV3"),
    ("Milestone 2", "feature", "[Booking] Hủy đơn đặt tour, hoàn chỗ về TourSchedule và tự động tính giao dịch hoàn tiền (QT4)", "U11", "PATCH /bookings/:id/cancel nhả chỗ trong Transaction; tự tính hoàn 80%/50%/0% theo mốc ngày và sinh Payment(REFUND).", "Cao", 3, "TV3"),

    # Engagement & Reviews MVP (TV4) - 12h
    ("Milestone 2", "feature", "[Engagement] Đánh dấu/bỏ yêu thích tour và xem danh sách yêu thích có phân trang", "U05", "POST /tours/:id/favorite toggle n-n; GET /users/me/favorites phân trang sắp xếp mới nhất.", "Trung bình", 3, "TV4"),
    ("Milestone 2", "feature", "[Booking/Review] Admin xác nhận hoàn thành chuyến đi (COMPLETED) cho đợt khởi hành", "A11", "PATCH /admin/schedules/:id/complete chuyển hàng loạt đơn PAID sang COMPLETED sau end_date.", "Cao", 3, "TV4"),
    ("Milestone 2", "feature", "[Review] Khách hàng viết đánh giá tour đã hoàn thành (QT6) và Admin kiểm duyệt (APPROVED/HIDDEN)", "U12, A12", "POST /tours/:slug/reviews kiểm đơn COMPLETED và unique (user, tour); Admin duyệt/ẩn, chỉ APPROVED tính điểm TB.", "Cao", 3, "TV4"),
    ("Milestone 2", "dev task", "[QA] Viết Unit & E2E test đợt 1 cho Auth (QT8) và Catalog (QT7)", "G01-G05, U01-U04", "Unit + E2E test pass trên CI cho đăng ký, kích hoạt, chặn INACTIVE/LOCKED, logout blacklist và chặn xóa QT7.", "Cao", 3, "TV4"),
]

tasks_m3 = [
    # Advanced Payment, Queue, Auto-Expire & Webhook (TV3) - 22h
    ("Milestone 3", "feature", "[Payment] Admin xác nhận hoàn tiền (REFUND -> REFUNDED) kèm mã tham chiếu giao dịch", "A10", "Xác nhận hoàn tiền cập nhật status = REFUNDED, lưu verified_by/verified_at và đẩy job gửi mail thông báo.", "Cao", 3, "TV3"),
    ("Milestone 3", "feature", "[Payment] Xây dựng Mock Payment Webhook với xác thực HMAC Signature & Idempotency Key", "N04", "POST /payments/webhook/mock kiểm chữ ký HMAC (sai trả 401), chặn trùng Idempotency Key (409) không cộng tiền 2 lần.", "Cao", 4, "TV3"),
    ("Milestone 3", "feature", "[Queue] Tích hợp Bull Queue + Redis gửi Email HTML nền (Kích hoạt, Cọc, Thanh toán, Hoàn tiền)", "N02", "MailProcessor xử lý bất đồng bộ có retry 3 lần; API xác nhận thanh toán phản hồi < 50ms không bị block bởi SMTP.", "Cao", 4, "TV3"),
    ("Milestone 3", "feature", "[Scheduler] Tác vụ nền tự động hủy đơn quá hạn giữ chỗ 24h (EXPIRED) và hoàn chỗ", "N03", "Bull Delayed Job / Cron quét đơn PENDING_PAYMENT quá hold_expires_at, chuyển EXPIRED và giảm booked_count trong Transaction.", "Cao", 4, "TV3"),
    ("Milestone 3", "dev task", "[QA] Viết Unit Test mock repository cho BookingService & PaymentService (nhánh QT1–QT5)", "N10", "Bao phủ đủ nhánh: hết chỗ (QT1), quá hạn đặt (QT2), sai tiền cọc/quá hạn 70% (QT3), 3 mốc hoàn tiền (QT4), voucher (QT5).", "Cao", 4, "TV3"),
    ("Milestone 3", "dev task", "[QA] Viết E2E Test kiểm chứng Concurrency Anti-Overbooking & luồng Cọc -> Thanh toán -> Hoàn tiền", "N10", "Test gửi đồng thời 2 request đặt cuối chỗ: chỉ 1 thành công; test trọn vẹn vòng đời Booking + Payment + Refund.", "Cao", 3, "TV3"),

    # Uploads, Redis Cache & Performance (TV2) - 18h
    ("Milestone 3", "feature", "[Uploads] Tải lên album nhiều ảnh cho Tour (Multer) và xóa ảnh đồng bộ xóa tệp vật lý", "N01", "POST/DELETE /admin/tours/:id/images validate jpg/png/webp <= 5MB, lưu ngoài mã nguồn, ghi bảng attachments đa hình.", "Cao", 4, "TV2"),
    ("Milestone 3", "feature", "[Cache] Tích hợp Redis Cache-Aside cho API danh sách tour & cơ chế tự động Invalidation", "N05", "GET /tours cache kết quả 10 phút trên Redis; tự xóa cache khi Admin thêm/sửa/xóa Tour hoặc TourSchedule.", "Cao", 4, "TV2"),
    ("Milestone 3", "dev task", "[Perf] Rà soát tối ưu toàn bộ truy vấn tránh N+1 Query & kiểm tra Explain Index", "G04, G05, N06", "Dùng batch query In(...) + Map O(1) cho album ảnh/avatar; kiểm tra EXPLAIN không full table scan ở các bộ lọc chính.", "Cao", 3, "TV2"),
    ("Milestone 3", "dev task", "[Docs] Hoàn thiện Swagger annotations (@ApiTags, @ApiOperation, @ApiResponse, ví dụ JSON)", "Tất cả API", "100% 44 endpoint trên /api/docs có đầy đủ mô tả, schema DTO, mã lỗi nghiệp vụ và test chạy trực tiếp được.", "Trung bình", 4, "TV2"),
    ("Milestone 3", "dev task", "[QA] Viết E2E Test cho Upload album ảnh Tour, Redis Cache hit/invalidate và Wishlist", "N01, N05, U05", "Test upload file sai định dạng/quá 5MB trả 400; test xóa ảnh xóa cả file đĩa; test cache cập nhật sau khi sửa tour.", "Trung bình", 3, "TV2"),

    # Security, Logging, Rate Limit & Operations (TV1) - 18h
    ("Milestone 3", "feature", "[System] Xây dựng LoggingInterceptor ghi thời gian xử lý & Correlation ID xuyên suốt request", "N07", "Mọi request sinh/truyền X-Correlation-Id, ghi log method, path, statusCode, durationMs rõ ràng.", "Cao", 3, "TV1"),
    ("Milestone 3", "feature", "[Security] Tích hợp @nestjs/throttler (Rate Limiting) và Helmet/CORS chuẩn bảo mật", "N07", "Giới hạn 10 req/phút cho Auth endpoints và 60 req/phút cho Public endpoints; vượt ngưỡng trả 429 Too Many Requests.", "Cao", 3, "TV1"),
    ("Milestone 3", "feature", "[Ops] Xây dựng Health Check (/api/v1/health kiểm tra DB & Redis) và Graceful Shutdown", "N09", "GET /health trả 200 khi DB+Redis sống, 503 khi mất kết nối; app đóng pool DB/Redis sạch khi nhận SIGTERM.", "Cao", 3, "TV1"),
    ("Milestone 3", "dev task", "[Security] Rà soát ClassSerializerInterceptor & DTO toàn hệ thống chống lộ password/token", "QT8", "Kiểm chứng 100% API response không chứa password_hash, activation_token_hash hay refresh token hash.", "Cao", 3, "TV1"),
    ("Milestone 3", "dev task", "[QA] Viết Unit & E2E Test cho Rate Limit, Logging Correlation ID, Health Check & Admin Users", "N07, N09, A01-A02", "Test vượt hạn mức trả 429; header trả về X-Correlation-Id; test /health 200.", "Trung bình", 3, "TV1"),
    ("Milestone 3", "dev task", "[Release] Viết hướng dẫn chạy dự án (README.md, .env.example, Postman Collection) & review PR", "Bàn giao", "Người mới clone repo chạy docker compose up + seed + test thành công ngay từ lần đầu.", "Trung bình", 3, "TV1"),

    # Analytics, Reviews QA & Final Polish (TV4) - 20h
    ("Milestone 3", "feature", "[Analytics] API thống kê doanh thu thực thu (PAID - REFUND) theo tháng và theo danh mục", "N06", "GET /admin/analytics/revenue dùng SQL Aggregation tối ưu, trả đúng doanh thu ròng, không N+1.", "Cao", 4, "TV4"),
    ("Milestone 3", "feature", "[Analytics] API thống kê công nợ đặt cọc đang chờ đóng nốt & tỷ lệ lấp đầy (booked/max)", "N06", "Tổng hợp tổng tiền cọc đang giữ, tổng công nợ 70% còn phải thu và tỷ lệ lấp đầy từng đợt khởi hành.", "Cao", 4, "TV4"),
    ("Milestone 3", "dev task", "[QA] Viết Unit & E2E Test cho Reviews (QT6), Moderation và Analytics (N06)", "U12, A11-A12, N06", "Test chặn review khi chưa COMPLETED; test review HIDDEN không tính vào điểm TB; test số liệu doanh thu khớp DB.", "Cao", 4, "TV4"),
    ("Milestone 3", "dev task", "[QA] Kiểm tra độ phủ test (Coverage >= 80% các service lõi) và tối ưu tốc độ CI", "N10", "Báo cáo Jest coverage đạt >= 80% cho BookingService, PaymentService, AuthService, TourService.", "Cao", 4, "TV4"),
    ("Milestone 3", "dev task", "[Release] Tổng duyệt tích hợp toàn hệ thống (Full Regression Test qua Swagger & Docker)", "Nghiệm thu", "Chạy kịch bản End-to-End 40 chức năng trên môi trường Docker sạch; fix 100% bug tồn đọng trước buổi demo.", "Cao", 4, "TV4"),
]

all_tasks = tasks_m2 + tasks_m3
start_task_row = 16
end_task_row = start_task_row + len(all_tasks) - 1

# Verify sums in Python
m2_sum = sum(t[6] for t in tasks_m2)
m3_sum = sum(t[6] for t in tasks_m3)
assert m2_sum == 90, f"M2 sum is {m2_sum}, expected 90"
assert m3_sum == 78, f"M3 sum is {m3_sum}, expected 78"
assert all(t[6] <= 4 for t in all_tasks), "Found task > 4 hours!"

budget_rows = [
    ("Ngân sách Milestone 2 (MVP)", 90, "4 người × 8 ngày × 4h/ngày = 128h => 90h dev + 38h daily/review"),
    ("Ngân sách Milestone 3 (Chức năng còn lại & Nâng cao)", 78, "4 người × 7 ngày × 4h/ngày = 112h => 78h dev + 34h daily/review"),
    ("Tổng ngân sách", "=B6+B7", "168h dev / 240h tổng thời lượng nhóm 4 người"),
    ("Tổng ước lượng các task Milestone 2", f'=SUMIF(A{start_task_row}:A{end_task_row},"Milestone 2",G{start_task_row}:G{end_task_row})', "Tự động tính từ bảng 4.2 (phải khớp 90h)"),
    ("Tổng ước lượng các task Milestone 3", f'=SUMIF(A{start_task_row}:A{end_task_row},"Milestone 3",G{start_task_row}:G{end_task_row})', "Tự động tính từ bảng 4.2 (phải khớp 78h)"),
    ("Tổng ước lượng toàn bộ", f"=SUM(G{start_task_row}:G{end_task_row})", "Tự động tính từ bảng 4.2 (phải khớp 168h)"),
    ("Số task vượt 4 giờ", f'=COUNTIF(G{start_task_row}:G{end_task_row},">4")', "Bắt buộc bằng 0; task > 4h phải tách nhỏ")
]
for idx, (label, val, note) in enumerate(budget_rows):
    fill = fill_highlight if idx >= 3 else None
    write_row(ws4, r, [label, val, note], 9, font=font_bold if idx in [2, 5, 6] else font_regular, fill=fill, center_cols=[2], height=24)
    ws4.merge_cells(start_row=r, start_column=3, end_row=r, end_column=9)
    r += 1

r += 1
write_section(ws4, r, f"4.2. Danh sách Task chi tiết ({len(all_tasks)} tasks — Chia đều 4 thành viên TV1–TV4)", 9); r += 1
write_row(ws4, r, ["Milestone", "Loại issue", "Tiêu đề ticket", "Chức năng liên quan", "Tiêu chí hoàn thành (Acceptance Criteria)", "Độ ưu tiên", "Ước lượng (giờ)", "Phụ trách", "Link issue"], 9, font=font_header, fill=fill_header, center_cols=[1, 2, 4, 6, 7, 8, 9], height=26); r += 1

assert r == start_task_row, f"Row mismatch: r={r}, start_task_row={start_task_row}"

for t in all_tasks:
    fill = fill_m3 if t[0] == "Milestone 3" else None
    write_row(ws4, r, list(t) + ["[Gắn link Issue]"], 9, fill=fill, center_cols=[1, 2, 4, 6, 7, 8, 9], height=42)
    r += 1

ws4.column_dimensions["A"].width = 14
ws4.column_dimensions["B"].width = 12
ws4.column_dimensions["C"].width = 44
ws4.column_dimensions["D"].width = 18
ws4.column_dimensions["E"].width = 54
ws4.column_dimensions["F"].width = 13
ws4.column_dimensions["G"].width = 15
ws4.column_dimensions["H"].width = 12
ws4.column_dimensions["I"].width = 18

out_design = "8.2_Tai_Lieu_Thiet_Ke_Tour_Booking.xlsx"
wb.save(out_design)
print(f"Saved {out_design} with tabs: {wb.sheetnames} | M2={m2_sum}h, M3={m3_sum}h, Total={m2_sum+m3_sum}h, Tasks={len(all_tasks)}")
