import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Tour booking"

font_title = Font(name="Times New Roman", size=12, bold=True, color="000000")
font_section = Font(name="Times New Roman", size=11, bold=True, color="FFFFFF")
font_header = Font(name="Times New Roman", size=11, bold=True, color="000000")
font_regular = Font(name="Times New Roman", size=11, bold=False, color="000000")
font_bold = Font(name="Times New Roman", size=11, bold=True, color="000000")

fill_section = PatternFill(start_color="1F3864", end_color="1F3864", fill_type="solid")
fill_header = PatternFill(start_color="D9D9D9", end_color="D9D9D9", fill_type="solid")
fill_advanced = PatternFill(start_color="FBF4E6", end_color="FBF4E6", fill_type="solid")

thin = Side(border_style="thin", color="000000")
border = Border(left=thin, right=thin, top=thin, bottom=thin)

align_left = Alignment(horizontal="left", vertical="center", wrap_text=True)
align_center = Alignment(horizontal="center", vertical="center", wrap_text=True)

def add_row(row_idx, data, font=font_regular, fill=None, is_header=False):
    for col_idx in range(1, 7):
        val = data[col_idx - 1] if col_idx - 1 < len(data) else ""
        cell = ws.cell(row=row_idx, column=col_idx, value=val)
        cell.font = font
        if fill:
            cell.fill = fill
        cell.alignment = align_center if (is_header or col_idx in [1, 5]) else align_left
        cell.border = border

def add_section(row_idx, title):
    for col_idx in range(1, 7):
        cell = ws.cell(row=row_idx, column=col_idx, value=title if col_idx == 1 else "")
        cell.font = font_section
        cell.fill = fill_section
        cell.alignment = align_left
        cell.border = border

def add_blank(row_idx):
    for col_idx in range(1, 7):
        cell = ws.cell(row=row_idx, column=col_idx, value="")
        cell.border = border

r = 1
add_row(r, ["ĐỀ TÀI NHÓM 2 — HỆ THỐNG ĐẶT TOUR DU LỊCH, ĐẶT CỌC & THANH TOÁN (TOUR BOOKING SYSTEM)"], font=font_title)
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
ws.row_dimensions[r].height = 26
r += 1
add_blank(r); r += 1

# 1. Tổng quan hệ thống
add_section(r, "1. Tổng quan hệ thống")
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
r += 1
overview = (
    "Hệ thống phục vụ hoạt động tìm kiếm, đặt chỗ, đặt cọc và thanh toán tour du lịch trực tuyến cho doanh nghiệp lữ hành (quy mô nhóm 4 thành viên). "
    "Mỗi tour du lịch có nhiều đợt khởi hành (TourSchedule) với ngày đi/về, giá bán và giới hạn số chỗ độc lập. "
    "Khách hàng tra cứu tour, đặt chỗ kèm mã giảm giá (Voucher), lựa chọn đặt cọc 30% hoặc thanh toán toàn bộ 100%, theo dõi lịch sử giao dịch, hoàn tất thanh toán phần còn lại trước ngày khởi hành, hủy đơn theo chính sách hoàn tiền và viết đánh giá sau chuyến đi. "
    "Quản trị viên quản lý danh mục, tour, lịch khởi hành, mã giảm giá, xác nhận giao dịch đặt cọc/thanh toán, duyệt hoàn tiền, kiểm duyệt đánh giá và theo dõi thống kê doanh thu. "
    "Sản phẩm bàn giao là hệ thống REST API xây dựng bằng NestJS, TypeORM (MySQL/PostgreSQL), Redis & Bull Queue."
)
add_row(r, [overview])
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
ws.row_dimensions[r].height = 75
r += 1
add_blank(r); r += 1

# 2. Tác nhân và phạm vi
add_section(r, "2. Tác nhân và phạm vi")
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
r += 1
add_row(r, ["Tác nhân", "Mô tả"], font=font_header, fill=fill_header, is_header=True)
ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
r += 1

