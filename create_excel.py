import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

wb = openpyxl.Workbook()

# Fonts
font_title = Font(name="Times New Roman", size=12, bold=True, color="000000")
font_section = Font(name="Times New Roman", size=11, bold=True, color="FFFFFF")
font_table_header = Font(name="Times New Roman", size=11, bold=True, color="000000")
font_regular = Font(name="Times New Roman", size=11, bold=False, color="000000")
font_bold = Font(name="Times New Roman", size=11, bold=True, color="000000")
font_italic = Font(name="Times New Roman", size=10, italic=True, color="555555")

# Fills
fill_section = PatternFill(start_color="1F3864", end_color="1F3864", fill_type="solid")
fill_table_header = PatternFill(start_color="D9D9D9", end_color="D9D9D9", fill_type="solid")
fill_advanced = PatternFill(start_color="FBF4E6", end_color="FBF4E6", fill_type="solid")
fill_deliverable = PatternFill(start_color="E2EFDA", end_color="E2EFDA", fill_type="solid")
fill_sub_header = PatternFill(start_color="BDD7EE", end_color="BDD7EE", fill_type="solid")

# Borders
thin_side = Side(border_style="thin", color="000000")
thin_border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

# Alignments
align_left = Alignment(horizontal="left", vertical="center", wrap_text=True)
align_center = Alignment(horizontal="center", vertical="center", wrap_text=True)

def style_row(ws, row_idx, data, max_cols=6, font=font_regular, fill=None, align=align_left, border=thin_border, is_header=False):
    for col_idx in range(1, max_cols + 1):
        val = data[col_idx - 1] if col_idx - 1 < len(data) else ""
        cell = ws.cell(row=row_idx, column=col_idx, value=val)
        cell.font = font
        if fill:
            cell.fill = fill
        cell.alignment = align_center if (is_header or (col_idx == 1 and len(str(val)) <= 8)) else align
        cell.border = border

def add_section_header(ws, row_idx, title, max_cols=6):
    for col_idx in range(1, max_cols + 1):
        val = title if col_idx == 1 else ""
        cell = ws.cell(row=row_idx, column=col_idx, value=val)
        cell.font = font_section
        cell.fill = fill_section
        cell.alignment = align_left
        cell.border = thin_border

def add_empty_row(ws, row_idx, max_cols=6):
    for col_idx in range(1, max_cols + 1):
        cell = ws.cell(row=row_idx, column=col_idx, value="")
        cell.border = thin_border

# ==========================================
# SHEET 1: 8.1 File requirement
# ==========================================
ws1 = wb.active
ws1.title = "8.1 File requirement"

r1 = 1
style_row(ws1, r1, ["ĐỀ TÀI: HỆ THỐNG ĐẶT TOUR DU LỊCH (TOUR BOOKING SYSTEM) — FILE REQUIREMENT", "", "", "", "", ""], font=font_title)
r1 += 1
add_empty_row(ws1, r1)
r1 += 1

# 1. Tổng quan hệ thống
add_section_header(ws1, r1, "1. Tổng quan hệ thống")
r1 += 1
overview_text = (
    "Hệ thống Tour Booking System là nền tảng quản lý và cung cấp dịch vụ đặt tour du lịch trực tuyến. "
    "Khách vãng lai và người dùng dễ dàng tìm kiếm, lọc tour theo ngày khởi hành, khoảng giá, địa điểm, xem chi tiết lịch trình và đánh giá thực tế. "
    "Khách hàng đã đăng nhập có thể gửi yêu cầu đặt tour, theo dõi trạng thái booking và tự hủy yêu cầu khi chưa được duyệt. "
    "Quản trị viên quản lý danh mục tour, nội dung tour, album ảnh, kiểm soát đánh giá và xét duyệt/từ chối các đơn đặt tour. "
    "Tác vụ nền (Bull Queue + Redis) tự động kích hoạt gửi email thông báo khi đơn được phê duyệt/từ chối. "
    "Sản phẩm bàn giao là hệ thống REST API xây dựng trên NestJS, MySQL (TypeORM), Redis & Bull Queue."
)
style_row(ws1, r1, [overview_text, "", "", "", "", ""])
r1 += 1
add_empty_row(ws1, r1)
r1 += 1

# 2. Tác nhân và phạm vi
add_section_header(ws1, r1, "2. Tác nhân và phạm vi")
r1 += 1
style_row(ws1, r1, ["Tác nhân", "Mô tả", "", "", "", ""], font=font_table_header, fill=fill_table_header, is_header=True)
r1 += 1
actors = [
    ("Guest", "Khách vãng lai chưa có tài khoản. Tìm kiếm, lọc tour theo ngày/giá/địa điểm, xem chi tiết tour, xem đánh giá, đăng ký tài khoản."),
    ("User", "Khách hàng đã có tài khoản. Đăng nhập, cập nhật hồ sơ cá nhân/đổi mật khẩu, upload avatar, tạo yêu cầu đặt tour, theo dõi lịch sử đặt tour, hủy đơn khi còn pending, viết đánh giá tour đã tham gia."),
    ("Admin", "Quản trị viên hệ thống. Quản lý danh mục tour, CRUD tour và tải lên album ảnh, quản lý xét duyệt/từ chối đơn đặt tour, quản lý tài khoản người dùng (khóa/mở khóa), kiểm duyệt đánh giá (ẩn/hiện)."),
]
for act, desc in actors:
    style_row(ws1, r1, [act, desc, "", "", "", ""])
    r1 += 1

add_empty_row(ws1, r1)
r1 += 1
out_of_scope = "Ngoài phạm vi: Giao diện người dùng (Frontend); Tích hợp cổng thanh toán thực tế (VNPAY/Momo); Đăng nhập qua bên thứ ba (Google/Facebook OAuth); Chat trực tuyến thời gian thực."
style_row(ws1, r1, [out_of_scope, "", "", "", "", ""])
r1 += 1
add_empty_row(ws1, r1)
r1 += 1

# 3. Luồng nghiệp vụ chính
add_section_header(ws1, r1, "3. Luồng nghiệp vụ chính")
r1 += 1
style_row(ws1, r1, ["Bước", "Nội dung", "", "", "", ""], font=font_table_header, fill=fill_table_header, is_header=True)
r1 += 1
flows = [
    ("1.0", "Khách hàng tìm kiếm, xem danh sách và chi tiết tour, lịch trình, số chỗ còn trống và đánh giá từ khách trước."),
    ("2.0", "Khách hàng đăng nhập, gửi yêu cầu đặt tour (Booking) kèm số lượng người và ghi chú. Hệ thống ghi nhận trạng thái CHỜ DUYỆT (pending) và tính tổng tiền tạm tính."),
    ("3.0", "Quản trị viên xem danh sách đặt tour, kiểm tra tình trạng số chỗ khả dụng và phê duyệt (approved) hoặc từ chối (rejected) kèm lý do."),
    ("4.0", "Khi đơn được duyệt hoặc từ chối, hệ thống kích hoạt Bull Queue đẩy tác vụ gửi email thông báo tự động đến email khách hàng."),
    ("5.0", "Khách hàng có thể chủ động hủy đơn đặt tour khi đơn còn ở trạng thái CHỜ DUYỆT (pending). Đơn đã duyệt không thể tự hủy."),
    ("6.0", "Khách hàng sau khi hoàn thành chuyến đi (đơn ở trạng thái approved) có quyền viết đánh giá, chấm điểm sao (1-5 sao) cho tour đó. Admin có quyền kiểm duyệt ẩn/xóa đánh giá.")
]
for step, content in flows:
    style_row(ws1, r1, [step, content, "", "", "", ""])
    r1 += 1

