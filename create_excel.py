import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

wb = openpyxl.Workbook()
# Default sheet
ws = wb.active
ws.title = "Tour booking"

# Fonts
font_title = Font(name="Times New Roman", size=11, bold=True, color="000000")
font_section = Font(name="Times New Roman", size=11, bold=True, color="FFFFFF")
font_table_header = Font(name="Times New Roman", size=11, bold=True, color="000000")
font_regular = Font(name="Times New Roman", size=11, bold=False, color="000000")
font_bold = Font(name="Times New Roman", size=11, bold=True, color="000000")

# Fills
fill_section = PatternFill(start_color="1F3864", end_color="1F3864", fill_type="solid")
fill_table_header = PatternFill(start_color="D9D9D9", end_color="D9D9D9", fill_type="solid")
fill_advanced = PatternFill(start_color="FBF4E6", end_color="FBF4E6", fill_type="solid")
fill_deliverable = PatternFill(start_color="E2EFDA", end_color="E2EFDA", fill_type="solid")

# Borders
thin_side = Side(border_style="thin", color="000000")
thin_border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

# Alignments
align_left = Alignment(horizontal="left", vertical="center", wrap_text=True)
align_center = Alignment(horizontal="center", vertical="center", wrap_text=True)

# Helper function to style cells
def style_row(ws, row_idx, data, font=font_regular, fill=None, align=align_left, border=thin_border, is_header=False):
    for col_idx in range(1, 7):
        val = data[col_idx - 1] if col_idx - 1 < len(data) else ""
        cell = ws.cell(row=row_idx, column=col_idx, value=val)
        cell.font = font
        if fill:
            cell.fill = fill
        cell.alignment = align_center if (is_header or col_idx in [1, 5]) else align
        cell.border = border

def add_section_header(ws, row_idx, title):
    for col_idx in range(1, 7):
        val = title if col_idx == 1 else ""
        cell = ws.cell(row=row_idx, column=col_idx, value=val)
        cell.font = font_section
        cell.fill = fill_section
        cell.alignment = align_left
        cell.border = thin_border

def add_empty_row(ws, row_idx):
    for col_idx in range(1, 7):
        cell = ws.cell(row=row_idx, column=col_idx, value="")
        cell.border = thin_border

current_row = 1

# Row 1: Title
style_row(ws, current_row, ["ĐỀ TÀI: HỆ THỐNG ĐẶT TOUR DU LỊCH (TOUR BOOKING SYSTEM)", "", "", "", "", ""], font=font_title)
current_row += 1
add_empty_row(ws, current_row)
current_row += 1

# 1. Tổng quan hệ thống
add_section_header(ws, current_row, "1. Tổng quan hệ thống")
current_row += 1
overview_text = (
    "Hệ thống Tour Booking System là nền tảng quản lý và cung cấp dịch vụ đặt tour du lịch trực tuyến. "
    "Khách vãng lai và người dùng dễ dàng tìm kiếm, lọc tour theo ngày khởi hành, khoảng giá, địa điểm, xem chi tiết lịch trình và đánh giá thực tế. "
    "Khách hàng đã đăng nhập có thể gửi yêu cầu đặt tour, theo dõi trạng thái booking và tự hủy yêu cầu khi chưa được duyệt. "
    "Quản trị viên quản lý danh mục tour, nội dung tour, album ảnh, kiểm soát đánh giá và xét duyệt/từ chối các đơn đặt tour. "
    "Tác vụ nền (Bull Queue + Redis) tự động kích hoạt gửi email thông báo khi đơn được phê duyệt/từ chối. "
    "Sản phẩm bàn giao là hệ thống REST API xây dựng trên NestJS, MySQL (TypeORM), Redis & Bull Queue."
)
style_row(ws, current_row, [overview_text, "", "", "", "", ""])
current_row += 1
add_empty_row(ws, current_row)
current_row += 1

# 2. Tác nhân và phạm vi
add_section_header(ws, current_row, "2. Tác nhân và phạm vi")
current_row += 1
style_row(ws, current_row, ["Tác nhân", "Mô tả", "", "", "", ""], font=font_table_header, fill=fill_table_header, is_header=True)
current_row += 1
actors = [
    ("Guest", "Khách vãng lai chưa có tài khoản. Tìm kiếm, lọc tour theo ngày/giá/địa điểm, xem chi tiết tour, xem đánh giá, đăng ký tài khoản."),
    ("User", "Khách hàng đã có tài khoản. Đăng nhập, cập nhật hồ sơ cá nhân/đổi mật khẩu, upload avatar, tạo yêu cầu đặt tour, theo dõi lịch sử đặt tour, hủy đơn khi còn pending, viết đánh giá tour đã tham gia."),
    ("Admin", "Quản trị viên hệ thống. Quản lý danh mục tour, CRUD tour và tải lên album ảnh, quản lý xét duyệt/từ chối đơn đặt tour, quản lý tài khoản người dùng (khóa/mở khóa), kiểm duyệt đánh giá (ẩn/hiện)."),
]
for act, desc in actors:
    style_row(ws, current_row, [act, desc, "", "", "", ""])
    current_row += 1