actors = [
    ("Guest", "Khách vãng lai chưa có tài khoản. Tra cứu danh mục, tìm kiếm/lọc tour và các đợt khởi hành còn chỗ, xem chi tiết lịch trình, xem đánh giá đã duyệt, đăng ký và kích hoạt tài khoản."),
    ("User", "Khách hàng đã kích hoạt tài khoản. Đăng nhập/đăng xuất, quản lý hồ sơ và avatar, lưu tour yêu thích, tạo đơn đặt tour (áp dụng voucher), thực hiện đặt cọc 30% hoặc thanh toán 100%, thanh toán phần còn lại, hủy đơn theo chính sách hoàn tiền, đánh giá tour sau khi hoàn thành."),
    ("Admin", "Quản trị viên hệ thống. Quản lý tài khoản người dùng (khóa/mở khóa), CRUD danh mục, tour, album ảnh, lịch khởi hành và mã giảm giá; quản lý đơn đặt tour, xác nhận thanh toán/đặt cọc, xử lý hoàn tiền, hoàn tất chuyến đi, kiểm duyệt đánh giá và xem thống kê doanh thu/công nợ.")
]
for a, d in actors:
    add_row(r, [a, d])
    ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
    ws.row_dimensions[r].height = 42
    r += 1

add_blank(r); r += 1
add_row(r, ["Ngoài phạm vi: Giao diện người dùng (Frontend Web/Mobile); Kết nối cổng thanh toán tiền thật (dùng luồng thanh toán chuyển khoản xác nhận thủ công / Mock Payment Gateway mô phỏng webhook chuẩn thực tế); Đăng nhập qua bên thứ ba (Google/Facebook OAuth); Chat trực tuyến thời gian thực."])
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
ws.row_dimensions[r].height = 40
r += 1
add_blank(r); r += 1

# 3. Luồng nghiệp vụ chính
add_section(r, "3. Luồng nghiệp vụ chính")
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
r += 1
add_row(r, ["Bước", "Nội dung"], font=font_header, fill=fill_header, is_header=True)
ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
r += 1

flows = [
    ("1.0", "Khách hàng tra cứu tour theo danh mục, địa điểm, khoảng giá, ngày khởi hành và xem số chỗ còn trống của từng đợt khởi hành (TourSchedule)."),
    ("2.0", "Khách hàng tạo đơn đặt tour cho một đợt khởi hành cụ thể, nhập số lượng khách, chọn hình thức thanh toán (DEPOSIT 30% hoặc FULL 100%) và áp dụng mã giảm giá (nếu có). Hệ thống kiểm tra chỗ trống bằng khóa dòng (FOR UPDATE), tạm giữ chỗ trong 24 giờ và ghi đơn ở trạng thái PENDING_PAYMENT."),
    ("3.0", "Khách hàng thực hiện giao dịch đặt cọc (30% tổng tiền) hoặc thanh toán 100% (tải ảnh minh chứng chuyển khoản hoặc gọi Mock Payment Callback). Quản trị viên xác nhận giao dịch (hoặc webhook tự xác nhận): đơn chuyển sang DEPOSITED (nếu đã cọc 30%) hoặc PAID (nếu đã thanh toán 100%)."),
    ("4.0", "Với đơn ở trạng thái DEPOSITED, khách hàng phải thanh toán nốt 70% còn lại (FINAL_PAYMENT) trước ngày khởi hành tối thiểu 3 ngày. Khi đủ 100%, đơn chuyển sang PAID. Hệ thống gửi email xác nhận vé qua Bull Queue."),
    ("5.0", "Nếu khách hàng không đặt cọc/thanh toán trong thời hạn giữ chỗ (24 giờ), hệ thống (hoặc Admin) tự động chuyển đơn sang EXPIRED và hoàn trả số chỗ đã giữ về lại TourSchedule."),
    ("6.0", "Khách hàng hủy đơn: hủy khi còn PENDING_PAYMENT không mất phí; hủy sau khi đã cọc/thanh toán sẽ áp dụng chính sách hoàn tiền theo số ngày trước khi khởi hành và sinh bản ghi giao dịch REFUND để Admin xác nhận hoàn tiền."),
    ("7.0", "Sau khi kết thúc ngày về (end_date), Admin xác nhận hoàn thành chuyến đi (COMPLETED). Khách hàng viết đánh giá (1–5 sao) cho tour đã đi; Admin kiểm duyệt đánh giá.")
]
for st, ct in flows:
    add_row(r, [st, ct])
    ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
    ws.row_dimensions[r].height = 42
    r += 1