add_empty_row(ws1, r1)
r1 += 1
lifecycle = "Vòng đời đơn đặt tour: CHỜ DUYỆT (pending) → ĐÃ DUYỆT (approved). Nhánh phụ: CHỜ DUYỆT (pending) → TỪ CHỐI (rejected); CHỜ DUYỆT (pending) → ĐÃ HỦY (cancelled)."
style_row(ws1, r1, [lifecycle, "", "", "", "", ""])
r1 += 1
add_empty_row(ws1, r1)
r1 += 1

# 4. Quy tắc nghiệp vụ
add_section_header(ws1, r1, "4. Quy tắc nghiệp vụ")
r1 += 1
style_row(ws1, r1, ["Mã", "Nội dung quy tắc", "", "", "", ""], font=font_table_header, fill=fill_table_header, is_header=True)
r1 += 1
rules = [
    ("QT1", "Tổng số người của các đơn đặt tour ở trạng thái ĐÃ DUYỆT (approved) và CHỜ DUYỆT (pending) không được vượt quá số lượng khách tối đa (max_participants) của tour. Kiểm tra tính toàn vẹn bằng Database Transaction và khóa dòng (Pessimistic Lock / FOR UPDATE)."),
    ("QT2", "Mỗi đơn đặt tour phải có số lượng khách từ 1 đến số chỗ còn trống của tour. Ngày khởi hành của tour phải lớn hơn thời điểm đặt tour ít nhất 24 giờ."),
    ("QT3", "Khách hàng chỉ được phép tự hủy đơn đặt tour khi đơn đang ở trạng thái CHỜ DUYỆT (pending). Khi đơn đã chuyển sang approved hoặc rejected, khách hàng không thể hủy qua API."),
    ("QT4", "Chỉ những khách hàng đã có ít nhất một đơn đặt tour ĐÃ DUYỆT (approved) đối với tour đó mới có quyền viết đánh giá và chấm điểm sao. Mỗi khách hàng chỉ được đánh giá 1 lần cho mỗi tour (có thể chỉnh sửa)."),
    ("QT5", "Không được xóa danh mục khi còn tour thuộc danh mục đó; không được xóa hoặc chuyển tour sang trạng thái closed/draft khi còn đơn đặt tour đang ở trạng thái pending hoặc approved."),
    ("QT6", "Quản trị viên khi từ chối đơn đặt tour (rejected) bắt buộc phải nhập lý do từ chối để hệ thống gửi kèm trong email thông báo cho khách hàng."),
    ("QT7", "Tài khoản bị khóa (blocked) hoặc chưa kích hoạt không thể đăng nhập, không thể đặt tour và không thể viết đánh giá. Token JWT đã đăng xuất sẽ bị đưa vào Redis Blacklist và vô hiệu hóa ngay lập tức.")
]
for code, desc in rules:
    style_row(ws1, r1, [code, desc, "", "", "", ""])
    r1 += 1

add_empty_row(ws1, r1)
r1 += 1

# 5. Danh sách chức năng
add_section_header(ws1, r1, "5. Danh sách chức năng")
r1 += 1
style_row(ws1, r1, ["Mã", "Vai trò", "Chức năng", "Mô tả & điều kiện", "Mức", "Kỹ thuật bắt buộc"], font=font_table_header, fill=fill_table_header, is_header=True)
r1 += 1