add_empty_row(ws, current_row)
current_row += 1
out_of_scope = "Ngoài phạm vi: Giao diện người dùng (Frontend); Tích hợp cổng thanh toán thực tế (VNPAY/Momo); Đăng nhập qua bên thứ ba (Google/Facebook OAuth); Chat trực tuyến thời gian thực."
style_row(ws, current_row, [out_of_scope, "", "", "", "", ""])
current_row += 1
add_empty_row(ws, current_row)
current_row += 1

# 3. Luồng nghiệp vụ chính
add_section_header(ws, current_row, "3. Luồng nghiệp vụ chính")
current_row += 1
style_row(ws, current_row, ["Bước", "Nội dung", "", "", "", ""], font=font_table_header, fill=fill_table_header, is_header=True)
current_row += 1
flows = [
    ("1.0", "Khách hàng tìm kiếm, xem danh sách và chi tiết tour, lịch trình, số chỗ còn trống và đánh giá từ khách trước."),
    ("2.0", "Khách hàng đăng nhập, gửi yêu cầu đặt tour (Booking) kèm số lượng người và ghi chú. Hệ thống ghi nhận trạng thái CHỜ DUYỆT (pending) và tính tổng tiền tạm tính."),
    ("3.0", "Quản trị viên xem danh sách đặt tour, kiểm tra tình trạng số chỗ khả dụng và phê duyệt (approved) hoặc từ chối (rejected) kèm lý do."),
    ("4.0", "Khi đơn được duyệt hoặc từ chối, hệ thống kích hoạt Bull Queue đẩy tác vụ gửi email thông báo tự động đến email khách hàng."),
    ("5.0", "Khách hàng có thể chủ động hủy đơn đặt tour khi đơn còn ở trạng thái CHỜ DUYỆT (pending). Đơn đã duyệt không thể tự hủy."),
    ("6.0", "Khách hàng sau khi hoàn thành chuyến đi (đơn ở trạng thái approved) có quyền viết đánh giá, chấm điểm sao (1-5 sao) cho tour đó. Admin có quyền kiểm duyệt ẩn/xóa đánh giá.")
]
for step, content in flows:
    style_row(ws, current_row, [step, content, "", "", "", ""])
    current_row += 1

add_empty_row(ws, current_row)
current_row += 1
lifecycle = "Vòng đời đơn đặt tour: CHỜ DUYỆT (pending) → ĐÃ DUYỆT (approved). Nhánh phụ: CHỜ DUYỆT (pending) → TỪ CHỐI (rejected); CHỜ DUYỆT (pending) → ĐÃ HỦY (cancelled)."
style_row(ws, current_row, [lifecycle, "", "", "", "", ""])
current_row += 1
add_empty_row(ws, current_row)
current_row += 1

# 4. Quy tắc nghiệp vụ
add_section_header(ws, current_row, "4. Quy tắc nghiệp vụ")
current_row += 1
style_row(ws, current_row, ["Mã", "Nội dung quy tắc", "", "", "", ""], font=font_table_header, fill=fill_table_header, is_header=True)
current_row += 1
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
    style_row(ws, current_row, [code, desc, "", "", "", ""])
    current_row += 1

add_empty_row(ws, current_row)
current_row += 1

# 5. Danh sách chức năng
add_section_header(ws, current_row, "5. Danh sách chức năng")
current_row += 1
style_row(ws, current_row, ["Mã", "Vai trò", "Chức năng", "Mô tả & điều kiện", "Mức", "Kỹ thuật bắt buộc"], font=font_table_header, fill=fill_table_header, is_header=True)
current_row += 1