add_blank(r); r += 1
add_row(r, ["Vòng đời đơn đặt tour (Booking): PENDING_PAYMENT → DEPOSITED → PAID → COMPLETED. Nhánh phụ: PENDING_PAYMENT → PAID → COMPLETED; PENDING_PAYMENT → EXPIRED (quá hạn giữ chỗ 24h); PENDING_PAYMENT / DEPOSITED / PAID → CANCELLED (kèm tạo giao dịch REFUND nếu đủ điều kiện hoàn tiền)."])
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
ws.row_dimensions[r].height = 42
r += 1
add_blank(r); r += 1

# 4. Quy tắc nghiệp vụ
add_section(r, "4. Quy tắc nghiệp vụ")
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
r += 1
add_row(r, ["Mã", "Nội dung quy tắc"], font=font_header, fill=fill_header, is_header=True)
ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
r += 1

rules = [
    ("QT1", "Chống quá tải chỗ (Anti-Overbooking): Tổng số người của các đơn ở trạng thái PENDING_PAYMENT, DEPOSITED, PAID trong một đợt khởi hành (TourSchedule) không được vượt quá max_participants. Bắt buộc kiểm tra và cập nhật booked_count trong Transaction dùng khóa dòng (SELECT ... FOR UPDATE)."),
    ("QT2", "Điều kiện đặt tour & Giữ chỗ: Số lượng khách mỗi đơn từ 1 đến 10 người và không vượt số chỗ còn trống. Chỉ được đặt các đợt khởi hành có status = OPEN và start_date cách thời điểm đặt tối thiểu 24 giờ. Đơn mới tạo có thời hạn giữ chỗ (hold_expires_at) là 24 giờ."),
    ("QT3", "Quy tắc Đặt cọc & Thanh toán: Số tiền đặt cọc bắt buộc bằng đúng 30% tổng tiền sau giảm giá (deposit_amount = ROUND(total_amount * 0.3)). Đơn ở trạng thái DEPOSITED phải hoàn tất thanh toán 70% còn lại trước ngày khởi hành ít nhất 3 ngày; tổng số tiền đã xác nhận (paid_amount) không được vượt quá total_amount."),
    ("QT4", "Chính sách Hủy đơn & Hoàn tiền: Khách hàng chỉ được hủy trước ngày khởi hành. (a) Hủy khi PENDING_PAYMENT: hoàn 0đ, nhả chỗ ngay; (b) Hủy trước ngày khởi hành >= 7 ngày: hoàn 80% số tiền đã đóng; (c) Hủy trước 3–6 ngày: hoàn 50% số tiền đã đóng; (d) Hủy dưới 3 ngày trước khởi hành: không hoàn tiền (0%). Không được hủy khi đơn đã COMPLETED hoặc đã khởi hành."),
    ("QT5", "Quy tắc Mã giảm giá (Voucher): Voucher chỉ áp dụng khi đang ACTIVE, nằm trong thời hạn [start_at, end_at], tổng đơn đạt min_order_amount và used_count < usage_limit. Tăng used_count trong cùng transaction tạo booking để tránh vượt giới hạn lượt dùng."),
    ("QT6", "Quy tắc Đánh giá (Review): Chỉ khách hàng có đơn ở trạng thái COMPLETED đối với tour tương ứng mới được viết đánh giá. Mỗi khách hàng chỉ đánh giá một tour tối đa 1 lần, điểm từ 1 đến 5 sao. Đánh giá mới mặc định ở trạng thái PENDING chờ Admin duyệt (hoặc ẩn)."),
    ("QT7", "Ràng buộc xóa tài nguyên: Không được xóa danh mục khi còn tour; không được xóa tour hoặc đợt khởi hành khi còn đơn đặt tour ở trạng thái PENDING_PAYMENT, DEPOSITED hoặc PAID."),
    ("QT8", "Quy tắc Tài khoản & Phiên đăng nhập: Tài khoản chưa kích hoạt (INACTIVE) hoặc bị khóa (LOCKED) không được đăng nhập, đặt tour, thanh toán hay đánh giá. Access Token sau khi đăng xuất bị đưa vào Redis Blacklist và Refresh Token bị thu hồi ngay lập tức.")
]
for code, desc in rules:
    add_row(r, [code, desc])
    ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
    ws.row_dimensions[r].height = 48
    r += 1