functions = [
    ("G01", "Guest", "Đăng ký tài khoản", "Tạo tài khoản mới, mật khẩu mã hóa bcrypt (salt rounds 10). Kiểm tra tính duy nhất của email.", "Cơ bản", "DTO & Validation; Xác thực & phân quyền"),
    ("G02", "Guest", "Xem danh mục tour", "Lấy danh sách toàn bộ các danh mục tour hoạt động, kèm số lượng tour theo từng danh mục.", "Cơ bản", "Entity & quan hệ (TypeORM)"),
    ("G03", "Guest", "Xem danh sách tour", "Lọc theo danh mục, khoảng giá (minPrice, maxPrice), khoảng ngày khởi hành (startDate, endDate), điểm đón và từ khóa; hỗ trợ phân trang và sắp xếp.", "Cơ bản", "Truy vấn & phân trang"),
    ("G04", "Guest", "Xem chi tiết tour", "Trả về thông tin chi tiết tour: lịch trình, giá, số chỗ tối đa, số chỗ còn trống thực tế, album ảnh và danh sách đánh giá hợp lệ.", "Cơ bản", "Entity & quan hệ (TypeORM); Tối ưu truy vấn"),
    ("G05", "Guest", "Xem đánh giá của tour", "Danh sách đánh giá đã duyệt của tour, hiển thị điểm sao, bình luận, tên tác giả, ngày đánh giá và điểm trung bình.", "Cơ bản", "Entity & quan hệ (TypeORM)"),
    ("U01", "User", "Đăng nhập", "Xác thực bằng email và mật khẩu, trả về JWT Access Token. Tài khoản bị khóa (blocked) không được đăng nhập.", "Cơ bản", "Xác thực & phân quyền"),
    ("U02", "User", "Đăng xuất", "Vô hiệu hóa Access Token bằng cách lưu vào Redis Blacklist với thời gian sống (TTL) bằng thời gian hết hạn còn lại của token.", "Cơ bản", "Redis Cache & Session; Xác thực & phân quyền"),
    ("U03", "User", "Xem thông tin cá nhân", "Xem thông tin tài khoản hiện tại, ảnh đại diện, vai trò.", "Cơ bản", "Custom decorator & guard; Xác thực & phân quyền"),
    ("U04", "User", "Cập nhật thông tin cá nhân", "Cập nhật họ tên, số điện thoại của chính mình.", "Cơ bản", "DTO & Validation; Custom decorator & guard"),
    ("U05", "User", "Đổi mật khẩu", "Yêu cầu nhập đúng mật khẩu hiện tại trước khi thiết lập mật khẩu mới.", "Cơ bản", "DTO & Validation"),
    ("U06", "User", "Tạo đơn đặt tour (Booking)", "Áp dụng QT1, QT2. Kiểm tra số chỗ còn trống, tính tổng tiền, tạo đơn với trạng thái pending. Thực hiện trong Database Transaction.", "Cơ bản", "Transaction; DTO & Validation"),
    ("U07", "User", "Xem lịch sử đặt tour", "Xem danh sách các đơn đặt tour của cá nhân, lọc theo trạng thái (pending, approved, rejected, cancelled), có phân trang.", "Cơ bản", "Truy vấn & phân trang; Custom decorator & guard"),
    ("U08", "User", "Xem chi tiết đơn đặt tour", "Xem chi tiết vé, thông tin tour, số người, tổng tiền. Truy cập đơn của người khác phải trả về lỗi 403 Forbidden.", "Cơ bản", "Custom decorator & guard; Xác thực & phân quyền"),
    ("U09", "User", "Hủy đơn đặt tour", "Áp dụng QT3. Khách hàng tự hủy đơn khi còn ở trạng thái pending. Trả về lỗi 400 nếu đơn đã được duyệt hoặc từ chối.", "Cơ bản", "Xử lý lỗi tập trung; Entity & quan hệ (TypeORM)"),
    ("U10", "User", "Đánh giá tour đã đi", "Áp dụng QT4. Chấm điểm 1-5 sao và viết bình luận. Kiểm tra điều kiện có đơn đặt tour approved. Lưu unique (user_id, tour_id).", "Cơ bản", "Entity & quan hệ (TypeORM); DTO & Validation"),
    ("U11", "User", "Cập nhật / Xóa đánh giá", "Cho phép người dùng sửa nội dung đánh giá hoặc xóa đánh giá của chính mình.", "Cơ bản", "Entity & quan hệ (TypeORM); Custom decorator & guard"),
    ("A01", "Admin", "Quản lý người dùng", "Xem danh sách người dùng hệ thống, tìm kiếm theo tên/email, lọc theo vai trò và trạng thái, có phân trang.", "Cơ bản", "Truy vấn & phân trang; Xác thực & phân quyền"),
    ("A02", "Admin", "Khóa / Mở khóa tài khoản", "Chuyển đổi trạng thái tài khoản giữa active và blocked. Áp dụng QT7.", "Cơ bản", "Xác thực & phân quyền"),
    ("A03", "Admin", "Quản lý danh mục tour", "Thêm mới, chỉnh sửa, xóa danh mục tour. Áp dụng QT5 (không xóa danh mục khi còn tour). Tự động sinh slug.", "Cơ bản", "Entity & quan hệ (TypeORM); DTO & Validation"),
    ("A04", "Admin", "Thêm mới tour", "Tạo tour mới kèm danh mục, tiêu đề, slug, lịch trình chi tiết, giá vé, số chỗ tối đa, điểm xuất phát, ngày đi/về.", "Cơ bản", "Entity & quan hệ (TypeORM); DTO & Validation"),
    ("A05", "Admin", "Cập nhật tour", "Sửa thông tin tour, cập nhật trạng thái (draft, published, closed).", "Cơ bản", "Entity & quan hệ (TypeORM); DTO & Validation"),
    ("A06", "Admin", "Xóa tour", "Xóa tour khỏi hệ thống. Áp dụng QT5 (không xóa tour khi có đơn đặt đang hiệu lực).", "Cơ bản", "Entity & quan hệ (TypeORM); Xử lý lỗi tập trung"),
    ("A07", "Admin", "Xem danh sách đơn đặt tour", "Lấy danh sách tất cả các đơn đặt tour toàn hệ thống, lọc theo tour, khách hàng, trạng thái, khoảng ngày đặt; có phân trang.", "Cơ bản", "Truy vấn & phân trang"),
    ("A08", "Admin", "Xem chi tiết đơn đặt tour", "Xem đầy đủ thông tin khách hàng, số điện thoại, tour, số lượng người, tổng tiền, lịch sử trạng thái đơn.", "Cơ bản", "Entity & quan hệ (TypeORM)"),
    ("A09", "Admin", "Phê duyệt đơn đặt tour", "Kiểm tra lại QT1 trong Transaction, cập nhật trạng thái sang approved, kích hoạt gửi email thông báo.", "Cơ bản", "Transaction; Background Job & Queue"),
    ("A10", "Admin", "Từ chối đơn đặt tour", "Áp dụng QT6. Bắt buộc nhập lý do từ chối, cập nhật trạng thái rejected, kích hoạt gửi email thông báo.", "Cơ bản", "DTO & Validation; Background Job & Queue"),
    ("A11", "Admin", "Quản lý và kiểm duyệt đánh giá", "Xem toàn bộ đánh giá, ẩn hoặc xóa các bình luận tiêu cực/vi phạm chính sách.", "Cơ bản", "Entity & quan hệ (TypeORM)"),
    ("A12", "Admin", "Thống kê doanh thu và lượt đặt", "Thống kê tổng số đơn đặt, tỷ lệ duyệt/hủy, tổng doanh thu theo tháng và theo từng danh mục tour.", "Cơ bản", "Tối ưu truy vấn"),
    ("N01", "Admin / User", "Tải lên ảnh avatar & album tour", "Upload ảnh an toàn qua Multer. Validate whitelist (jpeg, png, webp), giới hạn tối đa 5MB, lưu trữ theo mô hình quan hệ đa hình (Polymorphic Attachment).", "Nâng cao", "Upload & lưu trữ file"),
    ("N02", "Hệ thống", "Gửi email thông báo qua Bull Queue", "Tích hợp @nestjs/bull và Redis xử lý hàng đợi bất đồng bộ. Gửi email template HTML đẹp mắt khi đơn được duyệt hoặc từ chối mà không làm block HTTP response.", "Nâng cao", "Background Job & Queue"),
    ("N03", "Hệ thống", "Bộ nhớ đệm Redis cho danh sách tour", "Áp dụng chiến lược Cache-Aside lưu trữ kết quả danh sách tour trang chủ / tour nổi bật. Tự động xóa cache (Invalidate) khi Admin cập nhật dữ liệu tour.", "Nâng cao", "Redis Caching"),
    ("N04", "Hệ thống", "Chống N+1 Query & Tối ưu truy vấn", "Sử dụng QueryBuilder leftJoinAndSelect và batch fetching qua toán tử In(...), mapping dữ liệu O(1) trong bộ nhớ khi lấy tour kèm category, album ảnh và đánh giá.", "Nâng cao", "Tối ưu truy vấn"),
    ("N05", "Hệ thống", "Giới hạn tần suất gọi API (Rate Limiting)", "Sử dụng @nestjs/throttler giới hạn tối đa 60 req/phút cho public endpoints và 10 req/phút cho Auth endpoints phòng chống tấn công DDoS & Brute-Force.", "Nâng cao", "Bảo mật nâng cao"),
    ("N06", "Hệ thống", "Ghi log hệ thống & Interceptor toàn cục", "Interceptor ghi log request/response kèm thời gian thực thi (execution time) và Correlation ID để truy vết lỗi xuyên suốt.", "Nâng cao", "Interceptor & logging"),
    ("N07", "Hệ thống", "Decorator & Guard tái sử dụng", "Xây dựng bộ Custom Decorator @CurrentUser(), @Roles('admin', 'user'), @Public() kết hợp JwtAuthGuard và RolesGuard dùng chung toàn hệ thống.", "Nâng cao", "Custom decorator & guard"),
    ("N08", "Hệ thống", "Kiểm thử tự động nghiệp vụ lõi (Unit/E2E Test)", "Viết bộ kiểm thử Unit tests (mock repository) cho Service đặt tour và phê duyệt tour; E2E tests bao phủ luồng Auth, Booking và Concurrency check vi phạm QT1.", "Nâng cao", "Kiểm thử nâng cao"),
]

