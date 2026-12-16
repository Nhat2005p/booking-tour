import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import {
  BookingStatus,
  PassengerType,
  PaymentMethod,
  PaymentOption,
  PaymentStatus,
  PaymentType,
  ReviewStatus,
  TourScheduleStatus,
  UserRole,
  UserStatus,
  VoucherDiscountType,
  VoucherStatus,
} from '../../common/constants/enums';
import {
  Booking,
  BookingPassenger,
  Category,
  Notification,
  Payment,
  Review,
  Tour,
  TourSchedule,
  User,
  UserFavorite,
  Voucher,
} from '../entities';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

function monthsAgoDate(monthsAgo: number, dayOfMonth: number, hour = 9): Date {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, dayOfMonth, hour, 0, 0, 0);
  // Ensure historical dates stay strictly in the past relative to now
  if (monthsAgo === 0 && d.getTime() > now.getTime() - DAY_MS) {
    return new Date(now.getTime() - 2 * DAY_MS);
  }
  return d;
}

const SERVICES_BY_CATEGORY: Record<string, { included: string; excluded: string }> = {
  'tour-bien-dao': {
    included: [
      'Xe du lịch đời mới đưa đón theo chương trình và cano cao tốc tham quan đảo.',
      'Lưu trú khách sạn/resort tiêu chuẩn 4 sao (2 khách/phòng) kèm buffet sáng hằng ngày.',
      'Các bữa ăn đặc sản biển và tiệc BBQ hải sản theo lịch trình.',
      'Kính lặn, ống thở ngắm san hô, vé tham quan các điểm chính và bảo hiểm du lịch trọn gói.',
      'Hướng dẫn viên bản địa chuyên nghiệp đồng hành suốt tuyến.',
    ].join('\n'),
    excluded: [
      'Vé máy bay / tàu xe di chuyển đến điểm tập trung.',
      'Chi phí cá nhân, đồ uống gọi thêm và trò chơi thể thao biển tự túc.',
      'Phụ thu phòng đơn (nếu đi lẻ 1 khách) và thuế VAT.',
    ].join('\n'),
  },
  'tour-nui-kham-pha': {
    included: [
      'Xe limousine / xe du lịch đời mới khứ hồi theo tuyến cao tốc.',
      'Khách sạn tiêu chuẩn 3–4 sao trung tâm thị trấn (2 khách/phòng).',
      'Các bữa ăn đặc sản vùng cao (lẩu cá tầm/cá hồi, đồ nướng bản địa) theo chương trình.',
      'Vé tham quan các bản làng, điểm danh thắng và bảo hiểm du lịch trọn gói.',
      'Hướng dẫn viên am hiểu văn hóa Tây Bắc/Đông Bắc suốt tuyến.',
    ].join('\n'),
    excluded: [
      'Vé cáp treo / tàu hỏa leo núi ngoài chương trình chuẩn (nếu không ghi rõ).',
      'Chi phí thuê trang phục dân tộc chụp ảnh và chi tiêu cá nhân.',
      'Phụ thu phòng đơn và thuế VAT.',
    ].join('\n'),
  },
  'tour-van-hoa-di-san': {
    included: [
      'Xe du lịch máy lạnh đời mới phục vụ xuyên suốt hành trình di sản.',
      'Khách sạn 4 sao trung tâm thành phố (2 khách/phòng) kèm buffet sáng.',
      'Vé tham quan các di tích lịch sử, phố cổ và điểm văn hóa trong chương trình.',
      'Các bữa ăn tinh hoa ẩm thực địa phương và bảo hiểm du lịch trọn gói.',
      'Hướng dẫn viên thuyết minh chuyên sâu lịch sử – văn hóa.',
    ].join('\n'),
    excluded: [
      'Vé máy bay / tàu hỏa khứ hồi đến điểm khởi hành.',
      'Chi phí cá nhân, mua sắm đặc sản và đồ uống ngoài thực đơn.',
      'Phụ thu phòng đơn và thuế VAT.',
    ].join('\n'),
  },
  'tour-nghi-duong-cao-nguyen': {
    included: [
      'Xe du lịch giường nằm/limousine hoặc xe đưa đón sân bay theo hành trình.',
      'Lưu trú khách sạn/homestay cao cấp hoặc lều glamping săn mây tiêu chuẩn.',
      'Các bữa sáng, tiệc BBQ tối cao nguyên và vé vào cổng các điểm tham quan.',
      'Hướng dẫn viên đồng hành và bảo hiểm du lịch trọn gói.',
    ].join('\n'),
    excluded: [
      'Vé máy bay khứ hồi và chi phí nâng hạng phòng/lều riêng.',
      'Chi phí trò chơi máng trượt, quán cà phê check-in ngoài chương trình.',
      'Thuế VAT và chi tiêu cá nhân.',
    ].join('\n'),
  },
  'tour-mien-tay-song-nuoc': {
    included: [
      'Xe du lịch đời mới đưa đón và tàu gỗ/xuồng ba lá tham quan chợ nổi, kênh rạch.',
      'Khách sạn 3–4 sao trung tâm (2 khách/phòng) kèm ăn sáng.',
      'Thưởng thức trái cây miệt vườn, đờn ca tài tử và các bữa ăn đặc sản Nam Bộ.',
      'Hướng dẫn viên miền Tây vui vẻ, nhiệt tình và bảo hiểm du lịch trọn gói.',
    ].join('\n'),
    excluded: [
      'Chi phí cá nhân, mua trái cây/đặc sản làm quà.',
      'Phụ thu phòng đơn và thuế VAT.',
    ].join('\n'),
  },
  'tour-du-thuyen-vinh': {
    included: [
      'Xe limousine đưa đón khứ hồi Hà Nội – bến cảng (nếu đăng ký đón tại trung tâm).',
      'Cabin nghỉ dưỡng 5 sao có ban công riêng hướng vịnh trên du thuyền.',
      'Trọn gói 4 bữa ăn chuẩn nhà hàng trên du thuyền, tiệc trà chiều hoàng hôn.',
      'Trải nghiệm chèo kayak, bơi lội, lớp nấu ăn, câu mực đêm và vé thắng cảnh vịnh.',
    ].join('\n'),
    excluded: [
      'Đồ uống gọi thêm tại quầy bar, dịch vụ spa/massage trên du thuyền.',
      'Chi phí cá nhân, tiền tip thủy thủ đoàn và thuế VAT.',
    ].join('\n'),
  },
  'tour-dong-nam-a': {
    included: [
      'Vé máy bay khứ hồi kèm hành lý xách tay và ký gửi tiêu chuẩn theo hãng bay.',
      'Khách sạn 4 sao quốc tế (2 khách/phòng) và xe đưa đón tham quan tại nước ngoài.',
      'Các bữa ăn tiêu chuẩn, buffet nhà hàng và vé tham quan theo chương trình.',
      'Trưởng đoàn từ Việt Nam đi cùng hướng dẫn viên bản địa, bảo hiểm du lịch quốc tế.',
    ].join('\n'),
    excluded: [
      'Chi phí hộ chiếu còn hạn dưới 6 tháng, visa tái nhập (đối với khách nước ngoài).',
      'Tiền bồi dưỡng (tip) hướng dẫn viên & tài xế bản địa theo thông lệ.',
      'Chi phí mua sắm cá nhân, hành lý quá cước và phụ thu phòng đơn.',
    ].join('\n'),
  },
  'tour-dong-bac-a': {
    included: [
      'Vé máy bay khứ hồi hãng hàng không tiêu chuẩn, hành lý ký gửi theo quy định.',
      'Hỗ trợ trọn gói hồ sơ thị thực (visa) du lịch đoàn theo chương trình.',
      'Khách sạn 3–4 sao chuẩn địa phương, xe du lịch máy lạnh và các bữa ăn đặc sản.',
      'Vé tham quan công viên, danh thắng nổi bật và bảo hiểm du lịch quốc tế mức cao.',
    ].join('\n'),
    excluded: [
      'Chi phí làm hộ chiếu mới và chi tiêu mua sắm cá nhân ngoài lịch trình.',
      'Tiền bồi dưỡng (tip) cho hướng dẫn viên & tài xế địa phương.',
      'Phụ thu phòng đơn và chi phí đổi ngày bay riêng.',
    ].join('\n'),
  },
  'tour-tam-linh-le-hoi': {
    included: [
      'Xe du lịch đưa đón theo tuyến, tàu/cano (nếu đi đảo) và vé thắng cảnh/cáp treo.',
      'Khách sạn tiêu chuẩn gần trung tâm, thuận tiện di chuyển lễ viếng.',
      'Các bữa ăn theo lịch trình và hướng dẫn viên am hiểu nghi lễ, lịch sử địa phương.',
      'Bảo hiểm du lịch trọn gói cho toàn bộ thành viên trong đoàn.',
    ].join('\n'),
    excluded: [
      'Chi phí sắm lễ vật, hương hoa dâng lễ cá nhân.',
      'Vé máy bay khứ hồi (nếu chưa ghi trong gói) và thuế VAT.',
    ].join('\n'),
  },
  'tour-trekking-trai-nghiem': {
    included: [
      'Xe đưa đón đến điểm xuất phát trekking và xe trung chuyển địa hình.',
      'Đội ngũ porter chuyên nghiệp, lều trại cách nhiệt, túi ngủ và đèn pin chuyên dụng.',
      'Các bữa ăn tiếp năng lượng trên cung đường, tiệc BBQ cắm trại và nước lọc suốt tuyến.',
      'Bộ sơ cứu y tế, thiết bị liên lạc bộ đàm và bảo hiểm du lịch trải nghiệm.',
    ].join('\n'),
    excluded: [
      'Giày trekking cá nhân, gậy leo núi và quần áo giữ ấm chuyên dụng.',
      'Chi phí cá nhân ngoài chương trình và thuế VAT.',
    ].join('\n'),
  },
};