add_blank(r); r += 1

# 5. Danh sách chức năng
add_section(r, "5. Danh sách chức năng")
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
r += 1
add_row(r, ["Mã", "Vai trò", "Chức năng", "Mô tả & điều kiện", "Mức", "Kỹ thuật bắt buộc"], font=font_header, fill=fill_header, is_header=True)
r += 1

functions = [
    # Guest (5)
    ("G01", "Guest", "Đăng ký tài khoản", "Tạo tài khoản mới (status = INACTIVE), mật khẩu hash bằng bcrypt. Sinh token kích hoạt có hạn 24 giờ và trả về trong response (hoặc gửi qua mail queue).", "Cơ bản", "DTO & Validation; Xác thực & phân quyền"),
    ("G02", "Guest", "Kích hoạt tài khoản", "Kích hoạt tài khoản bằng token. Token sai hoặc hết hạn trả lỗi theo cấu trúc lỗi chuẩn.", "Cơ bản", "Xử lý lỗi tập trung"),
    ("G03", "Guest", "Xem danh mục tour", "Lấy danh sách danh mục tour hoạt động, kèm số lượng tour đang mở bán của mỗi danh mục.", "Cơ bản", "Entity & quan hệ (TypeORM)"),
    ("G04", "Guest", "Tìm kiếm & lọc danh sách tour", "Lọc theo danh mục, điểm đi/đến, khoảng giá, khoảng ngày khởi hành và từ khóa; phân trang và sắp xếp; hiển thị giá thấp nhất và điểm sao trung bình.", "Cơ bản", "Truy vấn & phân trang"),
    ("G05", "Guest", "Xem chi tiết tour & lịch khởi hành", "Trả về thông tin tour, lịch trình chi tiết, album ảnh, danh sách các đợt khởi hành còn chỗ (kèm số chỗ trống thực tế) và các đánh giá đã duyệt.", "Cơ bản", "Entity & quan hệ (TypeORM); Tối ưu truy vấn"),

    # User (13)
    ("U01", "User", "Đăng nhập", "Xác thực email và mật khẩu, trả Access Token + Refresh Token. Chặn tài khoản INACTIVE hoặc LOCKED (QT8).", "Cơ bản", "Xác thực & phân quyền"),
    ("U02", "User", "Đăng xuất & làm mới token", "Thu hồi Refresh Token trong DB và đưa Access Token vào Redis Blacklist theo TTL còn lại; cấp cặp token mới từ Refresh Token hợp lệ.", "Cơ bản", "Redis & Session; Xác thực & phân quyền"),
    ("U03", "User", "Xem & cập nhật hồ sơ cá nhân", "Xem thông tin tài khoản, avatar; chỉ cho phép sửa họ tên, số điện thoại của chính mình.", "Cơ bản", "Custom decorator & guard"),
    ("U04", "User", "Đổi mật khẩu", "Bắt buộc xác minh mật khẩu hiện tại trước khi cập nhật mật khẩu mới; thu hồi các phiên cũ.", "Cơ bản", "DTO & Validation"),
    ("U05", "User", "Lưu & xem danh sách tour yêu thích", "Thêm/bỏ tour vào danh sách yêu thích (quan hệ n-n) và xem danh sách yêu thích có phân trang.", "Cơ bản", "Entity & quan hệ (TypeORM); Phân trang"),
    ("U06", "User", "Kiểm tra & áp dụng mã giảm giá", "Kiểm tra hợp lệ của mã Voucher cho đơn đặt tour dự kiến và trả về số tiền được giảm theo QT5.", "Cơ bản", "DTO & Validation; Business Logic"),
    ("U07", "User", "Tạo đơn đặt tour (Booking)", "Kiểm tra QT1, QT2, QT5, QT8. Chọn đợt khởi hành, số người, phương thức (DEPOSIT 30% / FULL 100%), voucher. Khóa dòng FOR UPDATE tăng booked_count, tạo đơn PENDING_PAYMENT kèm hạn giữ chỗ 24h trong 1 Transaction.", "Cơ bản", "Transaction (Pessimistic Lock); DTO & Validation"),
    ("U08", "User", "Xem danh sách & chi tiết đơn đặt tour", "Lọc đơn của chính mình theo trạng thái và khoảng ngày; xem chi tiết lịch sử thanh toán của đơn. Truy cập đơn người khác trả 403.", "Cơ bản", "Truy vấn & phân trang; Guard phân quyền"),
    ("U09", "User", "Tạo yêu cầu đặt cọc / thanh toán", "Khách hàng tạo giao dịch DEPOSIT (30%), FULL_PAYMENT (100%) hoặc FINAL_PAYMENT (70% còn lại) theo QT3; hỗ trợ gửi mã tham chiếu chuyển khoản hoặc thanh toán qua Mock Gateway.", "Cơ bản", "Transaction; DTO & Validation"),
    ("U10", "User", "Xem lịch sử giao dịch thanh toán", "Xem danh sách các lần đặt cọc, thanh toán phần còn lại và hoàn tiền thuộc các đơn của mình.", "Cơ bản", "Entity & quan hệ (TypeORM)"),
    ("U11", "User", "Hủy đơn đặt tour & tính hoàn tiền", "Áp dụng QT4. Hủy đơn trước ngày đi, hoàn trả số chỗ về TourSchedule trong Transaction; tự động tính số tiền hoàn theo mốc ngày và sinh giao dịch REFUND (trạng thái PENDING) nếu có hoàn tiền.", "Cơ bản", "Transaction; Xử lý lỗi tập trung"),
    ("U12", "User", "Viết đánh giá tour đã hoàn thành", "Áp dụng QT6. Chấm điểm 1–5 sao và nhận xét cho tour có đơn COMPLETED. Mặc định trạng thái PENDING chờ duyệt.", "Cơ bản", "Entity & quan hệ (TypeORM); Validation"),
    ("U13", "User", "Tải lên ảnh đại diện (Avatar)", "Upload ảnh đại diện cá nhân (jpg/png/webp <= 5MB), lưu theo bảng đa hình attachments.", "Cơ bản", "Upload & lưu trữ file (Multer)"),

    # Admin (12)
    ("A01", "Admin", "Quản lý người dùng", "Xem danh sách người dùng, tìm kiếm từ khóa, lọc theo vai trò/trạng thái, phân trang và xem chi tiết.", "Cơ bản", "Truy vấn & phân trang"),
    ("A02", "Admin", "Khóa / Mở khóa tài khoản", "Cập nhật trạng thái ACTIVE/LOCKED (QT8). Khi khóa tự động thu hồi toàn bộ Refresh Token của user.", "Cơ bản", "Xác thực & phân quyền"),
    ("A03", "Admin", "Quản lý danh mục tour", "CRUD danh mục tour, tự sinh slug duy nhất. Xóa tuân thủ QT7.", "Cơ bản", "Entity & quan hệ (TypeORM)"),
    ("A04", "Admin", "Quản lý tour du lịch", "CRUD thông tin tour (tiêu đề, slug, lịch trình, giá gốc, điểm đi/đến, trạng thái). Xóa tuân thủ QT7.", "Cơ bản", "Entity & quan hệ (TypeORM); DTO"),
    ("A05", "Admin", "Quản lý lịch khởi hành (TourSchedule)", "Thêm, sửa, đóng/mở và xóa đợt khởi hành cho từng tour (ngày đi/về, giá đợt, max_participants). Xóa tuân thủ QT7.", "Cơ bản", "Entity & quan hệ (TypeORM); Validation"),
    ("A06", "Admin", "Quản lý mã giảm giá (Voucher)", "Tạo, sửa, vô hiệu hóa mã giảm giá (theo % hoặc số tiền cố định, giới hạn lượt dùng, thời gian hiệu lực).", "Cơ bản", "DTO & Validation"),
    ("A07", "Admin", "Xem danh sách & chi tiết đơn đặt tour", "Lọc toàn bộ đơn theo trạng thái, tour, lịch khởi hành, khách hàng, khoảng ngày đặt; xem đầy đủ các giao dịch cọc/thanh toán kèm theo.", "Cơ bản", "Truy vấn & phân trang"),
    ("A08", "Admin", "Xác nhận giao dịch đặt cọc / thanh toán", "Xác nhận giao dịch PENDING → PAID trong Transaction: cộng dồn paid_amount, tự động chuyển booking sang DEPOSITED (nếu đủ 30%) hoặc PAID (nếu đủ 100%) theo QT3; kích hoạt gửi email xác nhận.", "Cơ bản", "Transaction; Background Queue"),
    ("A09", "Admin", "Từ chối giao dịch thanh toán / hủy đơn", "Từ chối giao dịch thanh toán không hợp lệ (bắt buộc nhập lý do) hoặc xử lý hủy đơn quá hạn giữ chỗ/quá hạn thanh toán phần còn lại để giải phóng chỗ.", "Cơ bản", "Transaction; DTO & Validation"),
    ("A10", "Admin", "Xác nhận hoàn tiền (Refund)", "Xác nhận đã hoàn tiền cho các giao dịch REFUND đang PENDING kèm mã tham chiếu chuyển khoản hoàn tiền và gửi mail thông báo.", "Cơ bản", "Transaction; Background Queue"),
    ("A11", "Admin", "Xác nhận hoàn thành chuyến đi", "Chuyển hàng loạt đơn PAID của đợt khởi hành đã kết thúc sang trạng thái COMPLETED để mở quyền đánh giá cho khách.", "Cơ bản", "Transaction; Business Logic"),
    ("A12", "Admin", "Kiểm duyệt đánh giá", "Duyệt (APPROVED) hoặc ẩn (HIDDEN) đánh giá của khách. Chỉ đánh giá APPROVED mới tính vào điểm sao trung bình của tour.", "Cơ bản", "Entity & quan hệ (TypeORM)"),

    # Nâng cao (10)
    ("N01", "Admin", "Tải lên & xóa album ảnh tour", "Upload nhiều ảnh cho tour qua Multer (jpg/png/webp <= 5MB), lưu ngoài mã nguồn và quản lý qua bảng đa hình attachments; xóa ảnh đồng bộ xóa tệp vật lý.", "Nâng cao", "Upload & lưu trữ file"),
    ("N02", "Hệ thống", "Hàng đợi gửi email nền (Bull Queue)", "Tích hợp @nestjs/bull + Redis gửi email HTML tự động khi kích hoạt tài khoản, xác nhận đặt cọc, xác nhận thanh toán đủ và xác nhận hoàn tiền (có cơ chế retry).", "Nâng cao", "Background Job & Queue"),
    ("N03", "Hệ thống", "Tự động hủy đơn quá hạn giữ chỗ", "Tác vụ nền (Bull Delayed Job / Cron) tự động quét các đơn PENDING_PAYMENT vượt quá hold_expires_at (24h), chuyển sang EXPIRED và hoàn chỗ về TourSchedule trong Transaction.", "Nâng cao", "Scheduler / Delayed Queue; Transaction"),
    ("N04", "Hệ thống", "Mock Payment Webhook (Idempotency)", "Endpoint mô phỏng webhook từ cổng thanh toán kèm xác thực chữ ký (HMAC signature) và cơ chế Idempotency Key chống cộng tiền 2 lần khi webhook gửi lặp.", "Nâng cao", "Idempotency; Security & Transaction"),
    ("N05", "Hệ thống", "Caching Redis cho danh sách tour", "Cache-Aside bằng Redis cho API tìm kiếm/danh sách tour nổi bật (TTL 10 phút); tự động xóa cache (Invalidation) khi Admin cập nhật tour hoặc lịch khởi hành.", "Nâng cao", "Redis Caching"),
    ("N06", "Admin", "Thống kê doanh thu, công nợ cọc & lấp đầy", "Tổng hợp doanh thu thực thu (PAID - REFUND), tổng tiền cọc đang chờ thanh toán nốt, tỷ lệ lấp đầy (booked/max) theo tháng và theo danh mục. Tránh N+1 và có index tối ưu.", "Nâng cao", "Tối ưu truy vấn & Aggregation"),
    ("N07", "Hệ thống", "Ghi log Request/Response & Rate Limit", "LoggingInterceptor ghi thời gian xử lý + Correlation ID xuyên suốt request; tích hợp @nestjs/throttler giới hạn tần suất gọi API chống Brute-Force/DDoS.", "Nâng cao", "Interceptor & Logging; Security"),
    ("N08", "Hệ thống", "Custom Decorator & Guard dùng lại", "Bộ decorator @CurrentUser(), @Roles(), @Public() kết hợp JwtAuthGuard, ActiveUserGuard và RolesGuard dùng chung toàn hệ thống.", "Nâng cao", "Custom decorator & guard"),
    ("N09", "Hệ thống", "Health check & Graceful shutdown", "Endpoint /health kiểm tra trạng thái kết nối Database và Redis; đóng kết nối an toàn (graceful shutdown) khi nhận tín hiệu SIGTERM/SIGINT.", "Nâng cao", "Vận hành cơ bản (DevOps)"),
    ("N10", "Hệ thống", "Kiểm thử nghiệp vụ lõi (Unit & E2E)", "Unit test mock repository cho BookingService & PaymentService bao phủ đủ nhánh vi phạm QT1–QT5; E2E test kiểm chứng luồng đặt tour → cọc → thanh toán đủ → hủy/hoàn tiền và chống overbooking.", "Nâng cao", "Kiểm thử nâng cao (Jest & Supertest)")
]