for func in functions:
    fill = fill_advanced if func[4] == "Nâng cao" else None
    style_row(ws1, r1, list(func), fill=fill)
    r1 += 1

add_empty_row(ws1, r1)
r1 += 1
summary_func = "Tổng: 28 chức năng mức Cơ bản, 8 chức năng mức Nâng cao."
style_row(ws1, r1, [summary_func, "", "", "", "", ""])
r1 += 1
add_empty_row(ws1, r1)
r1 += 1

# 6. Thực thể dữ liệu
add_section_header(ws1, r1, "6. Thực thể dữ liệu")
r1 += 1
style_row(ws1, r1, ["Thực thể", "Vai trò trong nghiệp vụ", "Quan hệ", "", "", ""], font=font_table_header, fill=fill_table_header, is_header=True)
r1 += 1
entities = [
    ("User", "Quản lý thông tin tài khoản người dùng, vai trò (admin, user), trạng thái (active, blocked)", "1-n Bookings, 1-n Reviews, 1-n Attachments (Avatar)"),
    ("Category", "Phân loại danh mục tour (Tour biển, Tour núi, Tour văn hóa...)", "1-n Tours"),
    ("Tour", "Thông tin tour du lịch, lịch trình, giá vé, số chỗ tối đa, điểm xuất phát, thời gian khởi hành", "n-1 Category, 1-n Bookings, 1-n Reviews, 1-n Attachments (Album ảnh)"),
    ("Booking", "Đơn đặt tour của khách hàng, số lượng người, tổng tiền, trạng thái (pending, approved, rejected, cancelled), ghi chú", "n-1 User, n-1 Tour"),
    ("Review", "Nhận xét và điểm đánh giá sao (1-5 sao) của khách hàng cho tour đã trải nghiệm", "n-1 User, n-1 Tour (Unique user_id, tour_id)"),
    ("Attachment", "Quản lý tệp tin ảnh theo mô hình đa hình (Polymorphic), lưu URL, mime-type, kích thước", "Đa hình (attachable_type = User | Tour, attachable_id = id)")
]
for ent, role, rel in entities:
    style_row(ws1, r1, [ent, role, rel, "", "", ""])
    r1 += 1

add_empty_row(ws1, r1)
r1 += 1

# 7. Tiêu chí nghiệm thu đề bài
add_section_header(ws1, r1, "7. Tiêu chí nghiệm thu đề bài")
r1 += 1
acceptance_criteria = [
    "• Toàn bộ 28 chức năng mức Cơ bản và 8 chức năng mức Nâng cao gọi được và trả kết quả đúng định dạng qua Swagger UI (/api/docs).",
    "• Mỗi quy tắc nghiệp vụ từ QT1 đến QT7 có ít nhất một test case kiểm chứng trường hợp thành công và trường hợp vi phạm lỗi.",
    "• Cơ chế Transaction và khóa dòng (Pessimistic Lock) giải quyết triệt để vấn đề Overbooking khi nhiều người dùng cùng đặt chỗ đồng thời.",
    "• Tiến trình gửi email thông báo hoạt động ổn định trên Redis & Bull Queue, không gây nghẽn luồng xử lý HTTP chính.",
    "• Dự án khởi chạy dễ dàng thông qua docker-compose up (bao gồm MySQL, Redis và NestJS App).",
    "• Toàn bộ unit test và e2e test chạy pass bằng một lệnh (npm run test, npm run test:e2e).",
    "• Mã nguồn sạch sẽ, không lộ hash password trong response (áp dụng ClassSerializerInterceptor), đạt độ phủ kiểm thử nghiệp vụ lõi.",
    "• Học viên hoàn thành đầy đủ các chức năng nâng cao (Upload đa hình, Redis cache, Bull queue, Rate limit, Log correlation id)."
]
for crit in acceptance_criteria:
    style_row(ws1, r1, [crit, "", "", "", "", ""])
    r1 += 1

add_empty_row(ws1, r1)
r1 += 1

# 8. Bàn giao & Tài liệu dự án
add_section_header(ws1, r1, "8. Bàn giao & Tài liệu dự án")
r1 += 1
style_row(ws1, r1, ["Mục", "Tên tài liệu / Hạng mục", "Mô tả chi tiết nội dung bàn giao", "Định dạng & Công nghệ", "Liên kết tham chiếu (Repository)", ""], font=font_table_header, fill=fill_table_header, is_header=True)
r1 += 1

deliverables = [
    ("8.1", "File requirement (Đặc tả yêu cầu & API)", "Đặc tả chi tiết nghiệp vụ Tour Booking, Ma trận vai trò (Actor Matrix), Quy tắc nghiệp vụ QT1-QT7, Danh sách 36 chức năng (Cơ bản + Nâng cao), Thiết kế Cơ sở dữ liệu ERD, Chi tiết tất cả API Endpoints và Roadmap 10 ngày.", "Excel Sheet + Markdown", "https://github.com/Nhat2005p/booking-tour/blob/main/REQUIREMENT.md"),
    ("8.2", "Tài liệu thiết kế (System Design Document)", "Sơ đồ kiến trúc tổng thể (Modular Monolith, Gateway, Queue, Cache), Cấu trúc thư mục NestJS chuẩn, Biểu đồ Sequence các luồng trọng yếu (JWT Blacklist, Booking concurrency, Duyệt đơn & Bull Queue gửi mail ngầm, Review validation), Chiến lược chống N+1 Query & Caching Redis.", "Mermaid Diagrams + Markdown", "https://github.com/Nhat2005p/booking-tour/blob/main/DESIGN.md")
]
for item, name, desc, fmt, link in deliverables:
    style_row(ws1, r1, [item, name, desc, fmt, link, ""], fill=fill_deliverable)
    r1 += 1

