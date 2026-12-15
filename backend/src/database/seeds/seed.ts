import * as bcrypt from 'bcryptjs';
import {
  TourScheduleStatus,
  TourStatus,
  UserRole,
  UserStatus,
  VoucherDiscountType,
  VoucherStatus,
} from '../../common/constants/enums';
import { AppDataSource } from '../data-source';
import { Category, Tour, TourSchedule, User, Voucher } from '../entities';

async function seed() {
  await AppDataSource.initialize();
  console.log('Connected to database. Running seeder...');

  const userRepo = AppDataSource.getRepository(User);
  const categoryRepo = AppDataSource.getRepository(Category);
  const tourRepo = AppDataSource.getRepository(Tour);
  const scheduleRepo = AppDataSource.getRepository(TourSchedule);
  const voucherRepo = AppDataSource.getRepository(Voucher);

  // 1. Seed Users (Admin + Customer)
  const passwordHash = await bcrypt.hash('Password123!', 10);
  const defaultUsers = [
    {
      email: 'admin@tourbooking.local',
      passwordHash,
      fullName: 'System Administrator',
      phone: '0900000001',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
    {
      email: 'user@tourbooking.local',
      passwordHash,
      fullName: 'Nguyễn Văn Khách',
      phone: '0900000002',
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    },
  ];

  for (const u of defaultUsers) {
    const exists = await userRepo.findOne({ where: { email: u.email } });
    if (!exists) {
      await userRepo.save(userRepo.create(u));
      console.log(`+ Created user: ${u.email} (${u.role})`);
    }
  }

  // 2. Seed Categories
  const categorySeeds = [
    {
      name: 'Tour Biển Đảo',
      slug: 'tour-bien-dao',
      description: 'Khám phá các bãi biển đẹp nhất Việt Nam: Phú Quốc, Nha Trang, Quy Nhơn.',
    },
    {
      name: 'Tour Núi & Khám Phá',
      slug: 'tour-nui-kham-pha',
      description: 'Trải nghiệm thiên nhiên hùng vĩ vùng cao Tây Bắc: Sapa, Hà Giang, Mộc Châu.',
    },
    {
      name: 'Tour Văn Hóa & Di Sản',
      slug: 'tour-van-hoa-di-san',
      description: 'Hành trình di sản miền Trung: Đà Nẵng, Hội An, Cố đô Huế.',
    },
    {
      name: 'Tour Nghỉ Dưỡng & Cao Nguyên',
      slug: 'tour-nghi-duong-cao-nguyen',
      description:
        'Tận hưởng không khí se lạnh, săn mây và glamping tại Đà Lạt, Măng Đen, Tây Nguyên.',
    },
    {
      name: 'Tour Miền Tây Sông Nước',
      slug: 'tour-mien-tay-song-nuoc',
      description:
        'Trải nghiệm chợ nổi Cái Răng, miệt vườn trái cây và rừng tràm Trà Sư miền Tây Nam Bộ.',
    },
    {
      name: 'Tour Du Thuyền & Vịnh',
      slug: 'tour-du-thuyen-vinh',
      description:
        'Hải trình nghỉ dưỡng du thuyền 5 sao trên Vịnh Hạ Long, Vịnh Lan Hạ và di sản Ninh Bình.',
    },
  ];

  const categoriesBySlug = new Map<string, Category>();
  for (const c of categorySeeds) {
    let cat = await categoryRepo.findOne({ where: { slug: c.slug } });
    if (!cat) {
      cat = await categoryRepo.save(categoryRepo.create(c));
      console.log(`+ Created category: ${c.name}`);
    }
    categoriesBySlug.set(c.slug, cat);
  }

  // 3. Seed Tours & Upcoming TourSchedules
  const tourSeeds = [
    {
      categorySlug: 'tour-bien-dao',
      title: 'Khám phá Phú Quốc 3N2Đ — Đảo Ngọc & Lặn Ngắm San Hô',
      slug: 'kham-pha-phu-quoc-3n2d',
      description: `Hành trình 3 ngày 2 đêm đưa bạn chạm tới vẻ đẹp trọn vẹn nhất của Đảo Ngọc Phú Quốc — từ làn nước xanh ngọc bích tại quần đảo An Thới, tuyến cáp treo 3 dây vượt biển dài nhất thế giới tới Hòn Thơm, đến khung cảnh hoàng hôn lãng mạn kiểu Địa Trung Hải tại Thị trấn Hoàng Hôn (Sunset Town).

Điểm nhấn nổi bật:
• Trải nghiệm cano cao tốc tham quan 4 hòn đảo đẹp nhất Nam Đảo: Hòn Móng Tay, Hòn Gầm Ghì (lặn ngắm rạn san hô tự nhiên), Hòn Mây Rút Trong và Hòn Thơm.
• Nghỉ dưỡng 2 đêm tại khách sạn/resort tiêu chuẩn 4 sao trung tâm Dương Đông hoặc Nam Đảo, có hồ bơi ngoài trời và buffet sáng hàng ngày.
• Thưởng thức ẩm thực địa phương đặc sắc: gỏi cá trích, bún quậy Kiến Xây, và tiệc BBQ hải sản tươi sống bên bờ biển.
• Tặng bộ ảnh flycam & chụp hình SUP chuyên nghiệp tại Hòn Mây Rút cùng hướng dẫn viên bản địa nhiệt tình suốt tuyến.

Phù hợp cho nhóm bạn trẻ, gia đình có trẻ nhỏ và cặp đôi tìm kiếm kỳ nghỉ biển kết hợp trải nghiệm khám phá nhẹ nhàng, lịch trình cân đối không chạy đua điểm đến.`,
      itinerary:
        'Ngày 1: Đón sân bay Phú Quốc — Nam Đảo — Sunset Town — Cầu Hôn | Sáng (08:30 - 11:30): Xe và HDV đón đoàn tại sân bay Phú Quốc, di chuyển về trung tâm Dương Đông tham quan nhanh và gửi hành lý. Trưa (11:30 - 13:30): Dùng bữa trưa đặc sản gỏi cá trích Phú Quốc, sau đó nhận phòng khách sạn 4 sao nghỉ ngơi. Chiều (14:30 - 18:00): Khởi hành đi Nam Đảo tham quan nhà thùng nước mắm truyền thống, cơ sở nuôi cấy ngọc trai, check-in Thị trấn Hoàng Hôn (Sunset Town) và dạo bước trên Cầu Hôn ngắm hoàng hôn. Tối (18:30 - 21:30): Ăn tối hải sản tại chợ đêm Vui-Fest Bazaar, tự do xem show diễn nghệ thuật & pháo hoa bên biển.\nNgày 2: Cano cao tốc 4 Đảo — Lặn ngắm san hô — Cáp treo Hòn Thơm | Sáng (07:30 - 11:30): Dùng buffet sáng tại khách sạn. 08:30 lên cano cao tốc tại cảng An Thới, khám phá Hòn Móng Tay (tắm biển, chụp ảnh), Hòn Gầm Ghì (trang bị kính lặn, ống thở ngắm san hô tự nhiên) và Hòn Mây Rút Trong (quay flycam, chèo SUP). Trưa (11:30 - 13:30): Dùng bữa trưa hải sản 8 món tươi sống trên đảo. Chiều (13:30 - 17:00): Di chuyển sang Hòn Thơm vui chơi tại Công viên nước Aquatopia và trải nghiệm tuyến cáp treo 3 dây vượt biển trở về đất liền. Tối (18:30 - 21:00): Tiệc BBQ hải sản và tự do khám phá Phú Quốc về đêm.\nNgày 3: Dinh Cậu — Vườn tiêu — Mua sắm đặc sản — Tiễn sân bay | Sáng (07:30 - 11:00): Dùng buffet sáng, tự do tắm biển hoặc nghỉ ngơi tại hồ bơi. 09:30 làm thủ tục trả phòng, tham quan Dinh Cậu, vườn tiêu xanh Phú Quốc và cơ sở rượu sim rừng mua quà đặc sản. Trưa (11:30 - 13:30): Dùng bữa trưa đặc sản bún quậy Kiến Xây. Chiều (14:00 - 15:30): Xe đưa đoàn ra sân bay Phú Quốc làm thủ tục đáp chuyến bay về điểm xuất phát, kết thúc hành trình.',
      basePrice: '4500000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 60,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Phú Quốc',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-nui-kham-pha',
      title: 'Chinh phục Sapa & Đỉnh Fansipan 3N2Đ',
      slug: 'chinh-phuc-sapa-fansipan-3n2d',
      description: `Khám phá thị trấn trong mây Sapa qua hành trình 3 ngày 2 đêm đậm chất văn hóa vùng cao Tây Bắc. Chuyến đi kết hợp hài hòa giữa chinh phục "Nóc nhà Đông Dương" Fansipan ở độ cao 3.143m, dạo bước giữa những thửa ruộng bậc thang hùng vĩ và tìm hiểu đời sống bản địa của đồng bào H'Mông, Dao Đỏ.

Điểm nhấn nổi bật:
• Chinh phục đỉnh Fansipan bằng hệ thống cáp treo 3 dây hiện đại, chiêm bái quần thể tâm linh trên mây và săn biển mây bồng bềnh từ độ cao trên 3.000m.
• Khám phá bản Cát Cát cổ kính với thác Tiên Sa, cối xay nước khổng lồ và trải nghiệm thuê trang phục dân tộc chụp ảnh giữa núi rừng Hoàng Liên Sơn.
• Ngắm hoàng hôn ngoạn mục tại Đèo Ô Quy Hồ — một trong "Tứ đại đỉnh đèo" hùng vĩ nhất miền Bắc và check-in Cổng Trời Sapa.
• Thưởng thức đặc sản Tây Bắc chuẩn vị: lẩu cá hồi/cá tầm Sapa nóng hổi, thắng cố, thịt lợn cắp nách nướng than hoa và cơm lam ống nứa.

Xe giường nằm/limousine cao cấp khứ hồi Hà Nội – Sapa theo cao tốc Nội Bài – Lào Cai êm ái, khách sạn 3–4 sao trung tâm gần Nhà thờ Đá thuận tiện dạo bộ buổi tối.`,
      itinerary:
        "Ngày 1: Hà Nội — Cao tốc Lào Cai — Sapa — Bản Cát Cát | Sáng (06:30 - 12:00): Xe limousine đón đoàn tại Hà Nội khởi hành đi Sapa theo cao tốc Nội Bài – Lào Cai, dừng nghỉ giữa chặng. Trưa (12:00 - 14:00): Đến thị trấn Sapa, ăn trưa thực đơn đặc sản vùng cao và nhận phòng khách sạn nghỉ ngơi. Chiều (14:30 - 17:30): HDV đưa đoàn tản bộ khám phá Bản Cát Cát của người H'Mông, tham quan thác Tiên Sa, cối xay nước và xem biểu diễn văn nghệ dân tộc. Tối (18:30 - 21:30): Thưởng thức lẩu cá hồi/cá tầm Sapa nóng hổi, tự do dạo Nhà thờ Đá và chợ đêm đồ nướng.\nNgày 2: Chinh phục Đỉnh Fansipan 3.143m — Đèo Ô Quy Hồ | Sáng (07:30 - 11:30): Ăn sáng buffet, 08:00 xe đưa đoàn tới ga cáp treo Fansipan Legend, chinh phục Nóc nhà Đông Dương 3.143m và chiêm bái quần thể tâm linh trên mây. Trưa (12:00 - 13:30): Dùng buffet trưa tại nhà hàng Vân Sam. Chiều (14:30 - 17:30): Tham quan Đèo Ô Quy Hồ và Cổng Trời Sapa săn mây, chụp ảnh hoàng hôn trên dãy Hoàng Liên Sơn. Tối (18:30 - 21:00): Ăn tối đặc sản nướng Tây Bắc và tự do nghỉ ngơi.\nNgày 3: Núi Hàm Rồng / Moana Sapa — Chợ phiên — Trở về Hà Nội | Sáng (07:30 - 11:00): Ăn sáng, tham quan khu du lịch Núi Hàm Rồng (Sân Mây, Cổng Trời) hoặc tổ hợp check-in Moana Sapa. Trưa (11:30 - 13:00): Trả phòng khách sạn, ăn trưa và mua sắm đặc sản (thịt trâu gác bếp, táo mèo, hạt dẻ). Chiều (13:30 - 19:30): Lên xe limousine khởi hành về Hà Nội, trả khách tại điểm hẹn ban đầu, kết thúc chuyến đi.",
      basePrice: '3800000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 30,
      departureLocation: 'Hà Nội',
      destination: 'Sapa',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-van-hoa-di-san',
      title: 'Hành trình Di sản Đà Nẵng — Hội An — Huế 4N3Đ',
      slug: 'di-san-da-nang-hoi-an-hue-4n3d',
      description: `Hành trình 4 ngày 3 đêm kết nối trọn vẹn "Con đường Di sản Miền Trung" qua 3 điểm đến trứ danh: thành phố biển năng động Đà Nẵng, thương cảng cổ lung linh đèn lồng Hội An và Cố đô Huế trầm mặc uy nghi bên dòng sông Hương thơ mộng.

Điểm nhấn nổi bật:
• Dạo bước trên Cầu Vàng nổi tiếng thế giới tại Sun World Bà Nà Hills, khám phá Làng Pháp cổ kính, Vườn hoa Le Jardin D'Amour và vui chơi không giới hạn tại Fantasy Park.
• Chiêm ngưỡng vẻ đẹp huyền ảo của Phố cổ Hội An về đêm với Chùa Cầu Nhật Bản, hội quán Phúc Kiến, thả hoa đăng trên sông Hoài và thưởng thức cao lầu, cơm gà phố Hội.
• Vượt Đèo Hải Vân — "Thiên hạ đệ nhất hùng quan" ngắm vịnh Lăng Cô xanh biếc, tham quan Đại Nội Kinh Thành Huế, Lăng Khải Định và Chùa Thiên Mụ cổ kính.
• Lưu trú khách sạn 4 sao trung tâm tại Đà Nẵng & Huế, thưởng thức đầy đủ tinh hoa ẩm thực miền Trung (mì Quảng, bánh tráng cuốn thịt heo 2 đầu da, bún bò Huế, chè cung đình).

Lịch trình thiết kế khoa học cho cả gia đình nhiều thế hệ, nhịp độ di chuyển vừa phải, kết hợp hoàn hảo giữa nghỉ dưỡng biển, vui chơi giải trí và tìm hiểu lịch sử – văn hóa Việt Nam.`,
      itinerary:
        "Ngày 1: Đà Nẵng — Bán đảo Sơn Trà — Ngũ Hành Sơn — Phố cổ Hội An | Sáng (08:30 - 11:30): Đón đoàn tại sân bay/ga Đà Nẵng, đưa về trung tâm gửi hành lý. Trưa (11:30 - 13:30): Ăn trưa đặc sản bánh tráng cuốn thịt heo 2 đầu da, nhận phòng khách sạn 4 sao gần biển Mỹ Khê. Chiều (14:30 - 17:30): Tham quan Bán đảo Sơn Trà viếng Chùa Linh Ứng, khám phá danh thắng Ngũ Hành Sơn và làng đá mỹ nghệ Non Nước. Tối (18:00 - 21:30): Vào Phố cổ Hội An ăn tối cao lầu – cơm gà, dạo Chùa Cầu, thả hoa đăng sông Hoài rồi về Đà Nẵng nghỉ đêm.\nNgày 2: Sun World Bà Nà Hills — Cầu Vàng — Biển Mỹ Khê | Sáng (07:30 - 11:30): Buffet sáng, 08:00 khởi hành lên Bà Nà Hills, đi cáp treo check-in Cầu Vàng, Hầm rượu Debay, Vườn hoa Le Jardin D'Amour. Trưa (11:30 - 13:30): Thưởng thức buffet quốc tế hơn 70 món tại Làng Pháp. Chiều (13:30 - 17:30): Vui chơi tại Fantasy Park, 15:30 xuống cáp treo về tắm biển Mỹ Khê. Tối (18:30 - 21:30): Ăn tối hải sản Đà Nẵng, tự do ngắm Cầu Rồng và Cầu Tình Yêu.\nNgày 3: Vượt Đèo Hải Vân — Vịnh Lăng Cô — Đại Nội Huế — Ca Huế | Sáng (07:30 - 11:30): Ăn sáng, trả phòng và khởi hành đi Huế qua Đèo Hải Vân, dừng chân chụp ảnh Vịnh Lăng Cô & đầm Lập An. Trưa (12:00 - 13:30): Ăn trưa đặc sản bún bò Huế & bánh bèo nậm lọc, nhận phòng khách sạn. Chiều (14:30 - 17:30): Tham quan Đại Nội Kinh Thành Huế (Ngọ Môn, Điện Thái Hòa, Tử Cấm Thành). Tối (18:30 - 21:00): Ăn tối ẩm thực cung đình và nghe Ca Huế trên thuyền rồng sông Hương.\nNgày 4: Chùa Thiên Mụ — Lăng Khải Định — Chợ Đông Ba — Tiễn sân bay | Sáng (07:30 - 11:00): Dùng buffet sáng, viếng Chùa Thiên Mụ bên sông Hương và tham quan Lăng Khải Định. Trưa (11:30 - 13:30): Ghé Chợ Đông Ba mua đặc sản mè xửng, tôm chua làm quà và ăn trưa. Chiều (14:00 - 16:00): Tiễn đoàn ra sân bay Phú Bài hoặc sân bay Đà Nẵng, kết thúc hành trình.",
      basePrice: '5200000.00',
      durationDays: 4,
      maxAdvanceBookingDays: 90,
      departureLocation: 'Đà Nẵng',
      destination: 'Đà Nẵng - Hội An - Huế',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-bien-dao',
      title: 'Nha Trang — Vịnh San Hô & VinWonders 3N2Đ',
      slug: 'nha-trang-vinh-san-ho-vinwonders-3n2d',
      description: `Kỳ nghỉ biển sôi động 3 ngày 2 đêm tại thành phố biển Nha Trang — kết hợp trọn vẹn giữa cano khám phá vịnh đảo trong xanh, tắm bùn khoáng nóng thư giãn và vui chơi không giới hạn tại công viên giải trí VinWonders Hòn Tre.

Điểm nhấn nổi bật:
• Cano cao tốc tham quan Vịnh San Hô, Làng Chài và Hòn Tằm với trải nghiệm lặn ngắm san hô & tắm bùn khoáng trên đảo.
• Vé trọn gói cáp treo vượt biển và vui chơi cả ngày tại VinWonders Nha Trang, xem Tata Show hoành tráng buổi tối.
• Lưu trú khách sạn 4 sao mặt biển Trần Phú, thưởng thức nem nướng Ninh Hòa, bún chả cá và tiệc hải sản tươi sống.`,
      itinerary:
        'Ngày 1: Đón sân bay Cam Ranh — Tháp Bà Ponagar — Chùa Long Sơn — Biển Trần Phú | Sáng (08:30 - 11:30): Đón đoàn tại sân bay Cam Ranh, di chuyển về trung tâm Nha Trang ăn trưa đặc sản nem nướng Ninh Hòa. Trưa (12:00 - 14:00): Nhận phòng khách sạn 4 sao gần biển Trần Phú nghỉ ngơi. Chiều (14:30 - 17:30): Tham quan Tháp Bà Ponagar cổ kính, Chùa Long Sơn và trải nghiệm tắm bùn khoáng nóng I-Resort. Tối (18:30 - 21:00): Ăn tối hải sản, tự do dạo Quảng trường 2/4 và chợ đêm Nha Trang.\nNgày 2: Cano Vịnh San Hô — Làng Chài — Đảo Hòn Tằm | Sáng (07:30 - 11:30): Buffet sáng, 08:30 lên cano tại cảng Vĩnh Trường khám phá Vịnh San Hô, tự do tắm biển và lặn ngắm san hô bằng kính lặn/ống thở. Trưa (11:30 - 13:30): Dùng bữa trưa hải sản trên nhà hàng nổi Làng Chài. Chiều (13:30 - 16:30): Di chuyển sang Hòn Tằm thư giãn hồ bơi vô cực và bãi biển riêng. Tối (18:30 - 21:30): Thưởng thức ẩm thực địa phương và tự do khám phá phố biển về đêm.\nNgày 3: VinWonders Hòn Tre — Chợ Đầm — Tiễn sân bay | Sáng (07:30 - 11:30): Buffet sáng, trả phòng gửi hành lý, tự do vui chơi tại VinWonders hoặc mua sắm đặc sản yến sào, mực rim me tại Chợ Đầm. Trưa (12:00 - 13:30): Ăn trưa bún chả cá Nha Trang. Chiều (14:00 - 15:30): Xe tiễn đoàn ra sân bay Cam Ranh, kết thúc chuyến đi.',
      basePrice: '3950000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 60,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Nha Trang',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-bien-dao',
      title: 'Quy Nhơn — Kỳ Co — Eo Gió — Phú Yên 4N3Đ',
      slug: 'quy-nhon-ky-co-eo-gio-phu-yen-4n3d',
      description: `Hành trình 4 ngày 3 đêm khám phá cung đường biển hoang sơ đẹp bậc nhất Duyên hải Nam Trung Bộ: "Maldives Việt Nam" Kỳ Co – Eo Gió tại Quy Nhơn và xứ hoa vàng cỏ xanh Gành Đá Đĩa – Bãi Xép tại Phú Yên.

Điểm nhấn nổi bật:
• Cano cao tốc ra bãi biển Kỳ Co nước xanh 2 màu, lặn ngắm san hô Bãi Dứa và check-in con đường ven biển Eo Gió.
• Khám phá trọn vẹn Phú Yên: Nhà thờ Mằng Lăng, kỳ quan thiên nhiên Gành Đá Đĩa, Đầm Ô Loan và Bãi Xép.
• Thưởng thức hải sản tươi ngon giá bình dân: sò huyết đầm Ô Loan, bánh xèo tôm nhảy, bún chả cá Quy Nhơn.`,
      itinerary:
        'Ngày 1: Đón sân bay Phù Cát — Chùa Thiên Hưng — Tháp Đôi — Biển Quy Nhơn | Sáng (08:30 - 11:30): Đón đoàn tại sân bay Phù Cát, viếng Chùa Thiên Hưng nổi tiếng. Trưa (11:30 - 13:30): Ăn trưa đặc sản bánh hỏi cháo lòng, nhận phòng khách sạn 4 sao nghỉ ngơi. Chiều (14:30 - 17:30): Tham quan Tháp Đôi Chăm Pa, Khu du lịch Ghềnh Ráng Tiên Sa và bãi tắm Hoàng Hậu. Tối (18:30 - 21:00): Ăn tối hải sản và dạo phố ẩm thực Ngô Văn Sở.\nNgày 2: Cano Kỳ Co — Lặn san hô Bãi Dứa — Eo Gió — Đồi cát Phương Mai | Sáng (07:30 - 11:30): Buffet sáng, 08:00 đi Nhơn Lý lên cano ra Đảo Kỳ Co tắm biển, chụp ảnh cầu Tình Yêu và lặn ngắm san hô tại Bãi Dứa. Trưa (11:30 - 13:30): Thưởng thức bữa trưa hải sản 9 món tại làng chài Nhơn Lý. Chiều (14:00 - 17:30): Check-in Eo Gió, Tịnh xá Ngọc Hòa và trượt cát tại Đồi cát Phương Mai. Tối (18:30 - 21:00): Tự do khám phá Quy Nhơn về đêm.\nNgày 3: Khám phá Phú Yên — Nhà thờ Mằng Lăng — Gành Đá Đĩa — Bãi Xép | Sáng (07:30 - 11:30): Khởi hành đi Phú Yên tham quan Nhà thờ Mằng Lăng (nơi lưu giữ cuốn sách chữ Quốc ngữ đầu tiên) và kỳ quan Gành Đá Đĩa. Trưa (11:30 - 13:30): Ăn trưa hải sản & sò huyết tại Đầm Ô Loan. Chiều (14:00 - 17:30): Check-in Bãi Xép – Ghềnh Ông (phim trường Hoa Vàng Trên Cỏ Xanh) rồi quay về Quy Nhơn. Tối (18:30 - 21:00): Ăn tối bánh xèo tôm nhảy đặc sản Bình Định.\nNgày 4: Mua sắm đặc sản — Tiễn sân bay Phù Cát | Sáng (07:30 - 11:00): Buffet sáng, tự do tắm biển, trả phòng và mua nem chợ Huyện, bánh ít lá gai làm quà. Trưa (11:30 - 13:00): Dùng bữa trưa nhẹ, xe tiễn đoàn ra sân bay Phù Cát kết thúc hành trình.',
      basePrice: '4690000.00',
      durationDays: 4,
      maxAdvanceBookingDays: 60,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Quy Nhơn - Phú Yên',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-nui-kham-pha',
      title: 'Hà Giang — Đèo Mã Pí Lèng — Sông Nho Quế 3N2Đ',
      slug: 'ha-giang-ma-pi-leng-nho-que-3n2d',
      description: `Chuyến phiêu lưu 3 ngày 2 đêm chinh phục Cao nguyên đá Đồng Văn — Công viên địa chất toàn cầu UNESCO, vượt qua "Vua của các cung đèo" Mã Pí Lèng và đi thuyền trên dòng sông Nho Quế xanh ngọc bích qua hẻm vực Tu Sản sâu nhất Đông Nam Á.

Điểm nhấn nổi bật:
• Chụp ảnh cột mốc Km0 Hà Giang, Cổng Trời Quản Bạ, Núi Đôi Cô Tiên, Dốc Thẩm Mã và Phố cổ Đồng Văn.
• Chinh phục Cột cờ Lũng Cú — điểm cực Bắc thiêng liêng của Tổ quốc và Dinh thự Vua Mèo (Họ Vương).
• Đi thuyền du ngoạn trên dòng sông Nho Quế xuyên qua hẻm Tu Sản hùng vĩ dưới chân đèo Mã Pí Lèng.`,
      itinerary:
        'Ngày 1: Hà Nội — TP. Hà Giang — Cổng Trời Quản Bạ — Yên Minh | Sáng (06:30 - 12:00): Xe du lịch đón đoàn tại Hà Nội khởi hành lên Hà Giang theo cao tốc Nội Bài – Lào Cai. Trưa (12:00 - 13:30): Dùng bữa trưa tại TP. Hà Giang, check-in Cột mốc Km0. Chiều (14:00 - 17:30): Vượt Cổng Trời Quản Bạ ngắm Núi Đôi Cô Tiên và rừng thông Yên Minh. Tối (18:30 - 21:00): Nhận phòng khách sạn tại Yên Minh, ăn tối đặc sản lẩu gà đen vùng cao.\nNgày 2: Dốc Thẩm Mã — Dinh Vua Mèo — Cột cờ Lũng Cú — Đèo Mã Pí Lèng — Sông Nho Quế | Sáng (07:00 - 11:30): Ăn sáng, check-in Dốc Thẩm Mã, Làng văn hóa Lũng Cẩm (Nhà của Pao), Dinh thự Vua Mèo và chinh phục Cột cờ Lũng Cú. Trưa (11:30 - 13:30): Ăn trưa tại thị trấn Đồng Văn. Chiều (14:00 - 17:30): Chinh phục Đèo Mã Pí Lèng hùng vĩ và đi thuyền trên dòng Sông Nho Quế qua Hẻm Tu Sản. Tối (18:30 - 21:30): Ăn tối thắng dền, cháo ấu tẩu và dạo Phố cổ Đồng Văn.\nNgày 3: Phiên chợ Đồng Văn — TP. Hà Giang — Trở về Hà Nội | Sáng (07:00 - 11:30): Ăn sáng, dạo chợ phiên Đồng Văn mua mật ong bạc hà, bánh tam giác mạch rồi khởi hành về TP. Hà Giang. Trưa (12:00 - 13:30): Ăn trưa tại TP. Hà Giang. Chiều (13:30 - 19:30): Lên xe trở về Hà Nội, kết thúc hành trình khám phá Đông Bắc.',
      basePrice: '3450000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 45,
      departureLocation: 'Hà Nội',
      destination: 'Hà Giang',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-nghi-duong-cao-nguyen',
      title: 'Đà Lạt Săn Mây — Thác Datanla & Glamping 3N2Đ',
      slug: 'da-lat-san-may-datanla-glamping-3n2d',
      description: `Tạm rời xa nhịp sống ồn ào để tận hưởng 3 ngày 2 đêm dịu mát giữa rừng thông Đà Lạt — săn biển mây Cầu Đất sáng sớm, trải nghiệm máng trượt xuyên rừng tại Thác Datanla, thưởng thức tiệc nướng BBQ ngoài trời giữa đồi thông và check-in những quán cà phê view thung lũng đẹp nhất cao nguyên Lâm Viên.

Điểm nhấn nổi bật:
• Săn mây bình minh tại Đồi chè Cầu Đất Farm & thưởng thức cà phê rang xay nguyên chất giữa sương sớm.
• Trải nghiệm máng trượt Alpine Coaster dài nhất Đông Nam Á tại Thác Datanla và tham quan Thiền Viện Trúc Lâm – Hồ Tuyền Lâm.
• Một buổi tối tiệc BBQ & đốt lửa trại Glamping giữa rừng thông cùng buffet rau không giới hạn và lẩu gà lá é trứ danh.`,
      itinerary:
        'Ngày 1: TP.HCM — Đà Lạt — Quảng trường Lâm Viên — Chợ đêm Đà Lạt | Sáng (06:00 - 11:30): Xe limousine đón đoàn khởi hành lên Đà Lạt theo tuyến cao tốc Dầu Giây – Bảo Lộc. Trưa (12:00 - 14:00): Đến Đà Lạt dùng bữa trưa buffet rau không giới hạn, nhận phòng khách sạn 3–4 sao trung tâm nghỉ ngơi. Chiều (14:30 - 17:30): Check-in Quảng trường Lâm Viên (Nụ Hoa Atiso), Ga Đà Lạt cổ và vườn hoa Cẩm Tú Cầu. Tối (18:30 - 21:30): Ăn tối lẩu gà lá é, tự do dạo Chợ đêm Đà Lạt thưởng thức sữa đậu nành nóng & bánh tráng nướng.\nNgày 2: Săn mây Cầu Đất — Thác Datanla — Hồ Tuyền Lâm — BBQ Glamping | Sáng (05:00 - 11:00): Khởi hành sớm săn mây trên cầu gỗ Đồi chè Cầu Đất, ăn sáng phở/bánh mì xíu mại và thưởng thức cà phê sáng view đồi thông. Trưa (11:30 - 13:30): Ăn trưa cơm niêu Đà Lạt, về khách sạn nghỉ ngơi. Chiều (14:30 - 17:30): Trải nghiệm máng trượt Thác Datanla, tham quan Thiền Viện Trúc Lâm và chèo thuyền/ngắm hoàng hôn Hồ Tuyền Lâm. Tối (18:00 - 21:00): Tham gia tiệc nướng BBQ Glamping giữa rừng thông nghe nhạc acoustic.\nNgày 3: Mongo Land / Puppy Farm — Mua sắm đặc sản — Về TP.HCM | Sáng (07:30 - 11:00): Ăn sáng, trả phòng khách sạn, tham quan nông trại cún Puppy Farm hoặc thảo nguyên Mongo Land và ghé chợ Đà Lạt mua mứt, dâu tây, trà atiso. Trưa (11:30 - 13:00): Ăn trưa đặc sản cao nguyên. Chiều (13:30 - 19:30): Lên xe về lại TP.HCM, kết thúc kỳ nghỉ dưỡng.',
      basePrice: '2890000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 45,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Đà Lạt',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-mien-tay-song-nuoc',
      title: 'Miền Tây Chợ Nổi Cái Răng — Rừng Tràm Trà Sư 3N2Đ',
      slug: 'mien-tay-cho-noi-cai-rang-tra-su-3n2d',
      description: `Hành trình 3 ngày 2 đêm xuôi về miền Tây Nam Bộ mến khách qua Mỹ Tho – Bến Tre – Cần Thơ – An Giang: ngồi xuồng ba lá len lỏi dưới tán dừa nước, ăn sáng hủ tiếu trên Chợ nổi Cái Răng bình minh và lạc bước vào thảm bèo xanh mướt tại Rừng Tràm Trà Sư.

Điểm nhấn nổi bật:
• Đi thuyền trên sông Tiền qua Tứ Linh (Long – Lân – Quy – Phụng), thưởng thức trái cây miệt vườn và nghe Đờn Ca Tài Tử Nam Bộ.
• Trải nghiệm văn hóa sông nước độc đáo tại Chợ nổi Cái Răng lúc bình minh & tham quan lò hủ tiếu truyền thống.
• Ngồi tắc ráng & xuồng chèo tay khám phá hệ sinh thái xanh ngắt tại Rừng Tràm Trà Sư và viếng Miếu Bà Chúa Xứ Núi Sam.`,
      itinerary:
        'Ngày 1: TP.HCM — Mỹ Tho — Bến Tre — Cần Thơ | Sáng (07:00 - 11:30): Xe đón đoàn khởi hành đi Mỹ Tho, viếng Chùa Vĩnh Tràng, lên thuyền du ngoạn sông Tiền qua Cồn Lân thưởng thức mật ong, trái cây miệt vườn và nghe Đờn Ca Tài Tử. Trưa (11:30 - 13:30): Ăn trưa đặc sản cá tai tượng chiên xù, xôi phồng tại nhà vườn Bến Tre. Chiều (14:00 - 17:30): Đi xuồng ba lá trong rạch dừa nước, tham quan cơ sở kẹo dừa rồi khởi hành đi Cần Thơ nhận phòng khách sạn. Tối (18:30 - 21:00): Ăn tối trên Du thuyền Cần Thơ ngắm Bến Ninh Kiều về đêm.\nNgày 2: Chợ nổi Cái Răng — Rừng Tràm Trà Sư — Châu Đốc | Sáng (05:30 - 10:30): Lên thuyền tham quan Chợ nổi Cái Răng, thưởng thức hủ tiếu & cà phê trên sông, ghé lò hủ tiếu truyền thống rồi về khách sạn ăn sáng, trả phòng đi An Giang. Trưa (12:00 - 13:30): Ăn trưa đặc sản lẩu mắm / cá linh bông điên điển tại Châu Đốc. Chiều (14:30 - 17:30): Tham quan Rừng Tràm Trà Sư bằng tắc ráng và xuồng chèo tay, check-in Cầu tre vạn bước. Tối (18:30 - 21:00): Viếng Miếu Bà Chúa Xứ Núi Sam, Lăng Thoại Ngọc Hầu và nghỉ đêm tại Châu Đốc.\nNgày 3: Chợ Châu Đốc — Tháp Mười — Trở về TP.HCM | Sáng (07:30 - 10:30): Ăn sáng, ghé Chợ Châu Đốc (vương quốc mắm & khô miền Tây, đường thốt nốt) mua quà đặc sản. Trưa (11:30 - 13:30): Ăn trưa trên đường về. Chiều (14:00 - 18:00): Xe đưa đoàn về tới TP.HCM, kết thúc hành trình sông nước.',
      basePrice: '2650000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 30,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Cần Thơ - An Giang',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-du-thuyen-vinh',
      title: 'Du Thuyền 5 Sao Vịnh Hạ Long — Hang Sửng Sốt — Đảo Ti Tốp 2N1Đ',
      slug: 'du-thuyen-5-sao-vinh-ha-long-2n1d',
      description: `Trải nghiệm nghỉ dưỡng đẳng cấp 2 ngày 1 đêm trên Du thuyền 5 sao giữa Kỳ quan Thiên nhiên Thế giới Vịnh Hạ Long — phòng Suite ban công riêng hướng vịnh, chèo kayak khám phá hang động kỳ vĩ, lớp học nấu ăn hoàng hôn trên sundeck và câu mực đêm giữa lòng di sản.

Điểm nhấn nổi bật:
• Lưu trú cabin ban công riêng (Ocean View Suite) chuẩn 5 sao trên du thuyền vỏ thép hiện đại, đầy đủ 4 bữa ăn chuẩn nhà hàng (buffet hải sản & set menu tối sang trọng).
• Chèo thuyền Kayak/đò nan tại Hang Luồn, chinh phục đỉnh Đảo Ti Tốp ngắm toàn cảnh Vịnh Hạ Long 360° và khám phá Hang Sửng Sốt lớn nhất vịnh.
• Tham gia tiệc Sunset Party miễn phí trên boong tàu, lớp học cuốn nem truyền thống, câu mực đêm và tập Thái Cực Quyền đón bình minh.`,
      itinerary:
        'Ngày 1: Hà Nội — Cảng Tuần Châu — Du Thuyền 5 Sao — Hang Luồn — Đảo Ti Tốp | Sáng (08:00 - 11:30): Xe limousine đón đoàn tại Phố cổ Hà Nội đi Hạ Long theo cao tốc Hà Nội – Hải Phòng – Hạ Long. Trưa (12:00 - 14:00): Làm thủ tục lên Du thuyền 5 sao tại cảng Tuần Châu, thưởng thức đồ uống chào mừng, ăn trưa buffet hải sản khi tàu bắt đầu hải trình qua Hòn Chó Đá, Hòn Gà Chọi. Chiều (14:30 - 17:30): Tham quan Đảo Ti Tốp (tắm biển hoặc leo đỉnh ngắm toàn cảnh vịnh) và chèo kayak khám phá Hang Luồn. Tối (18:00 - 21:30): Tiệc Sunset Party & lớp học nấu ăn trên sundeck, dùng bữa tối sang trọng và trải nghiệm câu mực đêm trên vịnh.\nNgày 2: Bình minh trên Vịnh — Hang Sửng Sốt — Cảng Tuần Châu — Hà Nội | Sáng (06:15 - 10:30): Tập Thái Cực Quyền đón bình minh, ăn sáng nhẹ rồi khám phá Hang Sửng Sốt — hang động rộng và đẹp bậc nhất Vịnh Hạ Long. 09:30 làm thủ tục trả phòng. Trưa (10:30 - 12:00): Thưởng thức bữa trưa sớm (brunch) khi du thuyền cập cảng Tuần Châu. Chiều (12:30 - 15:30): Xe limousine đưa đoàn trở về Hà Nội, kết thúc kỳ nghỉ dưỡng du thuyền 5 sao.',
      basePrice: '4200000.00',
      durationDays: 2,
      maxAdvanceBookingDays: 90,
      departureLocation: 'Hà Nội',
      destination: 'Vịnh Hạ Long',
      status: TourStatus.PUBLISHED,
    },
  ];

  const dayMs = 24 * 60 * 60 * 1000;
  for (const t of tourSeeds) {
    const category = categoriesBySlug.get(t.categorySlug);
    if (!category) continue;

    let tour = await tourRepo.findOne({ where: { slug: t.slug } });
    if (!tour) {
      tour = await tourRepo.save(
        tourRepo.create({
          categoryId: Number(category.id),
          title: t.title,
          slug: t.slug,
          description: t.description,
          itinerary: t.itinerary,
          basePrice: t.basePrice,
          durationDays: t.durationDays,
          maxAdvanceBookingDays: t.maxAdvanceBookingDays,
          departureLocation: t.departureLocation,
          destination: t.destination,
          status: t.status,
        }),
      );
      console.log(`+ Created tour: ${t.title}`);
    } else if (tour.description.length < 250 || tour.itinerary.length < 300) {
      tour.description = t.description;
      tour.itinerary = t.itinerary;
      tour.maxAdvanceBookingDays = t.maxAdvanceBookingDays;
      tour = await tourRepo.save(tour);
      console.log(`~ Enriched tour overview & itinerary: ${t.title}`);
    }

    const existingSchedules = await scheduleRepo.count({ where: { tourId: Number(tour.id) } });
    if (existingSchedules === 0) {
      const offsets = [10, 25];
      for (const offsetDays of offsets) {
        const startDate = new Date(Date.now() + offsetDays * dayMs);
        const endDate = new Date(startDate.getTime() + t.durationDays * dayMs);
        await scheduleRepo.save(
          scheduleRepo.create({
            tourId: Number(tour.id),
            startDate,
            endDate,
            price: t.basePrice,
            maxParticipants: 20,
            bookedCount: 0,
            status: TourScheduleStatus.OPEN,
          }),
        );
      }
      console.log(`  + Created 2 upcoming schedules for: ${t.slug}`);
    }
  }

  // 4. Seed Vouchers
  const now = new Date();
  const next90Days = new Date(Date.now() + 90 * dayMs);
  const voucherSeeds = [
    {
      code: 'WELCOME10',
      discountType: VoucherDiscountType.PERCENT,
      discountValue: '10.00',
      maxDiscountAmount: '500000.00',
      minOrderAmount: '2000000.00',
      usageLimit: 100,
      usedCount: 0,
      startAt: now,
      endAt: next90Days,
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'GIAM300K',
      discountType: VoucherDiscountType.FIXED,
      discountValue: '300000.00',
      maxDiscountAmount: null,
      minOrderAmount: '3000000.00',
      usageLimit: 50,
      usedCount: 0,
      startAt: now,
      endAt: next90Days,
      status: VoucherStatus.ACTIVE,
    },
  ];

  for (const v of voucherSeeds) {
    const exists = await voucherRepo.findOne({ where: { code: v.code } });
    if (!exists) {
      await voucherRepo.save(voucherRepo.create(v));
      console.log(`+ Created voucher: ${v.code}`);
    }
  }

  await AppDataSource.destroy();
  console.log('Seeding completed successfully!');
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