for fn in functions:
    fill = fill_advanced if fn[4] == "Nâng cao" else None
    add_row(r, list(fn), fill=fill)
    ws.row_dimensions[r].height = 42
    r += 1

add_blank(r); r += 1
add_row(r, ["Tổng: 30 chức năng mức Cơ bản, 10 chức năng mức Nâng cao (Tổng cộng 40 chức năng — phù hợp đồ án thực tập nhóm 4 người)."], font=font_bold)
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
r += 1
add_blank(r); r += 1

# 6. Thực thể dữ liệu
add_section(r, "6. Thực thể dữ liệu")
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
r += 1
add_row(r, ["Danh sách dưới đây nêu 11 thực thể cốt lõi và quan hệ của hệ thống."])
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
r += 1
add_row(r, ["Thực thể", "Vai trò trong nghiệp vụ", "Quan hệ"], font=font_header, fill=fill_header, is_header=True)
ws.merge_cells(start_row=r, start_column=3, end_row=r, end_column=6)
r += 1

entities = [
    ("User", "Tài khoản khách hàng và quản trị viên, mang trạng thái kích hoạt (INACTIVE/ACTIVE/LOCKED) và vai trò", "1-n RefreshToken, Booking, Review, Payment (verified_by); n-n Tour qua user_favorites; đa hình với Attachment (avatar)"),
    ("RefreshToken", "Lưu trữ refresh token dạng hash phục vụ cấp mới và thu hồi phiên đăng nhập", "n-1 User"),
    ("Category", "Danh mục phân loại tour (Tour biển, Tour núi, Tour văn hóa, Nghỉ dưỡng...)", "1-n Tour"),
    ("Tour", "Thông tin chung của tour du lịch (tiêu đề, slug, lịch trình, giá gốc, điểm đi/đến)", "n-1 Category; 1-n TourSchedule, Review; n-n User (favorites); đa hình với Attachment (album ảnh)"),
    ("TourSchedule", "Đợt khởi hành cụ thể của một tour (ngày đi, ngày về, giá đợt, số chỗ tối đa, số chỗ đã đặt)", "n-1 Tour; 1-n Booking"),
    ("Voucher", "Mã giảm giá áp dụng khi đặt tour (% hoặc số tiền cố định, hạn dùng, giới hạn lượt)", "1-n Booking"),
    ("Booking", "Đơn đặt tour, lưu tổng tiền, tiền cọc 30%, tiền đã đóng, hạn giữ chỗ 24h và trạng thái vòng đời", "n-1 User, TourSchedule, Voucher (nullable); 1-n Payment, Review"),
    ("Payment", "Giao dịch tài chính của đơn đặt tour: đặt cọc (DEPOSIT), thanh toán phần còn lại (FINAL_PAYMENT), thanh toán đủ (FULL_PAYMENT) và hoàn tiền (REFUND)", "n-1 Booking, User (verified_by); đa hình với Attachment (ảnh chuyển khoản)"),
    ("Review", "Đánh giá sao (1–5) và bình luận của khách sau khi hoàn thành tour (status: PENDING/APPROVED/HIDDEN)", "n-1 User, Tour, Booking"),
    ("UserFavorite", "Bảng nối lưu danh sách tour yêu thích của từng khách hàng", "n-1 User, Tour (Khóa chính kép user_id + tour_id)"),
    ("Attachment", "Quản lý tệp tin ảnh theo mô hình đa hình (User avatar, Tour album, Payment minh chứng chuyển khoản)", "Đa hình theo (attachable_type, attachable_id)")
]
for e, role, rel in entities:
    add_row(r, [e, role, rel])
    ws.merge_cells(start_row=r, start_column=3, end_row=r, end_column=6)
    ws.row_dimensions[r].height = 36
    r += 1