ws1.column_dimensions["A"].width = 13.0
ws1.column_dimensions["B"].width = 34.5
ws1.column_dimensions["C"].width = 46.5
ws1.column_dimensions["D"].width = 56.0
ws1.column_dimensions["E"].width = 15.0
ws1.column_dimensions["F"].width = 52.0

# ==========================================
# SHEET 2: 8.2 Tài liệu thiết kế
# ==========================================
ws2 = wb.create_sheet(title="8.2 Tài liệu thiết kế")

r2 = 1
style_row(ws2, r2, ["TÀI LIỆU THIẾT KẾ HỆ THỐNG (SOFTWARE DESIGN DOCUMENT) — TOUR BOOKING SYSTEM", "", "", "", "", ""], max_cols=6, font=font_title)
r2 += 1
add_empty_row(ws2, r2, max_cols=6)
r2 += 1

# 1. Tổng quan Kiến trúc Hệ thống
add_section_header(ws2, r2, "1. Kiến trúc Hệ thống Tổng thể (System Architecture)", max_cols=6)
r2 += 1
style_row(ws2, r2, ["Tầng kiến trúc (Layer)", "Thành phần (Components)", "Công nghệ sử dụng", "Mô tả vai trò & Trách nhiệm", "", ""], max_cols=6, font=font_table_header, fill=fill_table_header, is_header=True)
r2 += 1
arch_layers = [
    ("Client Layer", "Web Browser, Admin Dashboard, Mobile App, Postman", "HTML5 / React / Flutter / HTTP Client", "Gửi yêu cầu RESTful HTTP đến Backend; tiếp nhận phản hồi JSON.", "", ""),
    ("Security & Gateway Layer", "CORS, Helmet, Throttler, Global ValidationPipe, Guards", "NestJS Guards, class-validator, @nestjs/throttler", "Chống tấn công bảo mật cơ bản, giới hạn tần suất request (Rate Limit), xác thực JWT Token và kiểm tra phân quyền RBAC (@Roles).", "", ""),
    ("Application Core Layer", "AuthModule, UsersModule, CategoriesModule, ToursModule, BookingsModule, ReviewsModule, UploadsModule", "NestJS (TypeScript), Modular Monolith Architecture", "Tách module độc lập, Controller định tuyến & validate DTO; Service thực thi Business Logic; Data Sanitization qua ClassSerializer.", "", ""),
    ("Async Background Layer", "Bull Queue Producer, Bull Queue Consumer (Worker), MailerService", "Redis, @nestjs/bull, Nodemailer (SMTP)", "Xử lý tác vụ gửi email thông báo phê duyệt/từ chối booking chạy nền không block luồng xử lý HTTP, cơ chế tự động thử lại (Retry).", "", ""),
    ("Data Persistence Layer", "MySQL / MariaDB Database, TypeORM DataSource", "TypeORM, MySQL Server", "Lưu trữ dữ liệu quan hệ, quản lý migrations, thực hiện transactions và cơ chế khóa bi quan (Pessimistic Locking / FOR UPDATE).", "", ""),
    ("Cache & Session Layer", "Redis In-Memory Database", "Redis (ioredis)", "Lưu trữ Token Blacklist khi logout; Cache-aside danh sách Tour nổi bật/trang chủ; Invalidation tự động khi có CUD tour.", "", ""),
    ("Static Storage Layer", "Thư mục /public/uploads (hoặc Cloudinary)", "Multer, ServeStaticModule", "Lưu trữ tệp tin ảnh avatar và album tour; quản lý theo mô hình quan hệ đa hình Polymorphic.", "", "")
]
for item in arch_layers:
    style_row(ws2, r2, list(item), max_cols=6)
    r2 += 1

add_empty_row(ws2, r2, max_cols=6)
r2 += 1

# 2. Cấu trúc Thư mục Dự án Chuẩn NestJS
add_section_header(ws2, r2, "2. Thiết kế Cấu trúc Thư mục Mã nguồn (Project Directory Structure)", max_cols=6)
r2 += 1
style_row(ws2, r2, ["Thư mục / Tệp tin", "Ý nghĩa & Quy ước thiết kế", "", "", "", ""], max_cols=6, font=font_table_header, fill=fill_table_header, is_header=True)
r2 += 1
folder_structure = [
    ("src/common/constants/", "Chứa các enum toàn cục: UserRole (admin, user), BookingStatus (pending, approved, rejected, cancelled), QueueName.", "", "", "", ""),
    ("src/common/decorators/", "Custom Decorators: @CurrentUser() lấy thông tin user từ request, @Roles('admin') khai báo quyền hạn, @Public() bỏ qua guard.", "", "", "", ""),
    ("src/common/guards/", "JwtAuthGuard (xác thực token + kiểm tra Redis blacklist), RolesGuard (kiểm tra vai trò người dùng).", "", "", "", ""),
    ("src/common/filters/", "GlobalExceptionFilter: Bắt toàn bộ HttpException và unhandled errors, trả về chuẩn {statusCode, errorCode, message, timestamp, path}.", "", "", "", ""),
    ("src/common/interceptors/", "TransformInterceptor chuẩn hóa response; LoggingInterceptor ghi log request/response kèm correlationId và thời gian thực thi.", "", "", "", ""),
    ("src/config/", "Quản lý biến môi trường an toàn qua ConfigModule (@nestjs/config) và TypeORM DataSource options.", "", "", "", ""),
    ("src/database/migrations/", "Tập hợp các file TypeORM migration quản lý sự thay đổi schema CSDL theo thời gian.", "", "", "", ""),
    ("src/database/seeds/", "Script sinh dữ liệu mẫu ban đầu: tài khoản admin mặc định, danh mục, các tour mẫu và album ảnh.", "", "", "", ""),
    ("src/modules/*/", "Mỗi module nghiệp vụ (auth, users, categories, tours, bookings, reviews, uploads, mail) độc lập gồm controller, service, entity, dto.", "", "", "", "")
]
for fld, desc, _, _, _, _ in folder_structure:
    style_row(ws2, r2, [fld, desc, "", "", "", ""], max_cols=6)
    r2 += 1

add_empty_row(ws2, r2, max_cols=6)
r2 += 1

# 3. Thiết kế Cơ sở Dữ liệu & Chi tiết các Bảng
add_section_header(ws2, r2, "3. Thiết kế Cơ sở Dữ liệu & Đặc tả Bảng (Database Schema & Table Specifications)", max_cols=6)
r2 += 1
style_row(ws2, r2, ["Tên bảng", "Tên cột", "Kiểu dữ liệu", "Ràng buộc (Constraints / Keys)", "Mô tả trường dữ liệu", "Quyết định thiết kế"], max_cols=6, font=font_table_header, fill=fill_table_header, is_header=True)
r2 += 1