functions = [
    # Guest
    ("G01", "Guest", "Đăng ký tài khoản", "Tạo tài khoản mới, mật khẩu mã hóa bcrypt (salt rounds 10). Kiểm tra tính duy nhất của email.", "Cơ bản", "DTO & Validation; Xác thực & phân quyền"),
    ("G02", "Guest", "Xem danh mục tour", "Lấy danh sách toàn bộ các danh mục tour hoạt động, kèm số lượng tour theo từng danh mục.", "Cơ bản", "Entity & quan hệ (TypeORM)"),
    ("G03", "Guest", "Xem danh sách tour", "Lọc theo danh mục, khoảng giá (minPrice, maxPrice), khoảng ngày khởi hành (startDate, endDate), điểm đón và từ khóa; hỗ trợ phân trang và sắp xếp.", "Cơ bản", "Truy vấn & phân trang"),
    ("G04", "Guest", "Xem chi tiết tour", "Trả về thông tin chi tiết tour: lịch trình, giá, số chỗ tối đa, số chỗ còn trống thực tế, album ảnh và danh sách đánh giá hợp lệ.", "Cơ bản", "Entity & quan hệ (TypeORM); Tối ưu truy vấn"),
    ("G05", "Guest", "Xem đánh giá của tour", "Danh sách đánh giá đã duyệt của tour, hiển thị điểm sao, bình luận, tên tác giả, ngày đánh giá và điểm trung bình.", "Cơ bản", "Entity & quan hệ (TypeORM)"),
    
    # User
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
    
    # Admin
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
    
    # Advanced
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
    style_row(ws, current_row, list(func), fill=fill)
    current_row += 1

add_empty_row(ws, current_row)
current_row += 1
summary_func = "Tổng: 28 chức năng mức Cơ bản, 8 chức năng mức Nâng cao."
style_row(ws, current_row, [summary_func, "", "", "", "", ""])
current_row += 1
add_empty_row(ws, current_row)
current_row += 1

# 6. Thực thể dữ liệu
add_section_header(ws, current_row, "6. Thực thể dữ liệu")
current_row += 1
style_row(ws, current_row, ["Thực thể", "Vai trò trong nghiệp vụ", "Quan hệ", "", "", ""], font=font_table_header, fill=fill_table_header, is_header=True)
current_row += 1
entities = [
    ("User", "Quản lý thông tin tài khoản người dùng, vai trò (admin, user), trạng thái (active, blocked)", "1-n Bookings, 1-n Reviews, 1-n Attachments (Avatar)"),
    ("Category", "Phân loại danh mục tour (Tour biển, Tour núi, Tour văn hóa...)", "1-n Tours"),
    ("Tour", "Thông tin tour du lịch, lịch trình, giá vé, số chỗ tối đa, điểm xuất phát, thời gian khởi hành", "n-1 Category, 1-n Bookings, 1-n Reviews, 1-n Attachments (Album ảnh)"),
    ("Booking", "Đơn đặt tour của khách hàng, số lượng người, tổng tiền, trạng thái (pending, approved, rejected, cancelled), ghi chú", "n-1 User, n-1 Tour"),
    ("Review", "Nhận xét và điểm đánh giá sao (1-5 sao) của khách hàng cho tour đã trải nghiệm", "n-1 User, n-1 Tour (Unique user_id, tour_id)"),
    ("Attachment", "Quản lý tệp tin ảnh theo mô hình đa hình (Polymorphic), lưu URL, mime-type, kích thước", "Đa hình (attachable_type = User | Tour, attachable_id = id)")
]
for ent, role, rel in entities:
    style_row(ws, current_row, [ent, role, rel, "", "", ""])
    current_row += 1

add_empty_row(ws, current_row)
current_row += 1

# 7. Tiêu chí nghiệm thu đề bài
add_section_header(ws, current_row, "7. Tiêu chí nghiệm thu đề bài")
current_row += 1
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
    style_row(ws, current_row, [crit, "", "", "", "", ""])
    current_row += 1

add_empty_row(ws, current_row)
current_row += 1

# 8. Bàn giao & Tài liệu dự án (8.1 File requirement, 8.2 Tài liệu thiết kế)
add_section_header(ws, current_row, "8. Bàn giao & Tài liệu dự án")
current_row += 1
style_row(ws, current_row, ["Mục", "Tên tài liệu / Hạng mục", "Mô tả chi tiết nội dung bàn giao", "Định dạng & Công nghệ", "Liên kết tham chiếu (Repository)", ""], font=font_table_header, fill=fill_table_header, is_header=True)
current_row += 1

deliverables = [
    ("8.1", "File requirement (Đặc tả yêu cầu & API)", "Đặc tả chi tiết nghiệp vụ Tour Booking, Ma trận vai trò (Actor Matrix), Quy tắc nghiệp vụ QT1-QT7, Danh sách 36 chức năng (Cơ bản + Nâng cao), Thiết kế Cơ sở dữ liệu ERD, Chi tiết tất cả API Endpoints và Roadmap 10 ngày.", "Excel Sheet + Markdown", "https://github.com/Nhat2005p/booking-tour/blob/main/REQUIREMENT.md"),
    ("8.2", "Tài liệu thiết kế (System Design Document)", "Sơ đồ kiến trúc tổng thể (Modular Monolith, Gateway, Queue, Cache), Cấu trúc thư mục NestJS chuẩn, Biểu đồ Sequence các luồng trọng yếu (JWT Blacklist, Booking concurrency, Duyệt đơn & Bull Queue gửi mail ngầm, Review validation), Chiến lược chống N+1 Query & Caching Redis.", "Mermaid Diagrams + Markdown", "https://github.com/Nhat2005p/booking-tour/blob/main/DESIGN.md")
]

for item, name, desc, fmt, link in deliverables:
    style_row(ws, current_row, [item, name, desc, fmt, link, ""], fill=fill_deliverable)
    current_row += 1

# Set column widths matching template
ws.column_dimensions["A"].width = 13.0
ws.column_dimensions["B"].width = 34.5
ws.column_dimensions["C"].width = 46.5
ws.column_dimensions["D"].width = 56.0
ws.column_dimensions["E"].width = 15.0
ws.column_dimensions["F"].width = 52.0

output_file = "Nhom2_MockProject_NodeJS_Tour-booking.xlsx"
wb.save(output_file)
print(f"File {output_file} created successfully with {current_row} rows!")