add_blank(r); r += 1

# 7. Tiêu chí nghiệm thu
add_section(r, "7. Tiêu chí nghiệm thu đề bài")
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
r += 1

criteria = [
    "• Toàn bộ 30 chức năng mức Cơ bản gọi được và trả kết quả đúng chuẩn qua Swagger UI (/api/docs).",
    "• Mỗi quy tắc từ QT1 đến QT8 có ít nhất một test case kiểm chứng trường hợp hợp lệ và trường hợp vi phạm.",
    "• Luồng Đặt cọc 30% → Thanh toán 70% còn lại → Hủy đơn tính hoàn tiền (80%/50%/0%) hoạt động chính xác tuyệt đối về số học và trạng thái trong Transaction.",
    "• Chạy docker compose up trên máy sạch (chỉ cài Docker) dựng đủ hệ thống gồm NestJS API, Database và Redis.",
    "• Toàn bộ unit test và e2e test chạy pass bằng một lệnh (npm run test && npm run test:e2e).",
    "• Pull Request gửi Trainer review có GitHub Actions CI chạy thành công: lint, build và toàn bộ test đều pass.",
    "• Nhóm 4 học viên hoàn thành thêm toàn bộ 10 chức năng mức Nâng cao (N01–N10)."
]
for c in criteria:
    add_row(r, [c])
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
    ws.row_dimensions[r].height = 24
    r += 1

ws.column_dimensions["A"].width = 14.0
ws.column_dimensions["B"].width = 30.0
ws.column_dimensions["C"].width = 38.0
ws.column_dimensions["D"].width = 58.0
ws.column_dimensions["E"].width = 14.0
ws.column_dimensions["F"].width = 42.0

out_path = "8.1_File_Requirement_Tour_Booking.xlsx"
wb.save(out_path)
print(f"Saved {out_path} with {r-1} rows!")