db_tables = [
    # users
    ("users", "id", "INT", "PK, AUTO_INCREMENT", "Mã người dùng duy nhất", "Định danh tài khoản"),
    ("users", "email", "VARCHAR(255)", "UNIQUE, NOT NULL", "Email đăng nhập hệ thống", "Đánh UNIQUE index tra cứu O(1)"),
    ("users", "password", "VARCHAR(255)", "NOT NULL", "Mật khẩu đã được mã hóa", "Dùng bcrypt salt 10, @Exclude()"),
    ("users", "name", "VARCHAR(255)", "NOT NULL", "Họ và tên người dùng", "Bắt buộc điền"),
    ("users", "phone", "VARCHAR(20)", "NULLABLE", "Số điện thoại liên hệ", "Dùng khi xác nhận booking"),
    ("users", "role", "VARCHAR(50)", "DEFAULT 'user'", "Vai trò: 'admin' | 'user'", "Kiểm soát qua RolesGuard"),
    ("users", "status", "VARCHAR(50)", "DEFAULT 'active'", "Trạng thái: 'active' | 'blocked'", "Chặn đăng nhập nếu blocked (QT7)"),
    
    # categories
    ("categories", "id", "INT", "PK, AUTO_INCREMENT", "Mã danh mục tour", "Khóa chính"),
    ("categories", "name", "VARCHAR(255)", "NOT NULL", "Tên danh mục (Biển, Núi, Văn hóa)", "Hiển thị bộ lọc"),
    ("categories", "slug", "VARCHAR(255)", "UNIQUE, NOT NULL", "URL thân thiện danh mục", "Tạo slug tự động"),
    
    # tours
    ("tours", "id", "INT", "PK, AUTO_INCREMENT", "Mã định danh tour", "Khóa chính"),
    ("tours", "category_id", "INT", "FK -> categories(id) RESTRICT", "Danh mục của tour", "Không cho xóa danh mục khi còn tour (QT5)"),
    ("tours", "title", "VARCHAR(255)", "NOT NULL", "Tiêu đề chuyến du lịch", "Tìm kiếm theo từ khóa"),
    ("tours", "slug", "VARCHAR(255)", "UNIQUE, NOT NULL", "Đường dẫn URL tour", "Tra cứu chi tiết theo slug"),
    ("tours", "price", "DECIMAL(12,2)", "NOT NULL", "Giá vé cho 1 người lớn", "Index kết hợp phục vụ lọc giá"),
    ("tours", "max_participants", "INT", "DEFAULT 20, NOT NULL", "Số lượng khách tối đa", "Dùng kiểm tra sức chứa (QT1)"),
    ("tours", "departure_location", "VARCHAR(255)", "NOT NULL", "Điểm đón và khởi hành", "Lọc theo địa điểm"),
    ("tours", "start_date", "DATETIME", "NOT NULL", "Thời gian bắt đầu tour", "Index phục vụ lọc ngày đi"),
    ("tours", "end_date", "DATETIME", "NOT NULL", "Thời gian kết thúc tour", "Tính thời lượng chuyến đi"),
    ("tours", "status", "VARCHAR(50)", "DEFAULT 'published'", "'draft' | 'published' | 'closed'", "Chỉ published mới được đặt"),
    
    # bookings
    ("bookings", "id", "INT", "PK, AUTO_INCREMENT", "Mã đơn đặt tour", "Khóa chính"),
    ("bookings", "user_id", "INT", "FK -> users(id) CASCADE", "Khách hàng thực hiện đặt tour", "Truy vấn lịch sử cá nhân"),
    ("bookings", "tour_id", "INT", "FK -> tours(id) RESTRICT", "Tour được đặt", "Khóa FOR UPDATE kiểm tra chỗ trống"),
    ("bookings", "num_people", "INT", "NOT NULL, MIN 1", "Số lượng vé đăng ký", "Cộng dồn kiểm tra max_participants"),
    ("bookings", "total_price", "DECIMAL(12,2)", "NOT NULL", "Tổng tiền = price * num_people", "Lưu giá chốt tại thời điểm đặt"),
    ("bookings", "status", "VARCHAR(50)", "DEFAULT 'pending'", "'pending' | 'approved' | 'rejected' | 'cancelled'", "State Machine: pending -> approved/rejected"),
    ("bookings", "note", "TEXT", "NULLABLE", "Ghi chú khách hàng", "Yêu cầu đặc biệt về bữa ăn, đưa đón"),
    
    # reviews
    ("reviews", "id", "INT", "PK, AUTO_INCREMENT", "Mã đánh giá", "Khóa chính"),
    ("reviews", "user_id", "INT", "FK -> users(id) CASCADE", "Người viết nhận xét", "Unique index [user_id, tour_id]"),
    ("reviews", "tour_id", "INT", "FK -> tours(id) CASCADE", "Tour được nhận xét", "Tính điểm trung bình"),
    ("reviews", "rating", "TINYINT", "CHECK (rating BETWEEN 1 AND 5)", "Điểm đánh giá từ 1 đến 5 sao", "Kiểm tra điều kiện đơn approved (QT4)"),
    ("reviews", "comment", "TEXT", "NOT NULL", "Nội dung nhận xét chi tiết", "Admin có quyền ẩn/xóa (A11)"),
    
    # attachments
    ("attachments", "id", "VARCHAR(36)", "PK (UUID)", "Mã tệp tin", "Tránh trùng lặp tên file"),
    ("attachments", "attachable_type", "VARCHAR(100)", "NOT NULL", "'User' (Avatar) | 'Tour' (Album)", "Mô hình quan hệ đa hình Polymorphic"),
    ("attachments", "attachable_id", "INT", "NOT NULL", "ID của bản ghi cha tương ứng", "Index kết hợp [attachable_type, attachable_id]"),
    ("attachments", "url", "VARCHAR(500)", "NOT NULL", "Đường dẫn tĩnh phục vụ ảnh", "Whitelist jpg, png, webp <= 5MB")
]

for row in db_tables:
    style_row(ws2, r2, list(row), max_cols=6)
    r2 += 1

add_empty_row(ws2, r2, max_cols=6)
r2 += 1

# 4. Đặc tả chi tiết các API Endpoints
add_section_header(ws2, r2, "4. Đặc tả chi tiết các API Endpoints (API Specification)", max_cols=6)
r2 += 1
style_row(ws2, r2, ["Module", "Method & Endpoint", "Quyền hạn (Auth)", "Dữ liệu đầu vào (Payload / Params)", "Mã phản hồi HTTP", "Mô tả nghiệp vụ & Ràng buộc"], max_cols=6, font=font_table_header, fill=fill_table_header, is_header=True)
r2 += 1