const CUSTOMER_SEEDS = [
  {
    email: 'minhanh.nguyen@tournow.vn',
    fullName: 'Nguyễn Minh Anh',
    phone: '0912345601',
    status: UserStatus.ACTIVE,
  },
  {
    email: 'quocbao.tran@tournow.vn',
    fullName: 'Trần Quốc Bảo',
    phone: '0912345602',
    status: UserStatus.ACTIVE,
  },
  {
    email: 'thuha.le@tournow.vn',
    fullName: 'Lê Thu Hà',
    phone: '0912345603',
    status: UserStatus.ACTIVE,
  },
  {
    email: 'hoangnam.pham@tournow.vn',
    fullName: 'Phạm Hoàng Nam',
    phone: '0912345604',
    status: UserStatus.ACTIVE,
  },
  {
    email: 'lanphuong.do@tournow.vn',
    fullName: 'Đỗ Lan Phương',
    phone: '0912345605',
    status: UserStatus.ACTIVE,
  },
  {
    email: 'ducthinh.vu@tournow.vn',
    fullName: 'Vũ Đức Thịnh',
    phone: '0912345606',
    status: UserStatus.ACTIVE,
  },
  {
    email: 'khanhlinh.bui@tournow.vn',
    fullName: 'Bùi Khánh Linh',
    phone: '0912345607',
    status: UserStatus.ACTIVE,
  },
  {
    email: 'tuananh.dang@tournow.vn',
    fullName: 'Đặng Tuấn Anh',
    phone: '0912345608',
    status: UserStatus.ACTIVE,
  },
  {
    email: 'ngocmai.hoang@tournow.vn',
    fullName: 'Hoàng Ngọc Mai',
    phone: '0912345609',
    status: UserStatus.ACTIVE,
  },
  {
    email: 'giahuy.ngo@tournow.vn',
    fullName: 'Ngô Gia Huy',
    phone: '0912345610',
    status: UserStatus.ACTIVE,
  },
  {
    email: 'vannam.trinh@tournow.vn',
    fullName: 'Trịnh Văn Nam',
    phone: '0912345611',
    status: UserStatus.INACTIVE,
  },
  {
    email: 'minhtuan.ly@tournow.vn',
    fullName: 'Lý Minh Tuấn',
    phone: '0912345612',
    status: UserStatus.LOCKED,
  },
];

const COMPANION_NAMES = [
  'Nguyễn Thảo Vy',
  'Trần Gia Khang',
  'Lê Hải Yến',
  'Phạm Quang Minh',
  'Võ Ngọc Hân',
  'Hoàng Anh Tuấn',
  'Đinh Thanh Trúc',
  'Bùi Nhật Minh',
  'Đặng Bảo Ngọc',
  'Ngô Trung Kiên',
  'Phan Mỹ Duyên',
  'Dương Hoàng Phúc',
];

const SPECIAL_NOTES = [
  null,
  null,
  'Ăn chay trường',
  'Dị ứng hải sản có vỏ',
  'Ưu tiên phòng tầng thấp gần thang máy',
  'Đi cùng gia đình có trẻ nhỏ',
  null,
  'Không ăn cay',
];

interface HistoricalOrderSpec {
  code: string;
  tourSlug: string;
  customerEmail: string;
  monthsAgo: number;
  dayOfMonth: number;
  adults: number;
  children: number;
  infants?: number;
  option: PaymentOption;
  voucherCode?: string;
  method: PaymentMethod;
  review?: { rating: number; comment: string; status: ReviewStatus };
}

interface UpcomingOrderSpec {
  code: string;
  tourSlug: string;
  scheduleIndex: 0 | 1;
  customerEmail: string;
  adults: number;
  children: number;
  infants?: number;
  status: BookingStatus;
  option: PaymentOption;
  voucherCode?: string;
  pendingPaymentType?: PaymentType;
  pendingRefundPercent?: number;
  refundCompleted?: boolean;
  cancelReason?: string;
  hasFailedPayment?: boolean;
}