api_endpoints = [
    # Auth
    ("Auth", "POST /api/auth/register", "Guest", "{ email, password, name, phone }", "201 Created, 400 Bad Request", "Đăng ký tài khoản mới; mã hóa bcrypt; kiểm tra email duy nhất."),
    ("Auth", "POST /api/auth/login", "Guest", "{ email, password }", "200 OK, 401 Unauthorized", "Xác thực tài khoản; kiểm tra status active; trả JWT accessToken."),
    ("Auth", "POST /api/auth/logout", "User / Admin", "Header: Bearer Token", "200 OK, 401 Unauthorized", "Thu hồi token bằng cách ghi vào Redis Blacklist với TTL tương ứng."),
    ("Auth", "GET /api/auth/profile", "User / Admin", "Header: Bearer Token", "200 OK, 401 Unauthorized", "Trả về thông tin profile người dùng đang đăng nhập qua @CurrentUser()."),
    
    # Users
    ("Users", "PATCH /api/users/profile", "User / Admin", "{ name, phone }", "200 OK, 400 Bad Request", "Người dùng tự cập nhật thông tin cá nhân của chính mình."),
    ("Users", "PATCH /api/users/password", "User / Admin", "{ currentPassword, newPassword }", "200 OK, 400 Bad Request", "Đổi mật khẩu; bắt buộc kiểm tra đúng currentPassword."),
    ("Users", "GET /api/admin/users", "Admin", "Query: ?search=&role=&status=&page=&limit=", "200 OK, 403 Forbidden", "Danh sách người dùng hệ thống có phân trang và lọc theo trạng thái."),
    ("Users", "PATCH /api/admin/users/:id/status", "Admin", "{ status: 'active' | 'blocked' }", "200 OK, 404 Not Found", "Khóa hoặc mở khóa tài khoản; chặn đăng nhập nếu blocked (QT7)."),
    
    # Categories
    ("Categories", "GET /api/categories", "Public", "None", "200 OK", "Lấy toàn bộ danh mục tour du lịch kèm số lượng tour mỗi mục."),
    ("Categories", "POST /api/categories", "Admin", "{ name, description }", "201 Created, 400 Bad Request", "Tạo danh mục mới; tự động sinh slug; kiểm tra unique."),
    ("Categories", "PATCH /api/categories/:id", "Admin", "{ name, description }", "200 OK, 404 Not Found", "Cập nhật thông tin danh mục theo ID."),
    ("Categories", "DELETE /api/categories/:id", "Admin", "Param: id", "200 OK, 409 Conflict", "Xóa danh mục; kiểm tra QT5 (không cho xóa khi còn tour liên quan)."),
    
    # Tours
    ("Tours", "GET /api/tours", "Public", "Query: ?category=&minPrice=&maxPrice=&startDate=&search=&page=", "200 OK", "Lọc tour nhiều tiêu chí; cache Redis 10 phút; chống N+1 query."),
    ("Tours", "GET /api/tours/:slug", "Public", "Param: slug", "200 OK, 404 Not Found", "Chi tiết tour: lịch trình, số chỗ còn trống, album ảnh, danh sách đánh giá."),
    ("Tours", "POST /api/tours", "Admin", "{ categoryId, title, itinerary, price, maxParticipants, startDate... }", "201 Created, 400 Bad Request", "Tạo tour mới; tự sinh slug; xóa cache danh sách tour liên quan."),
    ("Tours", "PATCH /api/tours/:id", "Admin", "{ title, price, maxParticipants, status... }", "200 OK, 404 Not Found", "Cập nhật tour; xóa cache danh sách tour liên quan."),
    ("Tours", "DELETE /api/tours/:id", "Admin", "Param: id", "200 OK, 409 Conflict", "Xóa tour; kiểm tra QT5 (chặn xóa nếu có booking pending/approved)."),
    
    # Bookings
    ("Bookings", "POST /api/bookings", "User", "{ tourId, numPeople, note }", "201 Created, 400 Bad Request", "Đặt tour; kiểm tra QT1, QT2 trong Transaction với khóa dòng FOR UPDATE."),
    ("Bookings", "GET /api/bookings/my", "User", "Query: ?status=&page=&limit=", "200 OK, 401 Unauthorized", "Xem lịch sử các đơn đặt tour của cá nhân, sắp xếp mới nhất."),
    ("Bookings", "GET /api/bookings/:id", "User / Admin", "Param: id", "200 OK, 403 Forbidden", "Chi tiết đơn đặt tour; kiểm tra quyền sở hữu đơn đặt."),
    ("Bookings", "PATCH /api/bookings/:id/cancel", "User", "Param: id", "200 OK, 400 Bad Request", "Khách tự hủy đơn khi status == 'pending' (QT3)."),
    ("Bookings", "GET /api/admin/bookings", "Admin", "Query: ?tourId=&status=&search=&page=", "200 OK, 403 Forbidden", "Quản lý toàn bộ danh sách booking toàn hệ thống."),
    ("Bookings", "PATCH /api/admin/bookings/:id/status", "Admin", "{ status: 'approved' | 'rejected', rejectReason? }", "200 OK, 400 Bad Request", "Duyệt/từ chối đơn; đẩy job Bull Queue gửi mail thông báo nền."),
    
    # Reviews
    ("Reviews", "GET /api/tours/:slug/reviews", "Public", "Param: slug, Query: ?page=&limit=", "200 OK", "Lấy danh sách review đã duyệt của tour, điểm trung bình."),
    ("Reviews", "POST /api/tours/:slug/reviews", "User", "{ rating, comment }", "201 Created, 403 Forbidden", "Viết đánh giá; kiểm tra QT4 (phải có booking approved trước đó)."),
    ("Reviews", "DELETE /api/reviews/:id", "Admin / User", "Param: id", "200 OK, 403 Forbidden", "Xóa nhận xét vi phạm hoặc do chính người dùng tự xóa."),
    
    # Uploads
    ("Uploads", "POST /api/uploads/avatar", "User / Admin", "Multipart Form: file (image)", "201 Created, 400 Bad Request", "Upload avatar cá nhân; whitelist jpeg/png/webp <= 5MB; lưu Attachments."),
    ("Uploads", "POST /api/uploads/tour/:id/gallery", "Admin", "Multipart Form: files[] (images)", "201 Created, 400 Bad Request", "Upload album nhiều ảnh cho tour du lịch.")
]

for ep in api_endpoints:
    style_row(ws2, r2, list(ep), max_cols=6)
    r2 += 1

add_empty_row(ws2, r2, max_cols=6)
r2 += 1

# 5. Thiết kế Luồng Trình tự & Quyết định Kỹ thuật
add_section_header(ws2, r2, "5. Thiết kế Luồng Trình tự & Xử lý Trọng yếu (Sequence Diagrams & Key Flows)", max_cols=6)
r2 += 1
style_row(ws2, r2, ["Luồng nghiệp vụ", "Các bước xử lý tuần tự chi tiết", "Cơ chế kỹ thuật áp dụng", "Xử lý lỗi & Ngoại lệ", "", ""], max_cols=6, font=font_table_header, fill=fill_table_header, is_header=True)
r2 += 1

flows_design = [
    ("5.1. Xác thực & Đăng xuất an toàn (JWT + Redis Blacklist)", 
     "1. User gửi POST /auth/login -> API kiểm tra bcrypt hash password -> sinh JWT Token (payload: userId, role).\n2. Khi gọi API được bảo vệ -> JwtAuthGuard đọc token -> kiểm tra token trong Redis Blacklist -> nếu có trả 401 Unauthorized.\n3. Khi User đăng xuất -> API đọc exp của token -> ghi key 'blacklist:{token}' vào Redis với TTL = exp - now.", 
     "Redis In-Memory Key-Value với TTL tự động hủy sau khi hết hạn.", 
     "401 Unauthorized nếu token không hợp lệ hoặc đã nằm trong Blacklist.", "", ""),
    
    ("5.2. Đặt Tour & Kiểm soát Tranh chấp (Concurrency Lock)", 
     "1. Bắt đầu Database Transaction -> Thực thi SELECT * FROM tours WHERE id = :id FOR UPDATE (Khóa dòng dữ liệu tour).\n2. Tính tổng số vé đã đặt: SUM(num_people) WHERE tour_id = :id AND status IN ('approved', 'pending').\n3. Kiểm tra: nếu (currentBooked + numPeople > max_participants) -> Rollback & trả lỗi 400 Bad Request.\n4. Nếu còn đủ chỗ: INSERT INTO bookings status='pending' -> Commit Transaction.", 
     "Pessimistic Locking (FOR UPDATE) trong TypeORM Transaction.", 
     "Rollback toàn bộ giao dịch nếu thiếu chỗ hoặc có lỗi phát sinh.", "", ""),
     
    ("5.3. Duyệt Đơn & Gửi Email ngầm (Bull Queue + Redis)", 
     "1. Admin gọi PATCH /admin/bookings/:id/status (approved / rejected).\n2. Cập nhật trạng thái booking trong CSDL -> ghi nhận thành công.\n3. BookingProducer đẩy 1 job vào Redis Bull Queue: queue.add('send-booking-email', { bookingId, status, userEmail }).\n4. HTTP API phản hồi ngay lập tức 200 OK (< 50ms).\n5. Bull Consumer (Worker) ở tiến trình nền nhận job -> render HTML template -> gửi email qua SMTP Nodemailer -> retry tối đa 3 lần nếu lỗi mạng.", 
     "@nestjs/bull + Redis Queue, Async Background Job Processing.", 
     "Cơ chế Exponential Backoff Retry nếu SMTP Server tạm thời mất kết nối.", "", ""),
     
    ("5.4. Đánh giá Tour & Ràng buộc Nghiệp vụ", 
     "1. User gửi POST /tours/:slug/reviews kèm rating (1-5) và comment.\n2. Service tìm tour theo slug -> lấy tourId.\n3. Query kiểm tra: SELECT COUNT(*) FROM bookings WHERE user_id = :userId AND tour_id = :tourId AND status = 'approved'.\n4. Nếu count == 0 -> throw ForbiddenException (chưa từng hoàn thành chuyến đi).\n5. Nếu count > 0 -> INSERT / UPDATE vào bảng reviews (áp dụng unique constraint).", 
     "TypeORM QueryBuilder kết hợp Unique Index [user_id, tour_id].", 
     "403 Forbidden nếu chưa đi tour; 400 Bad Request nếu điểm rating ngoài khoảng 1..5.", "", "")
]

for f_name, f_steps, f_tech, f_err, _, _ in flows_design:
    style_row(ws2, r2, [f_name, f_steps, f_tech, f_err, "", ""], max_cols=6)
    r2 += 1

add_empty_row(ws2, r2, max_cols=6)
r2 += 1

# 6. Chiến lược Kỹ thuật & Phi chức năng
add_section_header(ws2, r2, "6. Chiến lược Kỹ thuật & Phi chức năng (Technical Strategies)", max_cols=6)
r2 += 1
style_row(ws2, r2, ["Hạng mục kỹ thuật", "Chiến lược thiết kế & Hiện thực hóa", "Mục tiêu đạt được", "", "", ""], max_cols=6, font=font_table_header, fill=fill_table_header, is_header=True)
r2 += 1

strategies = [
    ("Chống N+1 Query (Performance)", "Tuyệt đối không query dữ liệu con (category, images, reviews) trong vòng lặp for. Áp dụng QueryBuilder leftJoinAndSelect hoặc batch fetching gom nhóm bằng Map O(1).", "Giảm 90% số lượng truy vấn xuống database khi lấy danh sách tour/review.", "", "", ""),
    ("Caching Strategy (Redis)", "Lưu trữ cache kết quả danh sách tour trang chủ và tour nổi bật với TTL 10 phút. Áp dụng cơ chế Cache Invalidation xóa key tours_* khi Admin thực hiện Create/Update/Delete tour.", "Phản hồi API danh sách tour dưới 10ms, giảm tải cho MySQL Server.", "", "", ""),
    ("Bảo mật & Phân quyền (Security)", "Mã hóa mật khẩu 1 chiều bằng bcrypt (salt 10). Dùng ClassSerializerInterceptor + plainToInstance giấu password khỏi JSON response. Bảo vệ endpoint qua JwtAuthGuard và RolesGuard RBAC.", "Tuyệt đối không lộ mật khẩu, ngăn chặn truy cập trái phép vào tài nguyên admin.", "", "", ""),
    ("Giới hạn tần suất (Rate Limiting)", "Tích hợp @nestjs/throttler: Giới hạn 60 requests/phút cho các API công khai; giới hạn 10 requests/phút cho API đăng nhập/đăng ký.", "Ngăn chặn tấn công Brute-force mật khẩu và tấn công từ chối dịch vụ (DDoS).", "", "", ""),
    ("Xử lý lỗi tập trung & Logging", "Cấu hình GlobalExceptionFilter toàn cục bắt mọi lỗi và chuẩn hóa cấu trúc JSON {statusCode, errorCode, message, timestamp, path}. LoggingInterceptor ghi log kèm CorrelationId.", "Dễ dàng truy vết lỗi (traceability) và trải nghiệm API đồng nhất cho client.", "", "", "")
]

for item in strategies:
    style_row(ws2, r2, list(item), max_cols=6)
    r2 += 1

ws2.column_dimensions["A"].width = 16.0
ws2.column_dimensions["B"].width = 36.0
ws2.column_dimensions["C"].width = 46.0
ws2.column_dimensions["D"].width = 56.0
ws2.column_dimensions["E"].width = 20.0
ws2.column_dimensions["F"].width = 48.0

output_file = "Nhom2_MockProject_NodeJS_Tour-booking.xlsx"
wb.save(output_file)
print(f"File {output_file} created successfully with 2 sheets: {wb.sheetnames}!")