const HISTORICAL_COMPLETED_ORDERS: HistoricalOrderSpec[] = [
  // Month -5
  {
    code: 'TN-SEED-001',
    tourSlug: 'kham-pha-phu-quoc-3n2d',
    customerEmail: 'minhanh.nguyen@tournow.vn',
    monthsAgo: 5,
    dayOfMonth: 8,
    adults: 3,
    children: 1,
    option: PaymentOption.DEPOSIT,
    voucherCode: 'WELCOME10',
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 5,
      comment:
        'Tour Phú Quốc tổ chức rất chỉn chu, cano đi 4 đảo an toàn, hướng dẫn viên chụp ảnh siêu có tâm. Tiệc BBQ hải sản tươi và đầy đặn, gia đình mình rất hài lòng.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-002',
    tourSlug: 'chinh-phuc-sapa-fansipan-3n2d',
    customerEmail: 'quocbao.tran@tournow.vn',
    monthsAgo: 5,
    dayOfMonth: 14,
    adults: 2,
    children: 0,
    option: PaymentOption.FULL,
    method: PaymentMethod.MOCK_GATEWAY,
    review: {
      rating: 5,
      comment:
        'Xe limousine chạy êm, khách sạn gần Nhà thờ Đá đi dạo tối rất tiện. Lên đỉnh Fansipan đúng hôm có biển mây đẹp mê ly!',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-003',
    tourSlug: 'di-san-da-nang-hoi-an-hue-4n3d',
    customerEmail: 'thuha.le@tournow.vn',
    monthsAgo: 5,
    dayOfMonth: 21,
    adults: 4,
    children: 1,
    option: PaymentOption.DEPOSIT,
    voucherCode: 'SUMMER15',
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 5,
      comment:
        'Lịch trình 4N3Đ hợp lý cho cả ông bà lớn tuổi lẫn trẻ nhỏ. Bà Nà Hills và Phố cổ Hội An buổi tối cực kỳ ấn tượng, đồ ăn miền Trung ngon xuất sắc.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-004',
    tourSlug: 'du-thuyen-5-sao-vinh-ha-long-2n1d',
    customerEmail: 'hoangnam.pham@tournow.vn',
    monthsAgo: 5,
    dayOfMonth: 26,
    adults: 2,
    children: 0,
    option: PaymentOption.FULL,
    method: PaymentMethod.MOCK_GATEWAY,
    review: {
      rating: 5,
      comment:
        'Du thuyền 5 sao phòng có ban công nhìn thẳng ra vịnh, chèo kayak buổi chiều cực thư giãn. Đáng tiền từng đồng!',
      status: ReviewStatus.APPROVED,
    },
  },

  // Month -4
  {
    code: 'TN-SEED-005',
    tourSlug: 'nha-trang-vinh-san-ho-vinwonders-3n2d',
    customerEmail: 'lanphuong.do@tournow.vn',
    monthsAgo: 4,
    dayOfMonth: 6,
    adults: 3,
    children: 2,
    option: PaymentOption.DEPOSIT,
    voucherCode: 'GIAM300K',
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 4,
      comment:
        'Các bé nhà mình thích mê VinWonders và tắm bùn khoáng I-Resort. Khách sạn mặt biển Trần Phú sạch sẽ, buffet sáng đa dạng.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-006',
    tourSlug: 'thai-lan-bangkok-pattaya-5n4d',
    customerEmail: 'ducthinh.vu@tournow.vn',
    monthsAgo: 4,
    dayOfMonth: 12,
    adults: 2,
    children: 0,
    option: PaymentOption.FULL,
    voucherCode: 'SUMMER15',
    method: PaymentMethod.MOCK_GATEWAY,
    review: {
      rating: 5,
      comment:
        'Trưởng đoàn từ Việt Nam và HDV Thái Lan hỗ trợ rất nhiệt tình. Buffet tòa nhà Baiyoke Sky và đảo San Hô Pattaya đều đúng như mô tả.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-007',
    tourSlug: 'da-lat-san-may-datanla-glamping-3n2d',
    customerEmail: 'khanhlinh.bui@tournow.vn',
    monthsAgo: 4,
    dayOfMonth: 19,
    adults: 4,
    children: 0,
    option: PaymentOption.DEPOSIT,
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 5,
      comment:
        'Đêm glamping đốt lửa trại nướng BBQ giữa rừng thông chill hết nấc, sáng hôm sau săn mây thành công rực rỡ!',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-008',
    tourSlug: 'mien-tay-cho-noi-cai-rang-tra-su-3n2d',
    customerEmail: 'tuananh.dang@tournow.vn',
    monthsAgo: 4,
    dayOfMonth: 25,
    adults: 3,
    children: 1,
    option: PaymentOption.FULL,
    method: PaymentMethod.CASH,
    review: {
      rating: 4,
      comment:
        'Đi chợ nổi Cái Răng sáng sớm ăn hủ tiếu trên sông rất thú vị, rừng tràm Trà Sư mùa nước nổi xanh mát tuyệt đẹp.',
      status: ReviewStatus.APPROVED,
    },
  },

  // Month -3
  {
    code: 'TN-SEED-009',
    tourSlug: 'han-quoc-seoul-nami-everland-5n4d',
    customerEmail: 'ngocmai.hoang@tournow.vn',
    monthsAgo: 3,
    dayOfMonth: 5,
    adults: 2,
    children: 1,
    option: PaymentOption.DEPOSIT,
    voucherCode: 'VIPTOUR20',
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 5,
      comment:
        'Đoàn làm visa nhanh gọn, lịch trình đi đảo Nami, tháp Namsan và Everland rất hợp lý không bị ép mua sắm nhiều.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-010',
    tourSlug: 'quy-nhon-ky-co-eo-gio-phu-yen-4n3d',
    customerEmail: 'giahuy.ngo@tournow.vn',
    monthsAgo: 3,
    dayOfMonth: 13,
    adults: 4,
    children: 0,
    option: PaymentOption.DEPOSIT,
    voucherCode: 'NHOM4KHACH',
    method: PaymentMethod.MOCK_GATEWAY,
    review: {
      rating: 5,
      comment:
        'Biển Kỳ Co nước trong vắt 2 màu đúng như ảnh, hải sản đầm Ô Loan cực tươi và rẻ. HDV vui tính kể nhiều chuyện hay về xứ Nẫu.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-011',
    tourSlug: 'ha-giang-ma-pi-leng-nho-que-3n2d',
    customerEmail: 'user@tourbooking.local',
    monthsAgo: 3,
    dayOfMonth: 18,
    adults: 2,
    children: 0,
    option: PaymentOption.FULL,
    method: PaymentMethod.MOCK_GATEWAY,
    review: {
      rating: 5,
      comment:
        'Cung đường Mã Pí Lèng và đi thuyền sông Nho Quế qua hẻm Tu Sản quá hùng vĩ! Tài xế tay lái vững, nghỉ đêm phố cổ Đồng Văn rất ấm cúng.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-012',
    tourSlug: 'quang-binh-phong-nha-thien-duong-3n2d',
    customerEmail: 'minhanh.nguyen@tournow.vn',
    monthsAgo: 3,
    dayOfMonth: 24,
    adults: 3,
    children: 0,
    option: PaymentOption.DEPOSIT,
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 4,
      comment:
        'Động Thiên Đường đẹp choáng ngợp, chèo kayak sông Chày – hang Tối cực vui. Nên mang sẵn đồ bơi và giày chống trượt.',
      status: ReviewStatus.APPROVED,
    },
  },

  // Month -2
  {
    code: 'TN-SEED-013',
    tourSlug: 'nhat-ban-tokyo-phu-si-kyoto-osaka-6n5d',
    customerEmail: 'quocbao.tran@tournow.vn',
    monthsAgo: 2,
    dayOfMonth: 7,
    adults: 2,
    children: 0,
    option: PaymentOption.DEPOSIT,
    voucherCode: 'VIPTOUR20',
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 5,
      comment:
        'Hành trình cung đường vàng Tokyo – Phú Sĩ – Kyoto – Osaka quá trọn vẹn, được trải nghiệm tàu Shinkansen và tắm onsen truyền thống.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-014',
    tourSlug: 'singapore-malaysia-5n4d',
    customerEmail: 'thuha.le@tournow.vn',
    monthsAgo: 2,
    dayOfMonth: 14,
    adults: 3,
    children: 1,
    option: PaymentOption.FULL,
    voucherCode: 'SUMMER15',
    method: PaymentMethod.MOCK_GATEWAY,
    review: {
      rating: 4,
      comment:
        'Đi được cả Gardens by the Bay lẫn tháp đôi Petronas và cao nguyên Genting trong 5 ngày. Khách sạn sạch sẽ, ăn uống hợp khẩu vị.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-015',
    tourSlug: 'con-dao-vieng-mo-co-sau-3n2d',
    customerEmail: 'hoangnam.pham@tournow.vn',
    monthsAgo: 2,
    dayOfMonth: 20,
    adults: 4,
    children: 0,
    option: PaymentOption.DEPOSIT,
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 5,
      comment:
        'Hướng dẫn viên chuẩn bị lễ viếng Nghĩa trang Hàng Dương rất chu đáo và thành tâm. Biển Côn Đảo yên bình, nước trong sạch.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-016',
    tourSlug: 'kham-pha-phu-quoc-3n2d',
    customerEmail: 'user@tourbooking.local',
    monthsAgo: 2,
    dayOfMonth: 26,
    adults: 2,
    children: 1,
    option: PaymentOption.DEPOSIT,
    voucherCode: 'WELCOME10',
    method: PaymentMethod.MOCK_GATEWAY,
    review: {
      rating: 5,
      comment:
        'Đi Phú Quốc lần thứ hai nhưng vẫn mê Sunset Town và cáp treo Hòn Thơm. Quy trình đặt cọc 30% và thanh toán trên TourNow rất rõ ràng.',
      status: ReviewStatus.APPROVED,
    },
  },

  // Month -1
  {
    code: 'TN-SEED-017',
    tourSlug: 'bali-nusa-penida-ubud-4n3d',
    customerEmail: 'lanphuong.do@tournow.vn',
    monthsAgo: 1,
    dayOfMonth: 6,
    adults: 2,
    children: 0,
    option: PaymentOption.FULL,
    voucherCode: 'SUMMER15',
    method: PaymentMethod.MOCK_GATEWAY,
    review: {
      rating: 5,
      comment:
        'Sống lưng khủng long Kelingking Beach ở Nusa Penida đẹp không góc chết, resort ở Ubud có hồ bơi vô cực nhìn ra ruộng bậc thang quá mê.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-018',
    tourSlug: 'dai-loan-dai-bac-cuu-phan-5n4d',
    customerEmail: 'ducthinh.vu@tournow.vn',
    monthsAgo: 1,
    dayOfMonth: 12,
    adults: 3,
    children: 0,
    option: PaymentOption.DEPOSIT,
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 5,
      comment:
        'Thả đèn trời ở Thập Phần, dạo phố cổ Cửu Phần và ăn vặt chợ đêm Sĩ Lâm quá đã. Lịch trình không bị mệt.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-019',
    tourSlug: 'cao-bang-thac-ban-gioc-ba-be-3n2d',
    customerEmail: 'khanhlinh.bui@tournow.vn',
    monthsAgo: 1,
    dayOfMonth: 19,
    adults: 4,
    children: 0,
    option: PaymentOption.DEPOSIT,
    voucherCode: 'NHOM4KHACH',
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 5,
      comment:
        'Thác Bản Giốc mùa này nước nhiều, bọt trắng xóa cực kỳ ấn tượng. Hồ Ba Bể buổi sáng sương giăng bình yên lắm.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-020',
    tourSlug: 'trekking-ta-nang-phan-dung-2n1d',
    customerEmail: 'tuananh.dang@tournow.vn',
    monthsAgo: 1,
    dayOfMonth: 25,
    adults: 3,
    children: 0,
    option: PaymentOption.FULL,
    method: PaymentMethod.MOCK_GATEWAY,
    review: {
      rating: 5,
      comment:
        'Cung trekking đẹp nhất Việt Nam! Đội porter cực khỏe, nấu ăn ngon, lều trại sạch ấm trên đồi hai cây thông ngắm sao trời tuyệt đỉnh.',
      status: ReviewStatus.APPROVED,
    },
  },

  // Month 0 (current month — completed earlier this month or recent)
  {
    code: 'TN-SEED-021',
    tourSlug: 'ninh-binh-trang-an-bai-dinh-2n1d',
    customerEmail: 'ngocmai.hoang@tournow.vn',
    monthsAgo: 0,
    dayOfMonth: 3,
    adults: 4,
    children: 1,
    option: PaymentOption.FULL,
    voucherCode: 'GIAM300K',
    method: PaymentMethod.MOCK_GATEWAY,
    review: {
      rating: 5,
      comment:
        'Đi thuyền Tràng An qua hang động nước xanh trong vắt, leo Hang Múa ngắm toàn cảnh Tam Cốc đẹp như tranh thủy mặc.',
      status: ReviewStatus.APPROVED,
    },
  },
  {
    code: 'TN-SEED-022',
    tourSlug: 'vinh-lan-ha-cat-ba-viet-hai-2n1d',
    customerEmail: 'giahuy.ngo@tournow.vn',
    monthsAgo: 0,
    dayOfMonth: 5,
    adults: 2,
    children: 0,
    option: PaymentOption.DEPOSIT,
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 4,
      comment:
        'Vịnh Lan Hạ ít tàu hơn Hạ Long nên cực kỳ yên tĩnh, đạp xe vào làng cổ Việt Hải mát rượi.',
      status: ReviewStatus.PENDING,
    },
  },
  {
    code: 'TN-SEED-023',
    tourSlug: 'mang-den-kon-tum-3n2d',
    customerEmail: 'minhanh.nguyen@tournow.vn',
    monthsAgo: 0,
    dayOfMonth: 7,
    adults: 3,
    children: 0,
    option: PaymentOption.DEPOSIT,
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 5,
      comment:
        'Măng Đen không khí trong lành hơn Đà Lạt, ăn gà nướng cơm lam siêu ngon. Tour mới nhưng tổ chức rất chuyên nghiệp!',
      status: ReviewStatus.PENDING,
    },
  },
  {
    code: 'TN-SEED-024',
    tourSlug: 'di-san-da-nang-hoi-an-hue-4n3d',
    customerEmail: 'hoangnam.pham@tournow.vn',
    monthsAgo: 0,
    dayOfMonth: 9,
    adults: 2,
    children: 1,
    option: PaymentOption.FULL,
    method: PaymentMethod.MOCK_GATEWAY,
    review: {
      rating: 5,
      comment:
        'Nghe Ca Huế trên sông Hương và tham quan Đại Nội rất nhiều kiến thức bổ ích. Sẽ tiếp tục ủng hộ TourNow!',
      status: ReviewStatus.PENDING,
    },
  },
  {
    code: 'TN-SEED-025',
    tourSlug: 'dao-phu-quy-ganh-hang-3n2d',
    customerEmail: 'ducthinh.vu@tournow.vn',
    monthsAgo: 0,
    dayOfMonth: 10,
    adults: 2,
    children: 0,
    option: PaymentOption.FULL,
    method: PaymentMethod.BANK_TRANSFER,
    review: {
      rating: 3,
      comment: 'Biển đảo đẹp nhưng ngày 2 sóng hơi lớn nên lịch cano đổi giờ nhẹ.',
      status: ReviewStatus.HIDDEN,
    },
  },
];

const UPCOMING_ORDERS: UpcomingOrderSpec[] = [
  // PAID (upcoming confirmed 100%)
  {
    code: 'TN-SEED-026',
    tourSlug: 'kham-pha-phu-quoc-3n2d',
    scheduleIndex: 0,
    customerEmail: 'user@tourbooking.local',
    adults: 2,
    children: 1,
    infants: 1,
    status: BookingStatus.PAID,
    option: PaymentOption.FULL,
    voucherCode: 'WELCOME10',
  },
  {
    code: 'TN-SEED-027',
    tourSlug: 'chinh-phuc-sapa-fansipan-3n2d',
    scheduleIndex: 0,
    customerEmail: 'minhanh.nguyen@tournow.vn',
    adults: 4,
    children: 0,
    status: BookingStatus.PAID,
    option: PaymentOption.FULL,
    voucherCode: 'NHOM4KHACH',
  },
  {
    code: 'TN-SEED-028',
    tourSlug: 'di-san-da-nang-hoi-an-hue-4n3d',
    scheduleIndex: 0,
    customerEmail: 'quocbao.tran@tournow.vn',
    adults: 3,
    children: 1,
    status: BookingStatus.PAID,
    option: PaymentOption.DEPOSIT,
  },
  {
    code: 'TN-SEED-029',
    tourSlug: 'du-thuyen-5-sao-vinh-ha-long-2n1d',
    scheduleIndex: 0,
    customerEmail: 'thuha.le@tournow.vn',
    adults: 2,
    children: 0,
    status: BookingStatus.PAID,
    option: PaymentOption.FULL,
  },
  {
    code: 'TN-SEED-030',
    tourSlug: 'han-quoc-seoul-nami-everland-5n4d',
    scheduleIndex: 0,
    customerEmail: 'lanphuong.do@tournow.vn',
    adults: 2,
    children: 0,
    status: BookingStatus.PAID,
    option: PaymentOption.DEPOSIT,
    voucherCode: 'VIPTOUR20',
  },
  {
    code: 'TN-SEED-031',
    tourSlug: 'nha-trang-vinh-san-ho-vinwonders-3n2d',
    scheduleIndex: 0,
    customerEmail: 'khanhlinh.bui@tournow.vn',
    adults: 4,
    children: 2,
    status: BookingStatus.PAID,
    option: PaymentOption.FULL,
  },

  // DEPOSITED (30% paid, 70% receivables showing on Admin Dashboard!)
  {
    code: 'TN-SEED-032',
    tourSlug: 'di-san-da-nang-hoi-an-hue-4n3d',
    scheduleIndex: 0,
    customerEmail: 'user@tourbooking.local',
    adults: 2,
    children: 0,
    status: BookingStatus.DEPOSITED,
    option: PaymentOption.DEPOSIT,
  },
  {
    code: 'TN-SEED-033',
    tourSlug: 'kham-pha-phu-quoc-3n2d',
    scheduleIndex: 0,
    customerEmail: 'hoangnam.pham@tournow.vn',
    adults: 4,
    children: 1,
    status: BookingStatus.DEPOSITED,
    option: PaymentOption.DEPOSIT,
    voucherCode: 'GIAM300K',
    pendingPaymentType: PaymentType.FINAL_PAYMENT,
  },
  {
    code: 'TN-SEED-034',
    tourSlug: 'nhat-ban-tokyo-phu-si-kyoto-osaka-6n5d',
    scheduleIndex: 1,
    customerEmail: 'ducthinh.vu@tournow.vn',
    adults: 2,
    children: 0,
    status: BookingStatus.DEPOSITED,
    option: PaymentOption.DEPOSIT,
    voucherCode: 'VIPTOUR20',
  },
  {
    code: 'TN-SEED-035',
    tourSlug: 'thai-lan-bangkok-pattaya-5n4d',
    scheduleIndex: 0,
    customerEmail: 'tuananh.dang@tournow.vn',
    adults: 3,
    children: 1,
    status: BookingStatus.DEPOSITED,
    option: PaymentOption.DEPOSIT,
    pendingPaymentType: PaymentType.FINAL_PAYMENT,
  },
  {
    code: 'TN-SEED-036',
    tourSlug: 'quy-nhon-ky-co-eo-gio-phu-yen-4n3d',
    scheduleIndex: 0,
    customerEmail: 'ngocmai.hoang@tournow.vn',
    adults: 4,
    children: 0,
    status: BookingStatus.DEPOSITED,
    option: PaymentOption.DEPOSIT,
  },
  {
    code: 'TN-SEED-037',
    tourSlug: 'da-lat-san-may-datanla-glamping-3n2d',
    scheduleIndex: 0,
    customerEmail: 'giahuy.ngo@tournow.vn',
    adults: 5,
    children: 1,
    status: BookingStatus.DEPOSITED,
    option: PaymentOption.DEPOSIT,
  },
  {
    code: 'TN-SEED-038',
    tourSlug: 'ha-giang-ma-pi-leng-nho-que-3n2d',
    scheduleIndex: 1,
    customerEmail: 'minhanh.nguyen@tournow.vn',
    adults: 4,
    children: 0,
    status: BookingStatus.DEPOSITED,
    option: PaymentOption.DEPOSIT,
  },
  {
    code: 'TN-SEED-039',
    tourSlug: 'singapore-malaysia-5n4d',
    scheduleIndex: 1,
    customerEmail: 'quocbao.tran@tournow.vn',
    adults: 3,
    children: 0,
    status: BookingStatus.DEPOSITED,
    option: PaymentOption.DEPOSIT,
  },

  // Additional PAID/DEPOSITED bookings to make occupancy realistic across schedules
  {
    code: 'TN-SEED-040',
    tourSlug: 'kham-pha-phu-quoc-3n2d',
    scheduleIndex: 0,
    customerEmail: 'thuha.le@tournow.vn',
    adults: 5,
    children: 1,
    status: BookingStatus.PAID,
    option: PaymentOption.FULL,
  },
  {
    code: 'TN-SEED-041',
    tourSlug: 'kham-pha-phu-quoc-3n2d',
    scheduleIndex: 0,
    customerEmail: 'lanphuong.do@tournow.vn',
    adults: 4,
    children: 0,
    status: BookingStatus.DEPOSITED,
    option: PaymentOption.DEPOSIT,
  },

  // PENDING_PAYMENT (live 24h countdown + 2 pending bank transfers ready for Admin approval!)
  {
    code: 'TN-SEED-042',
    tourSlug: 'du-thuyen-5-sao-vinh-ha-long-2n1d',
    scheduleIndex: 1,
    customerEmail: 'user@tourbooking.local',
    adults: 2,
    children: 0,
    status: BookingStatus.PENDING_PAYMENT,
    option: PaymentOption.DEPOSIT,
  },
  {
    code: 'TN-SEED-043',
    tourSlug: 'bali-nusa-penida-ubud-4n3d',
    scheduleIndex: 0,
    customerEmail: 'khanhlinh.bui@tournow.vn',
    adults: 2,
    children: 0,
    status: BookingStatus.PENDING_PAYMENT,
    option: PaymentOption.DEPOSIT,
    pendingPaymentType: PaymentType.DEPOSIT,
  },
  {
    code: 'TN-SEED-044',
    tourSlug: 'chinh-phuc-sapa-fansipan-3n2d',
    scheduleIndex: 1,
    customerEmail: 'tuananh.dang@tournow.vn',
    adults: 3,
    children: 0,
    status: BookingStatus.PENDING_PAYMENT,
    option: PaymentOption.FULL,
    pendingPaymentType: PaymentType.FULL_PAYMENT,
  },

  // CANCELLED with REFUNDED & PENDING refund (shows red bars on chart + refund button on AdminPayments!)
  {
    code: 'TN-SEED-045',
    tourSlug: 'nha-trang-vinh-san-ho-vinwonders-3n2d',
    scheduleIndex: 1,
    customerEmail: 'hoangnam.pham@tournow.vn',
    adults: 3,
    children: 0,
    status: BookingStatus.CANCELLED,
    option: PaymentOption.FULL,
    pendingRefundPercent: 80,
    refundCompleted: true,
    cancelReason: 'Thay đổi lịch công tác đột xuất',
  },
  {
    code: 'TN-SEED-046',
    tourSlug: 'thai-lan-bangkok-pattaya-5n4d',
    scheduleIndex: 1,
    customerEmail: 'ngocmai.hoang@tournow.vn',
    adults: 2,
    children: 0,
    status: BookingStatus.CANCELLED,
    option: PaymentOption.DEPOSIT,
    pendingRefundPercent: 80,
    refundCompleted: false,
    cancelReason: 'Gia đình có việc bận, xin hoàn cọc theo chính sách',
  },
  {
    code: 'TN-SEED-047',
    tourSlug: 'da-lat-san-may-datanla-glamping-3n2d',
    scheduleIndex: 1,
    customerEmail: 'giahuy.ngo@tournow.vn',
    adults: 2,
    children: 0,
    status: BookingStatus.CANCELLED,
    option: PaymentOption.FULL,
    pendingRefundPercent: 50,
    refundCompleted: true,
    cancelReason: 'Cần dời sang tháng sau',
  },

  // EXPIRED with a FAILED rejected payment
  {
    code: 'TN-SEED-048',
    tourSlug: 'quang-binh-phong-nha-thien-duong-3n2d',
    scheduleIndex: 1,
    customerEmail: 'ducthinh.vu@tournow.vn',
    adults: 2,
    children: 0,
    status: BookingStatus.EXPIRED,
    option: PaymentOption.DEPOSIT,
    hasFailedPayment: true,
  },
];

function buildPassengersForBooking(
  bookingId: number,
  primaryName: string,
  adults: number,
  children: number,
  infants: number,
  adultPrice: number,
  seedOffset: number,
): Partial<BookingPassenger>[] {
  const childPrice = Math.round(adultPrice * 0.7);
  const passengers: Partial<BookingPassenger>[] = [];

  for (let i = 0; i < adults; i++) {
    const name = i === 0 ? primaryName : COMPANION_NAMES[(seedOffset + i) % COMPANION_NAMES.length];
    const birthYear = 1984 + ((seedOffset + i * 3) % 18);
    const month = String(((seedOffset + i) % 12) + 1).padStart(2, '0');
    const day = String(((seedOffset * 3 + i * 5) % 26) + 1).padStart(2, '0');
    passengers.push({
      bookingId,
      fullName: name,
      dateOfBirth: `${birthYear}-${month}-${day}`,
      idNumber: `0790${String(birthYear).slice(2)}0${String(10000 + seedOffset * 137 + i).slice(-5)}`,
      passengerType: PassengerType.ADULT,
      unitPrice: adultPrice.toFixed(2),
      specialNote: SPECIAL_NOTES[(seedOffset + i) % SPECIAL_NOTES.length],
    });
  }

  for (let i = 0; i < children; i++) {
    const birthYear = 2016 + ((seedOffset + i) % 6);
    passengers.push({
      bookingId,
      fullName: `Bé ${COMPANION_NAMES[(seedOffset + adults + i) % COMPANION_NAMES.length].split(' ').slice(-2).join(' ')}`,
      dateOfBirth: `${birthYear}-06-${String(10 + i).padStart(2, '0')}`,
      idNumber: null,
      passengerType: PassengerType.CHILD,
      unitPrice: childPrice.toFixed(2),
      specialNote: 'Suất ăn trẻ em',
    });
  }

  for (let i = 0; i < infants; i++) {
    passengers.push({
      bookingId,
      fullName: `Bé Na (${primaryName.split(' ').slice(-1)[0]})`,
      dateOfBirth: '2025-04-12',
      idNumber: null,
      passengerType: PassengerType.INFANT,
      unitPrice: '0.00',
      specialNote: 'Ngồi chung với phụ huynh',
    });
  }

  return passengers;
}

export async function seedRichDemoData(dataSource: DataSource): Promise<void> {
  const userRepo = dataSource.getRepository(User);
  const categoryRepo = dataSource.getRepository(Category);
  const tourRepo = dataSource.getRepository(Tour);
  const scheduleRepo = dataSource.getRepository(TourSchedule);
  const voucherRepo = dataSource.getRepository(Voucher);
  const bookingRepo = dataSource.getRepository(Booking);
  const passengerRepo = dataSource.getRepository(BookingPassenger);
  const paymentRepo = dataSource.getRepository(Payment);
  const reviewRepo = dataSource.getRepository(Review);
  const favoriteRepo = dataSource.getRepository(UserFavorite);
  const notificationRepo = dataSource.getRepository(Notification);

  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. Seed additional realistic customers
  for (const c of CUSTOMER_SEEDS) {
    const exists = await userRepo.findOne({ where: { email: c.email } });
    if (!exists) {
      await userRepo.save(
        userRepo.create({
          email: c.email,
          passwordHash,
          fullName: c.fullName,
          phone: c.phone,
          role: UserRole.USER,
          status: c.status,
        }),
      );
      console.log(`+ Created customer: ${c.email} (${c.status})`);
    }
  }

  const allUsers = await userRepo.find();
  const usersByEmail = new Map<string, User>(allUsers.map((u) => [u.email, u]));
  const adminUser = usersByEmail.get('admin@tourbooking.local') ?? allUsers[0];

  // 2. Populate per-tour includedServices & excludedServices if empty
  const categories = await categoryRepo.find();
  const catSlugById = new Map<number, string>(categories.map((c) => [Number(c.id), c.slug]));
  const allTours = await tourRepo.find();
  const toursBySlug = new Map<string, Tour>(allTours.map((t) => [t.slug, t]));

  let enrichedServicesCount = 0;
  for (const tour of allTours) {
    if (!tour.includedServices || !tour.excludedServices) {
      const catSlug = catSlugById.get(Number(tour.categoryId)) || 'tour-bien-dao';
      const tpl = SERVICES_BY_CATEGORY[catSlug] || SERVICES_BY_CATEGORY['tour-bien-dao'];
      tour.includedServices = tour.includedServices || tpl.included;
      tour.excludedServices = tour.excludedServices || tpl.excluded;
      await tourRepo.save(tour);
      enrichedServicesCount += 1;
    }
  }
  if (enrichedServicesCount > 0) {
    console.log(`~ Populated included/excluded services for ${enrichedServicesCount} tours`);
  }

  // 3. Seed additional vouchers
  const now = new Date();
  const extraVouchers = [
    {
      code: 'SUMMER15',
      discountType: VoucherDiscountType.PERCENT,
      discountValue: '15.00',
      maxDiscountAmount: '1200000.00',
      minOrderAmount: '5000000.00',
      usageLimit: 80,
      usedCount: 0,
      startAt: new Date(now.getTime() - 180 * DAY_MS),
      endAt: new Date(now.getTime() + 120 * DAY_MS),
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'NHOM4KHACH',
      discountType: VoucherDiscountType.FIXED,
      discountValue: '800000.00',
      maxDiscountAmount: null,
      minOrderAmount: '10000000.00',
      usageLimit: 40,
      usedCount: 0,
      startAt: new Date(now.getTime() - 180 * DAY_MS),
      endAt: new Date(now.getTime() + 120 * DAY_MS),
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'VIPTOUR20',
      discountType: VoucherDiscountType.PERCENT,
      discountValue: '20.00',
      maxDiscountAmount: '2000000.00',
      minOrderAmount: '12000000.00',
      usageLimit: 30,
      usedCount: 0,
      startAt: new Date(now.getTime() - 180 * DAY_MS),
      endAt: new Date(now.getTime() + 120 * DAY_MS),
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'TET2026',
      discountType: VoucherDiscountType.FIXED,
      discountValue: '500000.00',
      maxDiscountAmount: null,
      minOrderAmount: '4000000.00',
      usageLimit: 50,
      usedCount: 50,
      startAt: new Date(now.getTime() - 240 * DAY_MS),
      endAt: new Date(now.getTime() - 60 * DAY_MS),
      status: VoucherStatus.INACTIVE,
    },
  ];

  for (const v of extraVouchers) {
    const exists = await voucherRepo.findOne({ where: { code: v.code } });
    if (!exists) {
      await voucherRepo.save(voucherRepo.create(v));
      console.log(`+ Created voucher: ${v.code}`);
    }
  }

  const allVouchers = await voucherRepo.find();
  const vouchersByCode = new Map<string, Voucher>(allVouchers.map((v) => [v.code, v]));

  const calcDiscount = (subtotal: number, voucher?: Voucher): number => {
    if (!voucher) return 0;
    const minOrder = Number(voucher.minOrderAmount || 0);
    if (subtotal < minOrder) return 0;
    if (voucher.discountType === VoucherDiscountType.FIXED) {
      return Math.min(subtotal, Math.round(Number(voucher.discountValue)));
    }
    const raw = Math.round((subtotal * Number(voucher.discountValue)) / 100);
    const cap = voucher.maxDiscountAmount ? Number(voucher.maxDiscountAmount) : raw;
    return Math.min(subtotal, Math.min(raw, cap));
  };

  // 4. Seed Historical Completed Schedules, Bookings, Payments, Passengers & Reviews (6 months)
  let createdHistoricalCount = 0;
  let paymentSeq = 1;
  for (let idx = 0; idx < HISTORICAL_COMPLETED_ORDERS.length; idx++) {
    const spec = HISTORICAL_COMPLETED_ORDERS[idx];
    const tour = toursBySlug.get(spec.tourSlug);
    const customer = usersByEmail.get(spec.customerEmail);
    if (!tour || !customer) continue;

    let booking = await bookingRepo.findOne({ where: { bookingCode: spec.code } });
    if (!booking) {
      const startDate = monthsAgoDate(spec.monthsAgo, spec.dayOfMonth, 7);
      const endDate = new Date(startDate.getTime() + tour.durationDays * DAY_MS);

      // Find or create a COMPLETED schedule for this historical trip
      let schedule = await scheduleRepo
        .createQueryBuilder('s')
        .where('s.tourId = :tourId', { tourId: Number(tour.id) })
        .andWhere('s.status = :status', { status: TourScheduleStatus.COMPLETED })
        .andWhere('DATE(s.startDate) = DATE(:startDate)', { startDate })
        .getOne();

      if (!schedule) {
        const adultPrice = Number(tour.basePrice);
        schedule = await scheduleRepo.save(
          scheduleRepo.create({
            tourId: Number(tour.id),
            startDate,
            endDate,
            price: adultPrice.toFixed(2),
            childPrice: Math.round(adultPrice * 0.7).toFixed(2),
            infantPrice: '0.00',
            maxParticipants: 20,
            bookedCount: 0,
            status: TourScheduleStatus.COMPLETED,
          }),
        );
      }

      const infants = spec.infants ?? 0;
      const numPeople = spec.adults + spec.children + infants;
      const unitPrice = Number(schedule.price);
      const childUnit = Math.round(unitPrice * 0.7);
      const subtotal = spec.adults * unitPrice + spec.children * childUnit;
      const voucher = spec.voucherCode ? vouchersByCode.get(spec.voucherCode) : undefined;
      const discountAmount = calcDiscount(subtotal, voucher);
      const totalAmount = Math.max(0, subtotal - discountAmount);
      const depositAmount = Math.round(totalAmount * 0.3);
      const createdAt = new Date(startDate.getTime() - 10 * DAY_MS);

      booking = await bookingRepo.save(
        bookingRepo.create({
          bookingCode: spec.code,
          userId: Number(customer.id),
          tourScheduleId: Number(schedule.id),
          voucherId: voucher ? Number(voucher.id) : null,
          numPeople,
          unitPrice: unitPrice.toFixed(2),
          discountAmount: discountAmount.toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          depositAmount: depositAmount.toFixed(2),
          paidAmount: totalAmount.toFixed(2),
          paymentOption: spec.option,
          status: BookingStatus.COMPLETED,
          holdExpiresAt: new Date(createdAt.getTime() + DAY_MS),
          note: idx % 3 === 0 ? 'Đón tại điểm hẹn trung tâm thành phố' : null,
          createdAt,
        }),
      );

      // Save passengers
      const paxList = buildPassengersForBooking(
        Number(booking.id),
        customer.fullName,
        spec.adults,
        spec.children,
        infants,
        unitPrice,
        idx + 1,
      );
      await passengerRepo.save(paxList.map((p) => passengerRepo.create(p)));

      // Save PAID payment(s) timestamped cleanly in target month
      const paidAtPrimary = new Date(startDate.getTime() - 5 * DAY_MS);
      if (spec.option === PaymentOption.FULL) {
        const payCode = `PAY-SEED-${String(paymentSeq++).padStart(3, '0')}`;
        await paymentRepo.save(
          paymentRepo.create({
            bookingId: Number(booking.id),
            paymentCode: payCode,
            paymentType: PaymentType.FULL_PAYMENT,
            paymentMethod: spec.method,
            amount: totalAmount.toFixed(2),
            status: PaymentStatus.PAID,
            transactionRef: `TN-${payCode}`,
            verifiedBy: adminUser ? Number(adminUser.id) : null,
            verifiedAt: paidAtPrimary,
            paidAt: paidAtPrimary,
            createdAt: paidAtPrimary,
          }),
        );
      } else {
        const depCode = `PAY-SEED-${String(paymentSeq++).padStart(3, '0')}`;
        const finalCode = `PAY-SEED-${String(paymentSeq++).padStart(3, '0')}`;
        const depPaidAt = new Date(startDate.getTime() - 8 * DAY_MS);
        const finalPaidAt = new Date(startDate.getTime() - 4 * DAY_MS);
        const remaining = Math.max(1, totalAmount - depositAmount);

        await paymentRepo.save([
          paymentRepo.create({
            bookingId: Number(booking.id),
            paymentCode: depCode,
            paymentType: PaymentType.DEPOSIT,
            paymentMethod: spec.method,
            amount: depositAmount.toFixed(2),
            status: PaymentStatus.PAID,
            transactionRef: `TN-${depCode}`,
            verifiedBy: adminUser ? Number(adminUser.id) : null,
            verifiedAt: depPaidAt,
            paidAt: depPaidAt,
            createdAt: depPaidAt,
          }),
          paymentRepo.create({
            bookingId: Number(booking.id),
            paymentCode: finalCode,
            paymentType: PaymentType.FINAL_PAYMENT,
            paymentMethod: spec.method,
            amount: remaining.toFixed(2),
            status: PaymentStatus.PAID,
            transactionRef: `TN-${finalCode}`,
            verifiedBy: adminUser ? Number(adminUser.id) : null,
            verifiedAt: finalPaidAt,
            paidAt: finalPaidAt,
            createdAt: finalPaidAt,
          }),
        ]);
      }

      createdHistoricalCount += 1;
    }

    // Seed review for completed booking (unique per userId + tourId)
    if (spec.review && booking) {
      const existingReview = await reviewRepo.findOne({
        where: { userId: Number(customer.id), tourId: Number(tour.id) },
      });
      if (!existingReview) {
        await reviewRepo.save(
          reviewRepo.create({
            userId: Number(customer.id),
            tourId: Number(tour.id),
            bookingId: Number(booking.id),
            rating: spec.review.rating,
            comment: spec.review.comment,
            status: spec.review.status,
          }),
        );
      }
    }
  }
  if (createdHistoricalCount > 0) {
    console.log(
      `+ Created ${createdHistoricalCount} historical COMPLETED bookings + payments + passengers`,
    );
  }

  // 5. Seed Upcoming Bookings (PAID, DEPOSITED, PENDING_PAYMENT, CANCELLED, EXPIRED)
  let createdUpcomingCount = 0;
  for (let idx = 0; idx < UPCOMING_ORDERS.length; idx++) {
    const spec = UPCOMING_ORDERS[idx];
    const tour = toursBySlug.get(spec.tourSlug);
    const customer = usersByEmail.get(spec.customerEmail);
    if (!tour || !customer) continue;

    const existing = await bookingRepo.findOne({ where: { bookingCode: spec.code } });
    if (existing) continue;

    const upcomingSchedules = await scheduleRepo
      .createQueryBuilder('s')
      .where('s.tourId = :tourId', { tourId: Number(tour.id) })
      .andWhere('s.status IN (:...statuses)', {
        statuses: [TourScheduleStatus.OPEN, TourScheduleStatus.FULL],
      })
      .orderBy('s.startDate', 'ASC')
      .getMany();

    const schedule = upcomingSchedules[spec.scheduleIndex] ?? upcomingSchedules[0];
    if (!schedule) continue;

    const infants = spec.infants ?? 0;
    const numPeople = spec.adults + spec.children + infants;
    const unitPrice = Number(schedule.price);
    const childUnit = Math.round(unitPrice * 0.7);
    const subtotal = spec.adults * unitPrice + spec.children * childUnit;
    const voucher = spec.voucherCode ? vouchersByCode.get(spec.voucherCode) : undefined;
    const discountAmount = calcDiscount(subtotal, voucher);
    const totalAmount = Math.max(0, subtotal - discountAmount);
    const depositAmount = Math.round(totalAmount * 0.3);

    let paidAmount = 0;
    if (spec.status === BookingStatus.PAID) {
      paidAmount = totalAmount;
    } else if (spec.status === BookingStatus.DEPOSITED) {
      paidAmount = depositAmount;
    } else if (spec.status === BookingStatus.CANCELLED) {
      paidAmount = spec.option === PaymentOption.FULL ? totalAmount : depositAmount;
    }

    const holdExpiresAt =
      spec.status === BookingStatus.EXPIRED
        ? new Date(now.getTime() - 12 * HOUR_MS)
        : new Date(now.getTime() + (18 + (idx % 5)) * HOUR_MS);

    const booking = await bookingRepo.save(
      bookingRepo.create({
        bookingCode: spec.code,
        userId: Number(customer.id),
        tourScheduleId: Number(schedule.id),
        voucherId: voucher ? Number(voucher.id) : null,
        numPeople,
        unitPrice: unitPrice.toFixed(2),
        discountAmount: discountAmount.toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        depositAmount: depositAmount.toFixed(2),
        paidAmount: paidAmount.toFixed(2),
        paymentOption: spec.option,
        status: spec.status,
        holdExpiresAt,
        cancelReason: spec.cancelReason ?? null,
        cancelledAt:
          spec.status === BookingStatus.CANCELLED ? new Date(now.getTime() - 2 * DAY_MS) : null,
        note: idx % 4 === 0 ? 'Vui lòng liên hệ trước ngày đi 1 ngày' : null,
      }),
    );

    // Passengers
    const paxList = buildPassengersForBooking(
      Number(booking.id),
      customer.fullName,
      spec.adults,
      spec.children,
      infants,
      unitPrice,
      idx + 40,
    );
    await passengerRepo.save(paxList.map((p) => passengerRepo.create(p)));

    // Payments
    const recentPaidAt = new Date(now.getTime() - ((idx % 5) + 1) * DAY_MS);
    if (spec.status === BookingStatus.PAID) {
      const code = `PAY-UP-${String(idx + 1).padStart(3, '0')}`;
      await paymentRepo.save(
        paymentRepo.create({
          bookingId: Number(booking.id),
          paymentCode: code,
          paymentType: PaymentType.FULL_PAYMENT,
          paymentMethod: idx % 2 === 0 ? PaymentMethod.MOCK_GATEWAY : PaymentMethod.BANK_TRANSFER,
          amount: totalAmount.toFixed(2),
          status: PaymentStatus.PAID,
          transactionRef: `VCB-${code}`,
          verifiedBy: adminUser ? Number(adminUser.id) : null,
          verifiedAt: recentPaidAt,
          paidAt: recentPaidAt,
          createdAt: recentPaidAt,
        }),
      );
    } else if (spec.status === BookingStatus.DEPOSITED) {
      const depCode = `PAY-UP-${String(idx + 1).padStart(3, '0')}-D`;
      await paymentRepo.save(
        paymentRepo.create({
          bookingId: Number(booking.id),
          paymentCode: depCode,
          paymentType: PaymentType.DEPOSIT,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          amount: depositAmount.toFixed(2),
          status: PaymentStatus.PAID,
          transactionRef: `MB-${depCode}`,
          verifiedBy: adminUser ? Number(adminUser.id) : null,
          verifiedAt: recentPaidAt,
          paidAt: recentPaidAt,
          createdAt: recentPaidAt,
        }),
      );

      if (spec.pendingPaymentType === PaymentType.FINAL_PAYMENT) {
        const finalCode = `PAY-UP-${String(idx + 1).padStart(3, '0')}-F`;
        const remaining = Math.max(1, totalAmount - depositAmount);
        await paymentRepo.save(
          paymentRepo.create({
            bookingId: Number(booking.id),
            paymentCode: finalCode,
            paymentType: PaymentType.FINAL_PAYMENT,
            paymentMethod: PaymentMethod.BANK_TRANSFER,
            amount: remaining.toFixed(2),
            status: PaymentStatus.PENDING,
            transactionRef: `MB-FINAL-${idx + 1}`,
            note: `Chuyển khoản đóng nốt 70% đơn ${spec.code}`,
          }),
        );
      }
    } else if (spec.status === BookingStatus.PENDING_PAYMENT && spec.pendingPaymentType) {
      const pCode = `PAY-UP-${String(idx + 1).padStart(3, '0')}-P`;
      const amount = spec.pendingPaymentType === PaymentType.DEPOSIT ? depositAmount : totalAmount;
      await paymentRepo.save(
        paymentRepo.create({
          bookingId: Number(booking.id),
          paymentCode: pCode,
          paymentType: spec.pendingPaymentType,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          amount: amount.toFixed(2),
          status: PaymentStatus.PENDING,
          transactionRef: `VCB-WAIT-${idx + 1}`,
          note: `TT ${spec.code}`,
        }),
      );
    } else if (spec.status === BookingStatus.CANCELLED) {
      const origPaidAt = monthsAgoDate(idx % 3, 12, 10);
      const origCode = `PAY-UP-${String(idx + 1).padStart(3, '0')}-O`;
      await paymentRepo.save(
        paymentRepo.create({
          bookingId: Number(booking.id),
          paymentCode: origCode,
          paymentType:
            spec.option === PaymentOption.FULL ? PaymentType.FULL_PAYMENT : PaymentType.DEPOSIT,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          amount: paidAmount.toFixed(2),
          status: PaymentStatus.PAID,
          transactionRef: `MB-${origCode}`,
          verifiedBy: adminUser ? Number(adminUser.id) : null,
          verifiedAt: origPaidAt,
          paidAt: origPaidAt,
          createdAt: origPaidAt,
        }),
      );

      if (spec.pendingRefundPercent && spec.pendingRefundPercent > 0) {
        const refundAmount = Math.round((paidAmount * spec.pendingRefundPercent) / 100);
        const refCode = `PAY-UP-${String(idx + 1).padStart(3, '0')}-R`;
        const refPaidAt = new Date(origPaidAt.getTime() + 2 * DAY_MS);
        await paymentRepo.save(
          paymentRepo.create({
            bookingId: Number(booking.id),
            paymentCode: refCode,
            paymentType: PaymentType.REFUND,
            paymentMethod: PaymentMethod.BANK_TRANSFER,
            amount: refundAmount.toFixed(2),
            status: spec.refundCompleted ? PaymentStatus.REFUNDED : PaymentStatus.PENDING,
            transactionRef: spec.refundCompleted ? `VCB-REF-${idx + 1}` : null,
            note: `Hoàn ${spec.pendingRefundPercent}% theo chính sách hủy tour`,
            verifiedBy: spec.refundCompleted && adminUser ? Number(adminUser.id) : null,
            verifiedAt: spec.refundCompleted ? refPaidAt : null,
            paidAt: spec.refundCompleted ? refPaidAt : null,
            createdAt: refPaidAt,
          }),
        );
      }
    } else if (spec.status === BookingStatus.EXPIRED && spec.hasFailedPayment) {
      const failCode = `PAY-UP-${String(idx + 1).padStart(3, '0')}-X`;
      await paymentRepo.save(
        paymentRepo.create({
          bookingId: Number(booking.id),
          paymentCode: failCode,
          paymentType: PaymentType.DEPOSIT,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          amount: depositAmount.toFixed(2),
          status: PaymentStatus.FAILED,
          transactionRef: `INVALID-REF-${idx + 1}`,
          note: 'Không tìm thấy giao dịch khớp sao kê ngân hàng',
          verifiedBy: adminUser ? Number(adminUser.id) : null,
          verifiedAt: new Date(now.getTime() - DAY_MS),
        }),
      );
    }

    createdUpcomingCount += 1;
  }
  if (createdUpcomingCount > 0) {
    console.log(`+ Created ${createdUpcomingCount} upcoming/active/cancelled/expired bookings`);
  }

  // 6. Recalculate exact bookedCount & OPEN/FULL status on all schedules + voucher usedCount
  const activeStatuses = [
    BookingStatus.PENDING_PAYMENT,
    BookingStatus.DEPOSITED,
    BookingStatus.PAID,
    BookingStatus.COMPLETED,
  ];
  const allSchedules = await scheduleRepo.find();
  for (const sch of allSchedules) {
    const raw = await bookingRepo
      .createQueryBuilder('b')
      .select('COALESCE(SUM(b.numPeople), 0)', 'total')
      .where('b.tourScheduleId = :scheduleId', { scheduleId: Number(sch.id) })
      .andWhere('b.status IN (:...statuses)', { statuses: activeStatuses })
      .getRawOne<{ total: string }>();

    const totalBooked = Number(raw?.total ?? 0);
    if (totalBooked > sch.maxParticipants) {
      sch.maxParticipants = totalBooked;
    }
    sch.bookedCount = totalBooked;
    if (sch.status === TourScheduleStatus.OPEN && sch.bookedCount >= sch.maxParticipants) {
      sch.status = TourScheduleStatus.FULL;
    } else if (sch.status === TourScheduleStatus.FULL && sch.bookedCount < sch.maxParticipants) {
      sch.status = TourScheduleStatus.OPEN;
    }
    await scheduleRepo.save(sch);
  }

  for (const v of allVouchers) {
    if (v.code === 'TET2026') continue;
    const count = await bookingRepo.count({ where: { voucherId: Number(v.id) } });
    if (count > v.usedCount) {
      v.usedCount = Math.min(count, v.usageLimit);
      await voucherRepo.save(v);
    }
  }

  // 7. Seed favorites for customers (including default user@tourbooking.local)
  const favoritePairs: Array<[string, string]> = [
    ['user@tourbooking.local', 'kham-pha-phu-quoc-3n2d'],
    ['user@tourbooking.local', 'du-thuyen-5-sao-vinh-ha-long-2n1d'],
    ['user@tourbooking.local', 'han-quoc-seoul-nami-everland-5n4d'],
    ['user@tourbooking.local', 'da-lat-san-may-datanla-glamping-3n2d'],
    ['minhanh.nguyen@tournow.vn', 'bali-nusa-penida-ubud-4n3d'],
    ['minhanh.nguyen@tournow.vn', 'nhat-ban-tokyo-phu-si-kyoto-osaka-6n5d'],
    ['quocbao.tran@tournow.vn', 'trekking-ta-nang-phan-dung-2n1d'],
    ['thuha.le@tournow.vn', 'quy-nhon-ky-co-eo-gio-phu-yen-4n3d'],
  ];

  for (const [email, slug] of favoritePairs) {
    const u = usersByEmail.get(email);
    const t = toursBySlug.get(slug);
    if (!u || !t) continue;
    const exists = await favoriteRepo.findOne({
      where: { userId: Number(u.id), tourId: Number(t.id) },
    });
    if (!exists) {
      await favoriteRepo.save(favoriteRepo.create({ userId: Number(u.id), tourId: Number(t.id) }));
    }
  }

  // 8. Seed initial persistent notifications for Admin & default Customer
  const demoCustomer = usersByEmail.get('user@tourbooking.local');
  const seedNotifications: Array<{
    id: string;
    userId: number;
    type: string;
    title: string;
    message: string;
    bookingCode?: string;
    isRead: boolean;
    hoursAgo: number;
  }> = [];

  if (adminUser) {
    seedNotifications.push(
      {
        id: '00000000-0000-4000-8000-000000000001',
        userId: Number(adminUser.id),
        type: 'PAYMENT_CREATED',
        title: 'Yêu cầu thanh toán mới',
        message: 'Đơn TN-SEED-043 (Bùi Khánh Linh) vừa gửi chuyển khoản cọc 30% chờ xác nhận.',
        bookingCode: 'TN-SEED-043',
        isRead: false,
        hoursAgo: 1,
      },
      {
        id: '00000000-0000-4000-8000-000000000002',
        userId: Number(adminUser.id),
        type: 'PAYMENT_CREATED',
        title: 'Yêu cầu đóng nốt 70% mới',
        message: 'Đơn TN-SEED-033 (Phạm Hoàng Nam) vừa chuyển khoản phần còn lại chờ đối soát.',
        bookingCode: 'TN-SEED-033',
        isRead: false,
        hoursAgo: 3,
      },
      {
        id: '00000000-0000-4000-8000-000000000003',
        userId: Number(adminUser.id),
        type: 'BOOKING_CANCELLED',
        title: 'Yêu cầu hoàn tiền mới',
        message:
          'Đơn TN-SEED-046 đã hủy trước ≥ 7 ngày và phát sinh khoản hoàn 80% chờ chuyển khoản.',
        bookingCode: 'TN-SEED-046',
        isRead: false,
        hoursAgo: 5,
      },
      {
        id: '00000000-0000-4000-8000-000000000004',
        userId: Number(adminUser.id),
        type: 'PAYMENT_VERIFIED',
        title: 'Thanh toán trực tuyến thành công',
        message: 'Đơn TN-SEED-026 (Nguyễn Văn Khách) đã thanh toán đủ 100% qua cổng thanh toán.',
        bookingCode: 'TN-SEED-026',
        isRead: true,
        hoursAgo: 16,
      },
    );
  }

  if (demoCustomer) {
    seedNotifications.push(
      {
        id: '00000000-0000-4000-8000-000000000005',
        userId: Number(demoCustomer.id),
        type: 'BOOKING_CREATED',
        title: 'Đặt tour thành công',
        message:
          'Đơn TN-SEED-042 đã được tạo và giữ chỗ trong 24 giờ. Vui lòng hoàn tất thanh toán đúng hạn.',
        bookingCode: 'TN-SEED-042',
        isRead: false,
        hoursAgo: 2,
      },
      {
        id: '00000000-0000-4000-8000-000000000006',
        userId: Number(demoCustomer.id),
        type: 'PAYMENT_VERIFIED',
        title: 'Thanh toán đã được xác nhận',
        message: 'Giao dịch đặt cọc 30% cho đơn TN-SEED-032 đã được xác nhận thành công.',
        bookingCode: 'TN-SEED-032',
        isRead: false,
        hoursAgo: 8,
      },
      {
        id: '00000000-0000-4000-8000-000000000007',
        userId: Number(demoCustomer.id),
        type: 'PAYMENT_VERIFIED',
        title: 'Thanh toán đủ 100% thành công',
        message:
          'Đơn TN-SEED-026 (Khám phá Phú Quốc 3N2Đ) đã hoàn tất thanh toán. Chúc bạn chuyến đi vui vẻ!',
        bookingCode: 'TN-SEED-026',
        isRead: true,
        hoursAgo: 24,
      },
    );
  }

  for (const n of seedNotifications) {
    const exists = await notificationRepo.findOne({ where: { id: n.id } });
    if (!exists) {
      const booking = n.bookingCode
        ? await bookingRepo.findOne({ where: { bookingCode: n.bookingCode } })
        : null;
      await notificationRepo.save(
        notificationRepo.create({
          id: n.id,
          userId: n.userId,
          type: n.type,
          title: n.title,
          message: n.message,
          bookingId: booking ? Number(booking.id) : null,
          bookingCode: n.bookingCode ?? null,
          scheduleId: null,
          isRead: n.isRead,
          createdAt: new Date(now.getTime() - n.hoursAgo * HOUR_MS),
        }),
      );
    }
  }

  console.log(
    'Rich demo business data (users, bookings, passengers, payments, reviews, favorites, notifications) seeded!',
  );
}
