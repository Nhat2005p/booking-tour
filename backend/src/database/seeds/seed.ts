import * as bcrypt from 'bcryptjs';
import Redis from 'ioredis';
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
import { seedRichDemoData } from './rich-demo-data.seed';
import { seedTourImages } from './seed-tour-images';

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
    {
      name: 'Tour Nước Ngoài — Đông Nam Á',
      slug: 'tour-dong-nam-a',
      description:
        'Khám phá thiên đường mua sắm và ẩm thực Đông Nam Á: Thái Lan, Singapore, Malaysia, Bali.',
    },
    {
      name: 'Tour Nước Ngoài — Đông Bắc Á',
      slug: 'tour-dong-bac-a',
      description:
        'Hành trình hiện đại kết hợp văn hóa truyền thống tại Nhật Bản, Hàn Quốc và Đài Loan.',
    },
    {
      name: 'Tour Tâm Linh & Lễ Hội',
      slug: 'tour-tam-linh-le-hoi',
      description:
        'Hành hương chiêm bái các danh lam thắng cảnh tâm linh nổi tiếng: Côn Đảo, Bái Đính – Tràng An, Yên Tử.',
    },
    {
      name: 'Tour Trekking & Trải Nghiệm',
      slug: 'tour-trekking-trai-nghiem',
      description:
        'Khám phá hang động kỳ vĩ Quảng Bình, trekking rừng nguyên sinh và trải nghiệm thiên nhiên mạo hiểm.',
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
    {
      categorySlug: 'tour-dong-nam-a',
      title: 'Thái Lan Bangkok — Pattaya — Đảo San Hô 5N4Đ',
      slug: 'thai-lan-bangkok-pattaya-5n4d',
      description: `Hành trình quốc tế bán chạy nhất 5 ngày 4 đêm khám phá Xứ sở Chùa Vàng Thái Lan — kết hợp giữa thành phố biển sôi động Pattaya và thủ đô Bangkok rực rỡ sắc màu.

Điểm nhấn nổi bật:
• Cano cao tốc ra Đảo San Hô (Coral Island), thưởng thức Alcazar/Colosseum Show hoành tráng và tham quan Trân Bảo Phật Sơn (Khao Chee Chan).
• Dạo thuyền trên sông Chao Phraya huyền thoại, viếng Chùa Thuyền Wat Yannawa, Chùa Phật Vàng và thưởng thức buffet 86 tầng tại Baiyoke Sky.
• Tự do mua sắm thỏa thích tại IconSiam, Central World, Big C; trọn gói vé máy bay khứ hồi + khách sạn 4 sao tiêu chuẩn quốc tế.`,
      itinerary:
        'Ngày 1: TP.HCM — Bangkok — Pattaya | Sáng (08:30 - 11:30): Tập trung tại sân bay Tân Sơn Nhất làm thủ tục bay đi Bangkok. Trưa (12:00 - 13:30): Đến Bangkok, dùng bữa trưa tại sân bay và di chuyển về thành phố biển Pattaya. Chiều (14:30 - 17:30): Tham quan Chợ nổi 4 miền Pattaya và nhận phòng khách sạn 4 sao. Tối (18:30 - 21:30): Ăn tối BBQ hải sản, tự do dạo phố đi bộ Walking Street.\nNgày 2: Đảo San Hô Coral — Trân Bảo Phật Sơn — Alcazar Show | Sáng (07:30 - 11:30): Buffet sáng, lên cano cao tốc ra Đảo San Hô tắm biển và trải nghiệm dù kéo/lặn biển (tự túc). Trưa (11:30 - 13:30): Ăn trưa tại nhà hàng trung tâm. Chiều (14:30 - 17:30): Tham quan Trân Bảo Phật Sơn, Làng văn hóa Nong Nooch xem biểu diễn voi & múa truyền thống. Tối (18:30 - 21:00): Thưởng thức Alcazar Show đặc sắc và massage Thái cổ truyền.\nNgày 3: Pattaya — Bangkok — Buffet Baiyoke Sky 86 Tầng | Sáng (07:30 - 11:30): Trả phòng về Bangkok, ghé trung tâm đá quý và trại rắn Hoàng Gia. Trưa (12:00 - 14:00): Dùng buffet quốc tế tại tòa nhà Baiyoke Sky 86 tầng ngắm toàn cảnh Bangkok. Chiều (14:30 - 17:30): Viếng Phật Bốn Mặt linh thiêng và mua sắm tại Central World / Big C. Tối (18:30 - 21:30): Tự do khám phá ẩm thực đường phố Chinatown Yaowarat.\nNgày 4: Dạo thuyền Chao Phraya — Wat Arun — IconSiam | Sáng (07:30 - 11:30): Buffet sáng, dạo thuyền trên sông Chao Phraya, tham quan Chùa Thuyền Wat Yannawa và Chùa Bình Minh Wat Arun. Trưa (12:00 - 13:30): Ăn trưa lẩu Suki Thái. Chiều (14:30 - 18:00): Tự do mua sắm & xem nhạc nước tại siêu trung tâm thương mại IconSiam. Tối (18:30 - 21:00): Nghỉ đêm tại Bangkok.\nNgày 5: Chùa Phật Vàng — Tiễn sân bay về Việt Nam | Sáng (07:30 - 11:00): Buffet sáng, trả phòng và viếng Chùa Phật Vàng Wat Traimit. Trưa (11:30 - 15:00): Di chuyển ra sân bay Suvarnabhumi đáp chuyến bay về Việt Nam, kết thúc hành trình.',
      basePrice: '7490000.00',
      durationDays: 5,
      maxAdvanceBookingDays: 90,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Bangkok - Pattaya (Thái Lan)',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-dong-nam-a',
      title: 'Liên Tuyến Singapore — Malaysia 5N4Đ',
      slug: 'singapore-malaysia-5n4d',
      description: `Khám phá 2 quốc gia hiện đại bậc nhất Đông Nam Á chỉ trong 1 hành trình 5 ngày 4 đêm: từ Đảo quốc Sư Tử Singapore xanh – sạch – đẹp đến thủ đô Kuala Lumpur rực rỡ với Tháp Đôi Petronas và Cao nguyên Genting mây phủ.

Điểm nhấn nổi bật:
• Check-in công viên Merlion Park, Gardens by the Bay, thác nước trong nhà Jewel Changi và Đảo Sentosa.
• Tham quan Phố cổ Malacca di sản UNESCO, Động Batu sắc màu, Cao nguyên Genting bằng cáp treo và Tháp Đôi Petronas.
• Trọn gói vé máy bay khứ hồi, khách sạn 4 sao, xe đưa đón liên tuyến và HDV suốt hành trình từ Việt Nam.`,
      itinerary:
        'Ngày 1: TP.HCM — Singapore — Jewel Changi — Gardens by the Bay | Sáng (08:00 - 11:30): Bay thẳng đến sân bay Changi, check-in thác nước Rain Vortex tại Jewel Changi. Trưa (12:00 - 13:30): Ăn trưa cơm gà Hải Nam. Chiều (14:30 - 18:00): Tham quan Công viên Sư Tử Biển Merlion Park, Nhà hát Esplanade và Gardens by the Bay. Tối (19:00 - 21:30): Xem trình diễn ánh sáng Spectra Light Show bên vịnh Marina.\nNgày 2: Đảo Sentosa — Malacca (Malaysia) | Sáng (07:30 - 11:30): Buffet sáng, khám phá Đảo Sentosa, chụp ảnh biểu tượng Universal Studios. Trưa (12:00 - 13:30): Ăn trưa buffet BBQ Hàn Quốc. Chiều (14:00 - 18:30): Xuất cảnh sang Malaysia, di chuyển đến Phố cổ Malacca tham quan Quảng trường Hà Lan và Pháo đài A Famosa. Tối (19:00 - 21:00): Ăn tối đặc sản Nyonya và nghỉ đêm tại Malacca.\nNgày 3: Malacca — Putrajaya — Động Batu — Cao nguyên Genting | Sáng (07:30 - 11:30): Khởi hành đi Kuala Lumpur, dừng chân chụp ảnh Thành phố mới Putrajaya và Thánh đường Hồi giáo màu hồng. Trưa (12:00 - 13:30): Ăn trưa đặc sản Bak Kut Teh. Chiều (14:30 - 18:00): Tham quan Động Batu 272 bậc thang cầu vồng và đi cáp treo lên Cao nguyên Genting. Tối (18:30 - 21:00): Ăn tối và về Kuala Lumpur nghỉ đêm.\nNgày 4: Kuala Lumpur — Tháp Đôi Petronas — Mua sắm | Sáng (07:30 - 11:30): Tham quan Hoàng Cung Malaysia, Quảng trường Độc Lập và Chùa Thiên Hậu. Trưa (12:00 - 13:30): Ăn trưa nhà hàng địa phương. Chiều (14:30 - 18:00): Chụp ảnh Tháp Đôi Petronas và tự do mua sắm tại Suria KLCC / Bukit Bintang. Tối (18:30 - 21:00): Tự do khám phá phố ẩm thực Jalan Alor.\nNgày 5: Kuala Lumpur — Trở về Việt Nam | Sáng (07:30 - 11:00): Buffet sáng, trả phòng, mua sắm đặc sản socola & trà kéo Teh Tarik. Trưa (11:30 - 15:30): Ra sân bay KLIA làm thủ tục bay về TP.HCM, kết thúc hành trình.',
      basePrice: '11990000.00',
      durationDays: 5,
      maxAdvanceBookingDays: 90,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Singapore - Malaysia',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-dong-bac-a',
      title: 'Hàn Quốc Seoul — Đảo Nami — Everland 5N4Đ',
      slug: 'han-quoc-seoul-nami-everland-5n4d',
      description: `Hành trình 5 ngày 4 đêm đến Xứ sở Kim Chi Hàn Quốc — đắm mình trong khung cảnh lãng mạn của Đảo Nami, mặc Hanbok dạo Cung điện Gyeongbokgung, vui chơi thả ga tại công viên giải trí Everland và thưởng thức thịt nướng BBQ Hàn Quốc chuẩn vị.

Điểm nhấn nổi bật:
• Tham quan Đảo Nami thơ mộng, Tháp Namsan Seoul (khóa tình yêu) và Làng cổ Bukchon Hanok.
• Trải nghiệm mặc trang phục Hanbok truyền thống, tự tay làm Kimchi và thưởng thức gà tần sâm, thịt nướng BBQ.
• Vui chơi trọn gói tại Công viên giải trí Everland và thỏa sức mua sắm mỹ phẩm nội địa tại phố Myeongdong.`,
      itinerary:
        'Ngày 1: Hà Nội / TP.HCM — Sân bay Incheon (Nghỉ đêm trên máy bay) | Tối (21:00 - 23:30): Tập trung tại sân bay quốc tế làm thủ tục đáp chuyến bay đêm thẳng tới Seoul (Incheon), nghỉ đêm trên máy bay.\nNgày 2: Incheon — Đảo Nami — Tháp Namsan Seoul | Sáng (07:00 - 11:30): Hạ cánh Incheon, ăn sáng mì Udon và khởi hành tham quan Đảo Nami lãng mạn với hàng cây thủy sam thẳng tắp. Trưa (12:00 - 13:30): Thưởng thức đặc sản gà nướng Dakgalbi nổi tiếng Chuncheon. Chiều (14:30 - 17:30): Quay về Seoul tham quan Tháp Namsan và hàng rào ổ khóa tình yêu. Tối (18:30 - 21:00): Ăn tối lẩu Shabu Shabu và nhận phòng khách sạn 4 sao.\nNgày 3: Công viên Everland — Lớp học làm Kimchi & Mặc Hanbok | Sáng (07:30 - 11:30): Buffet sáng, trải nghiệm tự tay làm Kimchi và chụp ảnh cùng trang phục Hanbok truyền thống. Trưa (12:00 - 13:30): Ăn trưa thịt heo nướng BBQ Hàn Quốc. Chiều (14:00 - 18:00): Vui chơi không giới hạn tại Công viên giải trí Everland (Vườn thú Safari World, tàu lượn T-Express). Tối (19:00 - 21:30): Tự do dạo chợ đêm Myeongdong.\nNgày 4: Cung điện Gyeongbokgung — Làng cổ Bukchon — Suối Cheonggyecheon | Sáng (07:30 - 11:30): Tham quan Cung điện Hoàng gia Gyeongbokgung, Bảo tàng Dân gian Quốc gia và Nhà Xanh (bên ngoài). Trưa (12:00 - 13:30): Thưởng thức canh gà tần sâm bổ dưỡng. Chiều (14:30 - 18:00): Dạo Làng cổ Bukchon Hanok, suối nhân tạo Cheonggyecheon và mua sắm nhân sâm, mỹ phẩm nội địa. Tối (18:30 - 21:00): Ăn tối cá nướng Hàn Quốc.\nNgày 5: Thư viện Starfield — Sân bay Incheon — Về Việt Nam | Sáng (07:30 - 11:30): Trả phòng, check-in Thư viện khổng lồ Starfield COEX và siêu thị miễn thuế. Chiều (12:30 - 18:30): Ra sân bay Incheon bay về Việt Nam, kết thúc chuyến đi.',
      basePrice: '14900000.00',
      durationDays: 5,
      maxAdvanceBookingDays: 90,
      departureLocation: 'Hà Nội',
      destination: 'Seoul - Nami (Hàn Quốc)',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-dong-bac-a',
      title: 'Nhật Bản Cung Đường Vàng Tokyo — Phú Sĩ — Kyoto — Osaka 6N5Đ',
      slug: 'nhat-ban-tokyo-phu-si-kyoto-osaka-6n5d',
      description: `Hành trình đẳng cấp 6 ngày 5 đêm dọc theo "Cung Đường Vàng" biểu tượng của Nhật Bản: chiêm ngưỡng Núi Phú Sĩ hùng vĩ, trải nghiệm tàu siêu tốc Shinkansen 300km/h, tắm khoáng nóng Onsen truyền thống và khám phá cố đô Kyoto cùng thiên đường ẩm thực Osaka.

Điểm nhấn nổi bật:
• Khám phá trọn vẹn 4 thành phố biểu tượng: Tokyo (Chùa Asakusa, Shibuya), Núi Phú Sĩ & Làng cổ Oshino Hakkai, Cố đô Kyoto (Chùa Vàng Kinkakuji, Rừng tre Arashiyama) và Lâu đài Osaka.
• Trải nghiệm 1 chặng tàu siêu tốc Shinkansen, 1 đêm mặc Yukata tắm khoáng nóng Onsen và thưởng thức bò Kobe / sushi băng chuyền.
• Bao gồm hỗ trợ thủ tục visa trọn gói, vé máy bay khứ hồi và khách sạn 3–4 sao chuẩn Nhật Bản.`,
      itinerary:
        'Ngày 1: Việt Nam — Tokyo (Nghỉ đêm trên máy bay) | Tối (21:30 - 23:55): HDV đón đoàn tại sân bay quốc tế làm thủ tục đáp chuyến bay đến Tokyo (Narita/Haneda).\nNgày 2: Tokyo — Chùa Asakusa — Tokyo Skytree — Shibuya | Sáng (07:30 - 11:30): Hạ cánh Tokyo, tham quan Chùa cổ Asakusa Kannon, phố mua sắm Nakamise và chụp ảnh tháp Tokyo Skytree. Trưa (12:00 - 13:30): Ăn trưa set menu Nhật Bản. Chiều (14:30 - 18:00): Check-in ngã tư Shibuya sầm uất và tượng chú chó Hachiko. Tối (18:30 - 21:00): Ăn tối lẩu Sukiyaki và nhận phòng khách sạn Tokyo.\nNgày 3: Núi Phú Sĩ — Làng cổ Oshino Hakkai — Tắm Onsen | Sáng (07:30 - 11:30): Khởi hành đi biểu tượng Núi Phú Sĩ (lên Trạm 5 nếu thời tiết thuận lợi). Trưa (12:00 - 13:30): Ăn trưa đặc sản vùng Yamanashi. Chiều (14:30 - 17:30): Tham quan Làng cổ Oshino Hakkai với hồ nước tuyết tan trong vắt và mua sắm Gotemba Outlets. Tối (18:30 - 21:00): Ăn tối buffet chân cua tuyết và trải nghiệm tắm khoáng nóng Onsen.\nNgày 4: Tàu siêu tốc Shinkansen — Cố đô Kyoto — Chùa Vàng | Sáng (07:30 - 11:30): Trải nghiệm chặng tàu siêu tốc Shinkansen đến cố đô Kyoto. Trưa (12:00 - 13:30): Ăn trưa tại Kyoto. Chiều (14:00 - 17:30): Tham quan Chùa Vàng Kinkakuji, Rừng tre Arashiyama và Đền ngàn cổng đỏ Fushimi Inari. Tối (18:30 - 21:00): Di chuyển về Osaka nhận phòng khách sạn.\nNgày 5: Lâu đài Osaka — Khu phố Dotonbori — Thưởng thức Bò Kobe | Sáng (07:30 - 11:30): Chụp ảnh bên ngoài Lâu đài Osaka cổ kính và tham quan công viên lâu đài. Trưa (12:00 - 13:30): Thưởng thức đặc sản thịt Bò Kobe nướng Teppanyaki. Chiều (14:30 - 18:30): Tự do mua sắm tại phố đi bộ Shinsaibashi & Dotonbori. Tối (19:00 - 21:00): Nghỉ đêm tại Osaka.\nNgày 6: Osaka — Sân bay Kansai — Về Việt Nam | Sáng (07:00 - 11:00): Ăn sáng, trả phòng và di chuyển ra sân bay quốc tế Kansai bay về Việt Nam, kết thúc hành trình Cung Đường Vàng.',
      basePrice: '29900000.00',
      durationDays: 6,
      maxAdvanceBookingDays: 120,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Tokyo - Phú Sĩ - Kyoto - Osaka (Nhật Bản)',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-tam-linh-le-hoi',
      title: 'Côn Đảo Huyền Thoại — Viếng Mộ Cô Sáu & Biển Đầm Trầu 3N2Đ',
      slug: 'con-dao-vieng-mo-co-sau-3n2d',
      description: `Hành trình tâm linh kết hợp nghỉ dưỡng biển thanh bình 3 ngày 2 đêm tại Côn Đảo — nơi giao hòa giữa giá trị lịch sử thiêng liêng của Nghĩa trang Hàng Dương và vẻ đẹp nguyên sơ của Bãi Đầm Trầu, Mũi Cá Mập.

Điểm nhấn nổi bật:
• Lễ viếng trang nghiêm tại Nghĩa trang Hàng Dương (Mộ Chị Võ Thị Sáu, Tổng Bí thư Lê Hồng Phong) vào khung giờ linh thiêng buổi tối.
• Tham quan hệ thống di tích lịch sử Nhà tù Côn Đảo (Trại Phú Hải, Chuồng Cọp kiểu Pháp), Dinh Chúa Đảo, Miếu Bà Phi Yến và Chùa Núi Một.
• Thư giãn tắm biển tại Bãi Đầm Trầu (ngắm máy bay hạ cánh sát bãi biển) và thưởng thức hải sản tươi ngon Côn Đảo.`,
      itinerary:
        'Ngày 1: Đón sân bay Côn Sơn — Di tích Nhà tù — Lễ viếng Nghĩa trang Hàng Dương | Sáng (08:30 - 11:30): Xe đón đoàn tại sân bay Cỏ Ống, di chuyển qua cung đường ven biển tuyệt đẹp về trung tâm thị trấn, dùng bữa trưa. Trưa (12:00 - 14:00): Nhận phòng khách sạn 3–4 sao nghỉ ngơi. Chiều (14:30 - 17:30): Tham quan Bảo tàng Côn Đảo, Dinh Chúa Đảo, Trại Phú Hải và Chuồng Cọp kiểu Pháp. Tối (18:30 - 22:00): Ăn tối hải sản, 21:00 HDV đưa đoàn đi lễ viếng Nghĩa trang Hàng Dương và Mộ Cô Võ Thị Sáu.\nNgày 2: Chùa Núi Một — Miếu Bà Phi Yến — Bãi Đầm Trầu | Sáng (07:30 - 11:30): Buffet sáng, viếng Vân Sơn Tự (Chùa Núi Một) ngắm toàn cảnh thị trấn & vịnh Côn Sơn, tiếp tục viếng An Sơn Miếu (Miếu Bà Phi Yến) và Cảng Bến Đầm. Trưa (11:30 - 13:30): Ăn trưa đặc sản địa phương. Chiều (14:30 - 17:30): Tắm biển tại Bãi Đầm Trầu — top bãi biển đẹp nhất thế giới và chụp ảnh máy bay hạ cánh. Tối (18:30 - 21:00): Ăn tối hải sản ốc vú nàng, cua mặt trăng.\nNgày 3: Chợ Côn Đảo — Mua hạt bàng đặc sản — Tiễn sân bay | Sáng (07:30 - 10:30): Buffet sáng, tự do dạo biển hoặc đi Chợ Côn Đảo mua mứt hạt bàng, mực một nắng. Trưa (11:00 - 13:00): Trả phòng, ăn trưa và ra sân bay Cỏ Ống bay về đất liền, kết thúc hành trình.',
      basePrice: '5490000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 60,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Côn Đảo',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-tam-linh-le-hoi',
      title: 'Ninh Bình Tràng An — Chùa Bái Đính — Hang Múa 2N1Đ',
      slug: 'ninh-binh-trang-an-bai-dinh-2n1d',
      description: `Hành trình 2 ngày 1 đêm về miền đất Cố đô Hoa Lư — chiêm bái quần thể Chùa Bái Đính lớn nhất Đông Nam Á, ngồi đò nan xuôi dòng sông Sào Khê khám phá Di sản Kép Tràng An và chinh phục 500 bậc đá đỉnh Ngọa Long tại Hang Múa.

Điểm nhấn nổi bật:
• Chiêm bái Chùa Bái Đính với hành lang 500 tượng La Hán và Bảo Tháp 13 tầng uy nghiêm.
• Ngồi thuyền khám phá Quần thể Danh thắng Tràng An xuyên qua các hang động đá vôi kỳ ảo và phim trường Kong: Skull Island.
• Chinh phục đỉnh Hang Múa ngắm trọn cánh đồng lúa Tam Cốc uốn lượn và thưởng thức đặc sản thịt dê núi – cơm cháy Ninh Bình.`,
      itinerary:
        'Ngày 1: Hà Nội — Chùa Bái Đính — Phố cổ Hoa Lư | Sáng (07:30 - 11:30): Xe limousine đón đoàn tại Hà Nội khởi hành đi Ninh Bình, tham quan và chiêm bái quần thể Chùa Bái Đính bằng xe điện. Trưa (12:00 - 13:30): Thưởng thức buffet đặc sản thịt dê núi & cơm cháy Ninh Bình. Chiều (14:30 - 17:30): Nhận phòng resort/homestay view núi đá vôi tại Tam Cốc, tự do đạp xe quanh làng quê yên bình. Tối (18:30 - 21:30): Ăn tối và dạo Phố cổ Hoa Lư lung linh đèn lồng.\nNgày 2: Du thuyền Tràng An — Chinh phục đỉnh Hang Múa — Về Hà Nội | Sáng (07:30 - 11:30): Ăn sáng, lên đò nan khám phá Di sản Thế giới Tràng An (Hang Sáng, Hang Tối, Đền Trình, Hành cung Vũ Lâm). Trưa (12:00 - 13:30): Trả phòng và dùng bữa trưa đặc sản địa phương. Chiều (14:00 - 18:30): Leo 500 bậc đá chinh phục đỉnh Ngọa Long tại Hang Múa chụp ảnh toàn cảnh Tam Cốc, 16:00 lên xe trở về Hà Nội kết thúc chuyến đi.',
      basePrice: '2290000.00',
      durationDays: 2,
      maxAdvanceBookingDays: 45,
      departureLocation: 'Hà Nội',
      destination: 'Ninh Bình',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-trekking-trai-nghiem',
      title: 'Quảng Bình — Động Phong Nha — Động Thiên Đường — Sông Chày Hang Tối 3N2Đ',
      slug: 'quang-binh-phong-nha-thien-duong-3n2d',
      description: `Khám phá "Vương quốc Hang động" Quảng Bình trong 3 ngày 2 đêm — trải nghiệm đu dây Zipline 400m qua sông Chày, tắm bùn tự nhiên trong Hang Tối, chiêm ngưỡng thạch nhũ tráng lệ tại Động Thiên Đường và trượt cát tại Đồi cát Quang Phú.

Điểm nhấn nổi bật:
• Khám phá 2 kỳ quan hang động nổi tiếng nhất Vườn Quốc gia Phong Nha – Kẻ Bàng: Động Phong Nha (đi thuyền trên sông Son) và Động Thiên Đường.
• Trải nghiệm mạo hiểm cực đã tại Sông Chày – Hang Tối: Zipline qua sông, chèo kayak, tắm bùn khoáng tự nhiên giữa lòng hang tối.
• Nghỉ dưỡng khách sạn 4 sao ven biển Nhật Lệ và thưởng thức bánh bột lọc, khoai deo, cháo canh cá lóc Quảng Bình.`,
      itinerary:
        'Ngày 1: Đồng Hới — Đồi cát Quang Phú — Biển Nhật Lệ | Sáng (08:30 - 11:30): Đón đoàn tại sân bay/ga Đồng Hới, ăn trưa đặc sản bánh bột lọc & cháo canh cá lóc. Trưa (12:00 - 14:00): Nhận phòng khách sạn 4 sao gần biển Nhật Lệ nghỉ ngơi. Chiều (15:00 - 17:30): Trải nghiệm trượt cát tại Đồi cát Quang Phú, tham quan Quảng Bình Quan và tự do tắm biển Nhật Lệ. Tối (18:30 - 21:00): Ăn tối hải sản ven biển.\nNgày 2: Động Thiên Đường — Zipline Sông Chày & Tắm bùn Hang Tối | Sáng (07:30 - 11:30): Buffet sáng, khởi hành vào Vườn Quốc gia Phong Nha – Kẻ Bàng khám phá Động Thiên Đường ("Hoàng cung trong lòng đất"). Trưa (11:30 - 13:30): Dùng bữa trưa mẹt gà nướng muối cheo đặc sản Phong Nha. Chiều (14:00 - 17:00): Tham gia tổ hợp mạo hiểm Sông Chày – Hang Tối: đu dây Zipline, chèo kayak và tắm bùn khoáng tự nhiên trong lòng hang. Tối (18:30 - 21:00): Quay về Đồng Hới ăn tối và nghỉ đêm.\nNgày 3: Du thuyền Động Phong Nha — Chợ Đồng Hới — Tiễn sân bay | Sáng (07:30 - 11:30): Buffet sáng, đi thuyền ngược dòng sông Son khám phá hang nước Động Phong Nha (Hang Bi Ký, Hang Cô Tiên). Trưa (12:00 - 13:30): Trả phòng, ăn trưa và ghé Chợ Đồng Hới mua mực khô, khoai deo làm quà. Chiều (14:00 - 15:30): Tiễn đoàn ra sân bay/ga Đồng Hới, kết thúc hành trình.',
      basePrice: '3690000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 60,
      departureLocation: 'Đà Nẵng',
      destination: 'Quảng Bình (Phong Nha - Kẻ Bàng)',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-nghi-duong-cao-nguyen',
      title: 'Măng Đen — Hồ Đăk Ke — Thác Pa Sỹ — Kon Tum 3N2Đ',
      slug: 'mang-den-kon-tum-3n2d',
      description: `Trốn nóng về "Đà Lạt thứ hai" của Tây Nguyên — thị trấn Măng Đen yên bình ẩn mình dưới những cánh rừng thông nguyên sinh bạt ngàn, khí hậu mát mẻ quanh năm 18–22°C và ẩm thực gà nướng cơm lam đặc trưng đại ngàn.

Điểm nhấn nổi bật:
• Săn mây sáng sớm trên đường Trần Nhân Tông, dạo quanh Hồ Đăk Ke, chiêm ngưỡng Thác Pa Sỹ hùng vĩ và viếng Tượng Đức Mẹ Măng Đen.
• Tham quan Nhà thờ Gỗ Kon Tum hơn 100 năm tuổi, Cầu treo Kon Klor và Nhà Rông truyền thống của đồng bào Ba Na.
• Thưởng thức gà nướng cơm lam Măng Đen, lẩu xuyên tiêu ấm nồng và cà phê rang mộc giữa rừng thông.`,
      itinerary:
        "Ngày 1: Sân bay Pleiku — Biển Hồ T'Nưng — Kon Tum — Măng Đen | Sáng (08:30 - 11:30): Đón đoàn tại sân bay Pleiku, tham quan Biển Hồ T'Nưng và hàng thông trăm tuổi. Trưa (12:00 - 13:30): Ăn trưa phở khô Gia Lai, khởi hành đi Kon Tum tham quan Nhà thờ Gỗ & Cầu treo Kon Klor. Chiều (15:00 - 17:30): Lên thị trấn Măng Đen nhận phòng resort giữa rừng thông. Tối (18:30 - 21:00): Thưởng thức đặc sản gà nướng cơm lam và lẩu xuyên tiêu.\nNgày 2: Săn mây Măng Đen — Thác Pa Sỹ — Chùa Khánh Lâm — Hồ Đăk Ke | Sáng (05:30 - 11:00): Săn mây sáng sớm và uống cà phê giữa rừng thông, sau đó tham quan Thác Pa Sỹ, Vườn tượng gỗ và Chùa Khánh Lâm. Trưa (11:30 - 13:30): Ăn trưa đặc sản rau rừng & cá tầm Măng Đen. Chiều (14:30 - 17:30): Viếng Đức Mẹ Măng Đen, dạo Hồ Đăk Ke và tham quan nông trại dâu tây/cam sạch công nghệ cao. Tối (18:30 - 21:00): Tiệc BBQ lửa trại giao lưu cồng chiêng Tây Nguyên.\nNgày 3: Chợ phiên Măng Đen — Tiễn sân bay Pleiku | Sáng (07:30 - 10:30): Ăn sáng, tự do thưởng thức không khí trong lành, trả phòng và mua sâm dây, tiêu rừng làm quà. Trưa (11:30 - 14:30): Ăn trưa trên đường ra sân bay Pleiku làm thủ tục bay về, kết thúc chuyến đi.",
      basePrice: '3150000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 45,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Măng Đen - Kon Tum',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-bien-dao',
      title: 'Đảo Lý Sơn — Quảng Ngãi — Chùa Hang & Cổng Tò Vò 3N2Đ',
      slug: 'dao-ly-son-quang-ngai-3n2d',
      description: `Hành trình 3 ngày 2 đêm khám phá "Vương quốc Tỏi" Đảo Lý Sơn — hòn đảo núi lửa triệu năm với làn nước trong vắt nhìn thấy đáy tại Đảo Bé (An Bình), vách đá trầm tích kỳ vĩ tại Hang Câu và hoàng hôn rực rỡ qua Cổng Tò Vò.

Điểm nhấn nổi bật:
• Đi tàu cao tốc ra Đảo Lớn và cano sang Đảo Bé (An Bình) — tắm biển Bãi Ngang và đi thuyền thúng ngắm san hô.
• Check-in Cổng Tò Vò, Chùa Hang, Đỉnh Thới Lới (cột cờ Tổ quốc), Hang Câu và tìm hiểu lịch sử Hải đội Hoàng Sa.
• Thưởng thức đặc sản độc nhất vô nhị: gỏi tỏi Lý Sơn, cua huỳnh đế, nhum biển nướng mỡ hành và chả cá Lý Sơn.`,
      itinerary:
        'Ngày 1: Cảng Sa Kỳ — Tàu cao tốc ra Đảo Lý Sơn — Cổng Tò Vò | Sáng (07:30 - 11:30): Đón đoàn tại Quảng Ngãi / Chu Lai di chuyển ra Cảng Sa Kỳ lên tàu cao tốc ra Đảo Lớn Lý Sơn. Trưa (11:30 - 13:30): Ăn trưa hải sản tươi sống và nhận phòng khách sạn ven biển. Chiều (14:30 - 18:00): Tham quan Nhà trưng bày Hải đội Hoàng Sa, Chùa Đục và đón hoàng hôn huyền ảo tại Cổng Tò Vò. Tối (18:30 - 21:00): Ăn tối đặc sản gỏi tỏi, nhum biển nướng.\nNgày 2: Cano Đảo Bé (An Bình) — Hang Câu — Chùa Hang — Đỉnh Thới Lới | Sáng (07:30 - 11:30): Ăn sáng, lên cano sang Đảo Bé (An Bình) — tắm biển Bãi Ngang nước trong vắt và đi thuyền thúng lặn ngắm san hô. Trưa (11:30 - 13:30): Ăn trưa hải sản trên đảo. Chiều (14:30 - 17:30): Trở về Đảo Lớn tham quan Hang Câu, Chùa Hang và chinh phục Đỉnh núi lửa Thới Lới check-in Cột cờ Tổ quốc. Tối (18:30 - 21:00): Tự do dạo chợ đêm hải sản Lý Sơn.\nNgày 3: Mua tỏi Lý Sơn — Cảng Sa Kỳ — Tiễn sân bay Chu Lai | Sáng (07:00 - 10:30): Ăn sáng, mua đặc sản tỏi cô đơn Lý Sơn, rong biển, hành tím rồi lên tàu cao tốc về lại Cảng Sa Kỳ. Trưa (11:00 - 13:30): Ăn trưa đặc sản Don Quảng Ngãi, xe tiễn đoàn ra sân bay Chu Lai kết thúc hành trình.',
      basePrice: '3290000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 60,
      departureLocation: 'Đà Nẵng',
      destination: 'Đảo Lý Sơn (Quảng Ngãi)',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-bien-dao',
      title: 'Phan Thiết — Mũi Né — Bàu Trắng & Đồi Cát Bay 2N1Đ',
      slug: 'phan-thiet-mui-ne-bau-trang-2n1d',
      description: `Kỳ nghỉ cuối tuần siêu tiết kiệm 2 ngày 1 đêm tại thủ phủ resort Mũi Né — trải nghiệm xe Jeep chinh phục tiểu sa mạc Bàu Trắng, check-in cung đường ven biển đẹp nhất Việt Nam và thưởng thức hải sản tươi ngon Làng Chài.

Điểm nhấn nổi bật:
• Trải nghiệm xe Jeep địa hình đón bình minh tại Đồi Cát Trắng (Bàu Trắng) và trượt cát tại Đồi Cát Bay.
• Check-in Suối Tiên Mũi Né, Lâu đài Rượu Vang, Bãi đá Ông Địa và Công viên Bikini Beach NovaWorld.
• Lưu trú resort 4 sao sát biển có hồ bơi riêng, đi cao tốc Dầu Giây – Phan Thiết chỉ 2,5 giờ từ TP.HCM.`,
      itinerary:
        'Ngày 1: TP.HCM — Cao tốc Phan Thiết — Bikini Beach — Lâu đài Rượu Vang — Đồi Cát Bay | Sáng (07:00 - 11:30): Xe đón đoàn tại TP.HCM đi Phan Thiết qua cao tốc mới, check-in công viên biển Bikini Beach NovaWorld. Trưa (11:30 - 13:30): Ăn trưa hải sản Mũi Né, nhận phòng resort 4 sao sát biển. Chiều (14:30 - 17:30): Tham quan Lâu đài Rượu Vang, Suối Tiên và ngắm hoàng hôn tại Đồi Cát Bay. Tối (18:30 - 21:00): Ăn tối lẩu thả Phan Thiết và tự do dạo biển.\nNgày 2: Xe Jeep Bàu Trắng — Làng Chài Mũi Né — Trở về TP.HCM | Sáng (05:30 - 11:00): Xe Jeep đưa đoàn săn bình minh tại Bàu Trắng và tham quan Làng Chài Mũi Né, về resort ăn sáng buffet và tắm biển. Trưa (11:30 - 13:30): Trả phòng, ăn trưa và mua nước mắm, mực một nắng làm quà. Chiều (14:00 - 17:00): Lên cao tốc về lại TP.HCM, kết thúc chuyến đi.',
      basePrice: '2390000.00',
      durationDays: 2,
      maxAdvanceBookingDays: 45,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Phan Thiết - Mũi Né',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-bien-dao',
      title: 'Đảo Phú Quý — Dốc Phượt & Gành Hang 3N2Đ',
      slug: 'dao-phu-quy-ganh-hang-3n2d',
      description: `Khám phá "Hòn ngọc thô" Đảo Phú Quý 3 ngày 2 đêm — nơi sở hữu làn nước biển xanh ngọc trong vắt, cung đường Dốc Phượt ôm sát biển, hồ vô cực tự nhiên tại Gành Hang và đặc sản cua Huỳnh Đế trứ danh.

Điểm nhấn nổi bật:
• Đi tàu cao tốc Trưng Trắc / Superdong ra đảo Phú Quý, check-in Dốc Phượt, Cây Cô Đơn, Cột cờ chủ quyền và Bãi Nhỏ – Gành Hang.
• Trải nghiệm cano ra Hòn Tranh chèo SUP, lặn ngắm san hô và thưởng thức bữa trưa hải sản trên lồng bè.
• Nghỉ khách sạn trung tâm đảo, thưởng thức bò nóng Phú Quý và cua Huỳnh Đế tươi sống.`,
      itinerary:
        'Ngày 1: Cảng Phan Thiết — Tàu cao tốc Đảo Phú Quý — Dốc Phượt — Vịnh Triều Dương | Sáng (07:00 - 10:30): Lên tàu cao tốc tại cảng Phan Thiết ra Đảo Phú Quý (khoảng 2,5 giờ). Trưa (11:00 - 13:30): Ăn trưa hải sản, nhận phòng khách sạn nghỉ ngơi. Chiều (14:30 - 18:00): Check-in Vịnh Triều Dương, Cột cờ Phú Quý, Bãi Nhỏ – Gành Hang và ngắm hoàng hôn tại Dốc Phượt. Tối (18:30 - 21:00): Ăn tối đặc sản bò nóng Phú Quý.\nNgày 2: Cano Hòn Tranh — Lặn san hô — Chùa Linh Sơn — Điện Gió | Sáng (07:30 - 11:30): Ăn sáng, lên cano ra Hòn Tranh tắm biển, chèo SUP và lặn ngắm san hô. Trưa (11:30 - 13:30): Dùng bữa trưa hải sản tươi sống trên nhà bè. Chiều (14:30 - 17:30): Tham quan Chùa Linh Sơn trên núi Cao Cát, check-in cánh đồng Điện Gió và Hồ Cá Làng Dương. Tối (18:30 - 21:00): Tiệc BBQ hải sản cua Huỳnh Đế & cá mú.\nNgày 3: Chợ Phú Quý — Tàu cao tốc về Phan Thiết — TP.HCM | Sáng (07:00 - 10:30): Ăn sáng, mua hải sản khô tại chợ đảo, trả phòng ra cảng lên tàu cao tốc về đất liền. Trưa (12:00 - 16:30): Ăn trưa tại Phan Thiết và di chuyển về TP.HCM, kết thúc hành trình.',
      basePrice: '3490000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 60,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Đảo Phú Quý (Bình Thuận)',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-nui-kham-pha',
      title: 'Mộc Châu — Đồi Chè Trái Tim — Cầu Kính Bạch Long 2N1Đ',
      slug: 'moc-chau-cau-kinh-bach-long-2n1d',
      description: `Hành trình 2 ngày 1 đêm về cao nguyên xanh Mộc Châu — check-in Đồi chè Trái Tim mướt mắt, thử thách bản thân trên Cầu Kính Bạch Long dài nhất thế giới, dạo Rừng thông Bản Áng và thưởng thức bê chao, cá suối Tây Bắc.

Điểm nhấn nổi bật:
• Check-in Cầu Kính Bạch Long (Kỷ lục Guinness thế giới) tại khu du lịch Mộc Châu Island.
• Tham quan Đồi chè Trái Tim, Thác Dải Yếm, Thung lũng mận Nà Ka và Rừng thông Bản Áng.
• Thưởng thức đặc sản bê chao Mộc Châu, cá hồi nướng, sữa tươi nông trường và giao lưu lửa trại.`,
      itinerary:
        'Ngày 1: Hà Nội — Đèo Thung Khe — Thác Dải Yếm — Cầu Kính Bạch Long | Sáng (06:30 - 11:30): Xe đón đoàn tại Hà Nội khởi hành đi Mộc Châu, dừng chân chụp ảnh Đèo Đá Trắng (Thung Khe). Trưa (12:00 - 13:30): Ăn trưa đặc sản bê chao & cá suối, nhận phòng khách sạn. Chiều (14:30 - 17:30): Tham quan Thác Dải Yếm và chinh phục Cầu Kính Bạch Long tại Mộc Châu Island. Tối (18:30 - 21:00): Ăn tối lẩu cá hồi và nghỉ đêm tại Mộc Châu.\nNgày 2: Đồi chè Trái Tim — Rừng thông Bản Áng — Trở về Hà Nội | Sáng (07:30 - 11:30): Ăn sáng, tham quan Đồi chè Trái Tim, vườn dâu tây Chimi Farm và Rừng thông Bản Áng. Trưa (12:00 - 13:30): Trả phòng, ăn trưa và mua sữa tươi, bánh sữa đặc sản. Chiều (14:00 - 18:30): Khởi hành về Hà Nội, kết thúc hành trình 2N1Đ.',
      basePrice: '1990000.00',
      durationDays: 2,
      maxAdvanceBookingDays: 45,
      departureLocation: 'Hà Nội',
      destination: 'Mộc Châu (Sơn La)',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-nui-kham-pha',
      title: 'Cao Bằng — Thác Bản Giốc — Hồ Ba Bể 3N2Đ',
      slug: 'cao-bang-thac-ban-gioc-ba-be-3n2d',
      description: `Hành trình 3 ngày 2 đêm khám phá vẻ đẹp hùng vĩ bậc nhất Đông Bắc: đi thuyền trên Hồ Ba Bể xanh ngắt, chiêm ngưỡng Thác Bản Giốc — thác nước tự nhiên lớn nhất Đông Nam Á, Động Ngườm Ngao và di tích Pác Bó lịch sử.

Điểm nhấn nổi bật:
• Ngồi thuyền máy du ngoạn Hồ Ba Bể (Đảo Bà Góa, Ao Tiên, Động Puông) và nghỉ homestay nhà sàn ven hồ.
• Chiêm ngưỡng Thác Bản Giốc hùng vĩ, Động Ngườm Ngao kỳ ảo và Chùa Phật Tích Trúc Lâm Bản Giốc.
• Tham quan Khu di tích Pác Bó – Suối Lê-nin xanh màu ngọc bích.`,
      itinerary:
        'Ngày 1: Hà Nội — Vườn Quốc gia Ba Bể — Du thuyền Hồ Ba Bể | Sáng (06:30 - 11:30): Xe đón đoàn tại Hà Nội đi Bắc Kạn. Trưa (12:00 - 13:30): Ăn trưa đặc sản cá nướng Hồ Ba Bể. Chiều (14:00 - 17:30): Lên thuyền khám phá Hồ Ba Bể (Ao Tiên, Đảo Bà Góa, Thác Đầu Đẳng). Tối (18:30 - 21:00): Ăn tối và nghỉ đêm tại bản Pác Ngòi ven hồ.\nNgày 2: Ba Bể — Đèo Mã Phục — Thác Bản Giốc — Động Ngườm Ngao | Sáng (07:00 - 11:30): Khởi hành đi Cao Bằng qua Đèo Mã Phục, ăn trưa tại Trùng Khánh. Chiều (13:30 - 17:30): Tham quan Thác Bản Giốc hùng vĩ, đi bè ngắm chân thác, khám phá Động Ngườm Ngao và Chùa Phật Tích Trúc Lâm. Tối (18:30 - 21:00): Về TP. Cao Bằng ăn tối vịt quay 7 vị & phở chua.\nNgày 3: Khu di tích Pác Bó — Suối Lê-nin — Trở về Hà Nội | Sáng (07:30 - 11:30): Tham quan Hang Pác Bó, Suối Lê-nin và Núi Các Mác. Trưa (12:00 - 13:30): Ăn trưa tại TP. Cao Bằng và mua hạt dẻ Trùng Khánh. Chiều (13:30 - 19:30): Xe đưa đoàn trở về Hà Nội, kết thúc hành trình.',
      basePrice: '3250000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 60,
      departureLocation: 'Hà Nội',
      destination: 'Cao Bằng - Bắc Kạn',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-van-hoa-di-san',
      title: 'Hà Nội — Làng Cổ Đường Lâm — Hoàng Thành Thăng Long 2N1Đ',
      slug: 'ha-noi-duong-lam-thang-long-2n1d',
      description: `Khám phá chiều sâu nghìn năm văn hiến trong 2 ngày 1 đêm: từ Hoàng Thành Thăng Long di sản UNESCO, Văn Miếu Quốc Tử Giám, Hồ Hoàn Kiếm đến Làng cổ Đường Lâm với những ngôi nhà đá ong hơn 300 năm tuổi.

Điểm nhấn nổi bật:
• Tham quan trọn vẹn trung tâm di sản Hà Nội: Hoàng Thành Thăng Long, Văn Miếu, Lăng Bác, Chùa Một Cột và xem Múa rối nước Thăng Long.
• Đạp xe khám phá Làng cổ Đường Lâm, thưởng thức cơm quê gà Mía, kẹo dồi, chè lam truyền thống.
• Nghỉ khách sạn 4 sao ngay khu vực Phố cổ Hà Nội thuận tiện dạo bộ Hồ Gươm buổi tối.`,
      itinerary:
        'Ngày 1: City Tour Di sản Hà Nội — Hoàng Thành — Múa rối nước | Sáng (08:00 - 11:30): Tham quan Lăng Chủ tịch Hồ Chí Minh, Chùa Một Cột và Văn Miếu – Quốc Tử Giám. Trưa (12:00 - 13:30): Thưởng thức chả cá Lã Vọng / bún chả Hà Nội. Chiều (14:30 - 17:30): Khám phá Hoàng Thành Thăng Long, Đền Ngọc Sơn và dạo 36 phố phường bằng xích lô. Tối (18:30 - 21:00): Xem biểu diễn Múa rối nước Thăng Long và thưởng thức ẩm thực phố cổ.\nNgày 2: Làng cổ Đường Lâm — Chùa Mía — Kết thúc hành trình | Sáng (07:30 - 11:30): Khởi hành đi Sơn Tây tham quan Làng cổ Đường Lâm, cổng làng Mông Phụ, đình Mông Phụ và Chùa Mía. Trưa (12:00 - 13:30): Dùng bữa trưa đặc sản gà Mía, thịt quay đòn tại nhà cổ. Chiều (14:00 - 16:30): Mua chè lam, tương bần làm quà rồi quay về trung tâm Hà Nội, kết thúc chương trình.',
      basePrice: '2150000.00',
      durationDays: 2,
      maxAdvanceBookingDays: 60,
      departureLocation: 'Hà Nội',
      destination: 'Hà Nội - Đường Lâm',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-nghi-duong-cao-nguyen',
      title: 'Buôn Ma Thuột — Hồ Lắk — Thác Dray Nur 3N2Đ',
      slug: 'buon-ma-thuot-ho-lak-dray-nur-3n2d',
      description: `Hành trình 3 ngày 2 đêm về "Thủ phủ Cà phê" Buôn Ma Thuột — đắm mình trong không gian văn hóa Cồng chiêng Tây Nguyên, khám phá Bảo tàng Thế giới Cà phê, chèo thuyền độc mộc trên Hồ Lắk và chiêm ngưỡng Thác Dray Nur hùng vĩ.

Điểm nhấn nổi bật:
• Check-in Bảo tàng Thế giới Cà phê với kiến trúc nhà dài cách điệu độc đáo và thưởng thức cà phê đặc sản Buôn Ma Thuột.
• Chinh phục ngọn thác lớn nhất Tây Nguyên — Thác Dray Nur và tham quan Buôn Đôn, cầu treo sông Sêrêpốk.
• Tham quan Hồ Lắk thơ mộng, trải nghiệm thuyền độc mộc và giao lưu văn hóa cồng chiêng, rượu cần cùng người Ê Đê – M'Nông.`,
      itinerary:
        'Ngày 1: Đón sân bay Buôn Ma Thuột — Bảo tàng Cà phê — Làng cà phê Trung Nguyên | Sáng (08:30 - 11:30): Đón đoàn tại sân bay Buôn Ma Thuột, tham quan Bảo tàng Thế giới Cà phê và thưởng thức cà phê nguyên bản. Trưa (12:00 - 13:30): Ăn trưa bún đỏ / bánh ướt thịt nướng, nhận phòng khách sạn 4 sao. Chiều (14:30 - 17:30): Tham quan Làng cà phê Trung Nguyên, Chùa Sắc Tứ Khải Đoan và Buôn Ako Dhong. Tối (18:30 - 21:00): Ăn tối đặc sản gà nướng Bản Đôn & cơm lam.\nNgày 2: Thác Dray Nur — Khu du lịch Hồ Lắk — Giao lưu Cồng chiêng | Sáng (07:30 - 11:30): Buffet sáng, khởi hành chiêm ngưỡng Thác Dray Nur hùng vĩ. Trưa (12:00 - 13:30): Di chuyển về Hồ Lắk ăn trưa đặc sản cá thác lác & canh cà đắng. Chiều (14:30 - 17:30): Đi thuyền độc mộc trên Hồ Lắk, tham quan Biệt điện Bảo Đại và buôn Jun. Tối (18:30 - 21:00): Đêm giao lưu văn hóa Cồng chiêng Tây Nguyên & uống rượu cần.\nNgày 3: Buôn Đôn — Cầu treo Sêrêpốk — Tiễn sân bay | Sáng (07:30 - 11:00): Tham quan Buôn Đôn, nhà sàn cổ và cầu treo sông Sêrêpốk, mua cà phê & mật ong hoa cà phê làm quà. Trưa (11:30 - 14:00): Ăn trưa và ra sân bay Buôn Ma Thuột, kết thúc hành trình.',
      basePrice: '3350000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 60,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Buôn Ma Thuột (Đắk Lắk)',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-mien-tay-song-nuoc',
      title: 'Cà Mau — Đất Mũi — Rừng U Minh Hạ — Bạc Liêu 3N2Đ',
      slug: 'ca-mau-dat-mui-u-minh-ha-3n2d',
      description: `Hành trình 3 ngày 2 đêm chạm tới điểm cực Nam thiêng liêng của Tổ quốc — Mũi Cà Mau, xuyên rừng đước ngập mặn bằng cano, thăm Nhà Công Tử Bạc Liêu và Cánh đồng Điện Gió ven biển.

Điểm nhấn nổi bật:
• Check-in Cột mốc tọa độ Quốc gia GPS 0001, Biểu tượng con tàu Mũi Cà Mau và điểm cuối đường Hồ Chí Minh Km 2436.
• Tham quan Nhà Công Tử Bạc Liêu, Quán Âm Phật Đài (Mẹ Nam Hải) và Cánh đồng Điện Gió Bạc Liêu.
• Thưởng thức đặc sản cua Cà Mau chắc thịt, lẩu mắm U Minh và tôm tít nướng.`,
      itinerary:
        'Ngày 1: TP.HCM — Sóc Trăng — Bạc Liêu — TP. Cà Mau | Sáng (06:00 - 11:30): Xe đón đoàn khởi hành đi miền Tây, ghé Chùa Dơi / Chùa Som Rong tại Sóc Trăng. Trưa (12:00 - 13:30): Ăn trưa bún nước lèo đặc sản. Chiều (14:00 - 17:30): Tham quan Nhà Công Tử Bạc Liêu, Cánh đồng Điện Gió Bạc Liêu rồi di chuyển về TP. Cà Mau nhận phòng. Tối (18:30 - 21:00): Ăn tối đặc sản cua Cà Mau.\nNgày 2: Khám phá Đất Mũi Cà Mau — Xuyên rừng đước ngập mặn | Sáng (07:30 - 11:30): Ăn sáng, khởi hành đi Đất Mũi tham quan Cột mốc GPS 0001, Đền thờ Lạc Long Quân và trải nghiệm cano xuyên rừng đước Năm Căn. Trưa (11:30 - 13:30): Dùng bữa trưa đặc sản cá thòi lòi nướng muối ớt, vọp nướng mỡ hành tại Đất Mũi. Chiều (14:30 - 17:30): Quay về TP. Cà Mau ghé mua tôm khô Rạch Gốc. Tối (18:30 - 21:00): Thưởng thức lẩu mắm U Minh và tự do dạo phố.\nNgày 3: Cà Mau — Cần Thơ — Trở về TP.HCM | Sáng (07:30 - 11:30): Trả phòng, khởi hành về qua Cần Thơ ghé viếng Thiền Viện Trúc Lâm Phương Nam. Trưa (12:00 - 13:30): Ăn trưa tại Cần Thơ. Chiều (14:00 - 18:30): Xe đưa đoàn về lại TP.HCM, kết thúc hành trình cực Nam.',
      basePrice: '2950000.00',
      durationDays: 3,
      maxAdvanceBookingDays: 45,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Cà Mau - Bạc Liêu',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-du-thuyen-vinh',
      title: 'Vịnh Lan Hạ — Cát Bà — Làng Chài Việt Hải 2N1Đ',
      slug: 'vinh-lan-ha-cat-ba-viet-hai-2n1d',
      description: `Hải trình 2 ngày 1 đêm khám phá Vịnh Lan Hạ — "Thiên đường bị lãng quên" yên tĩnh hơn Vịnh Hạ Long với hàng trăm bãi tắm hoang sơ, chèo kayak xuyên Hang Sáng – Hang Tối và đạp xe giữa thung lũng xanh Làng cổ Việt Hải.

Điểm nhấn nổi bật:
• Nghỉ đêm trên du thuyền 5 sao tuyến Vịnh Lan Hạ ít đông đúc, phòng ban công riêng hướng biển.
• Chèo Kayak khu vực Ao Ếch / Hang Sáng – Hang Tối và tắm biển tại bãi Ba Trái Đào nước trong vắt.
• Đạp xe tham quan Làng chài cổ Việt Hải nằm sâu trong Vườn Quốc gia Cát Bà.`,
      itinerary:
        'Ngày 1: Hà Nội — Bến Gót (Hải Phòng) — Du thuyền Vịnh Lan Hạ — Ba Trái Đào | Sáng (08:30 - 11:30): Xe limousine đón đoàn tại Hà Nội đi bến Gót (Hải Phòng). Trưa (12:00 - 14:00): Lên du thuyền 5 sao, dùng bữa trưa hải sản khi tàu tiến vào Vịnh Lan Hạ. Chiều (14:30 - 17:30): Tắm biển tại Bãi Ba Trái Đào và chèo kayak khám phá khu vực Ao Ếch. Tối (18:00 - 21:30): Tiệc hoàng hôn Sunset Party, dùng bữa tối fine-dining và câu mực đêm.\nNgày 2: Làng cổ Việt Hải (Cát Bà) — Hang Sáng Tối — Trở về Hà Nội | Sáng (06:30 - 10:30): Tập Thái Cực Quyền, ăn sáng rồi đi xe điện/xe đạp khám phá Làng cổ Việt Hải xanh mát trong lòng đảo Cát Bà. Trưa (10:30 - 12:00): Trả phòng cabin, thưởng thức bữa trưa buffet sớm khi tàu cập bến. Chiều (12:30 - 15:30): Xe limousine đưa đoàn về Hà Nội, kết thúc hành trình.',
      basePrice: '3890000.00',
      durationDays: 2,
      maxAdvanceBookingDays: 90,
      departureLocation: 'Hà Nội',
      destination: 'Vịnh Lan Hạ - Cát Bà',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-dong-nam-a',
      title: 'Đảo Thiên Đường Bali — Nusa Penida & Ubud 4N3Đ',
      slug: 'bali-nusa-penida-ubud-4n3d',
      description: `Kỳ nghỉ nhiệt đới 4 ngày 3 đêm tại Đảo Thần Bali (Indonesia) — check-in Cổng Trời Handara, xích đu Bali Swing giữa rừng cọ Ubud, đi tàu ra đảo Nusa Penida ngắm sống lưng khủng long Kelingking Beach và đón hoàng hôn bên Đền Tanah Lot.

Điểm nhấn nổi bật:
• Khám phá trọn vẹn đảo Nusa Penida: Kelingking Beach (Sống lưng khủng long), Angel's Billabong và Broken Beach.
• Check-in Ruộng bậc thang Tegalalang, xích đu Bali Swing, Đền suối thiêng Tirta Empul và Đền Tanah Lot giữa biển.
• Thưởng thức bữa tối hải sản nướng dưới ánh nến trên bãi biển Jimbaran lãng mạn.`,
      itinerary:
        "Ngày 1: TP.HCM — Sân bay Denpasar (Bali) — Biển Jimbaran | Sáng (08:00 - 13:00): Bay thẳng đến Bali, xe đón đoàn về trung tâm Kuta/Seminyak nhận phòng resort 4 sao. Chiều (15:00 - 18:00): Tham quan Đền Uluwatu trên vách đá cao 70m và xem múa lửa Kecak lúc hoàng hôn. Tối (18:30 - 21:00): Thưởng thức tiệc hải sản nướng trên bãi biển Jimbaran.\nNgày 2: Cano Đảo Nusa Penida — Sống lưng Khủng Long Kelingking | Sáng (07:00 - 11:30): Lên tàu cao tốc ra đảo Nusa Penida, check-in Kelingking Beach, Broken Beach và hồ tự nhiên Angel's Billabong. Trưa (12:00 - 13:30): Ăn trưa tại nhà hàng trên đảo. Chiều (14:30 - 17:30): Tắm biển Crystal Bay rồi lên tàu về lại đất liền Bali. Tối (18:30 - 21:00): Ăn tối đặc sản vịt giòn Bebek Bengil.\nNgày 3: Cao nguyên Ubud — Ruộng bậc thang Tegalalang — Bali Swing — Tanah Lot | Sáng (08:00 - 11:30): Tham quan Đền suối thiêng Tirta Empul và trải nghiệm xích đu Bali Swing tại ruộng bậc thang Tegalalang. Trưa (12:00 - 13:30): Ăn trưa ngắm thung lũng xanh Ubud. Chiều (14:30 - 18:00): Đón hoàng hôn tuyệt đẹp tại Đền Tanah Lot. Tối (19:00 - 21:00): Tự do dạo chợ đêm Kuta.\nNgày 4: Mua sắm đặc sản — Sân bay Denpasar — Về Việt Nam | Sáng (08:00 - 11:30): Buffet sáng, tự do thư giãn hồ bơi resort, mua cà phê chồn Luwak rồi ra sân bay đáp chuyến bay về TP.HCM.",
      basePrice: '12990000.00',
      durationDays: 4,
      maxAdvanceBookingDays: 90,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Bali (Indonesia)',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-dong-bac-a',
      title: 'Đài Loan Đài Bắc — Phố Cổ Cửu Phần — Hồ Nhật Nguyệt 5N4Đ',
      slug: 'dai-loan-dai-bac-cuu-phan-5n4d',
      description: `Hành trình 5 ngày 4 đêm khám phá đảo ngọc Đài Loan từ Nam lên Bắc qua Cao Hùng – Đài Trung – Đài Bắc: thả đèn trời cầu nguyện tại Phố cổ Thập Phần, dạo Làng cổ Cửu Phần, du thuyền Hồ Nhật Nguyệt và thưởng thức trà sữa trân châu chính gốc.

Điểm nhấn nổi bật:
• Du thuyền trên Hồ Nhật Nguyệt thơ mộng, viếng Phật Quang Sơn Tự và check-in Tòa tháp Taipei 101.
• Tự tay viết điều ước thả đèn trời tại Phố cổ Thập Phần (Shifen) và khám phá Phố cổ Cửu Phần (Jiufen).
• Khám phá thiên đường ẩm thực chợ đêm Tây Môn Đinh (Ximending), chợ đêm Phùng Giáp và làm bánh dứa Đài Loan.`,
      itinerary:
        'Ngày 1: TP.HCM — Cao Hùng — Phật Quang Sơn Tự — Chợ đêm Lục Hợp | Sáng (07:30 - 12:30): Bay đến Cao Hùng, dùng bữa trưa và tham quan Phật Quang Sơn Tự uy nghiêm. Chiều (14:30 - 17:30): Check-in Trạm tàu điện ngầm Mỹ Lệ (Formosa Boulevard) và Đầm Liên Trì. Tối (18:30 - 21:30): Tự do thưởng thức ẩm thực Chợ đêm Lục Hợp.\nNgày 2: Cao Hùng — Du thuyền Hồ Nhật Nguyệt — Miếu Văn Võ — Đài Trung | Sáng (07:30 - 11:30): Di chuyển đi Nam Đầu, lên du thuyền ngắm cảnh Hồ Nhật Nguyệt và viếng Miếu Văn Võ. Trưa (12:00 - 13:30): Ăn trưa đặc sản cá Tổng Thống. Chiều (14:30 - 17:30): Tham quan đồi trà Ô Long Alishan và về Đài Trung nhận phòng. Tối (18:30 - 21:30): Dạo Chợ đêm Phùng Giáp lớn nhất Đài Trung.\nNgày 3: Đài Trung — Đài Bắc — Lớp học làm bánh dứa — Tây Môn Đinh | Sáng (07:30 - 11:30): Khởi hành về thủ đô Đài Bắc, tham gia lớp tự tay làm bánh dứa truyền thống. Trưa (12:00 - 13:30): Ăn trưa mì bò Đài Loan. Chiều (14:30 - 18:00): Tham quan Đài tưởng niệm Tưởng Giới Thạch và chụp ảnh Tháp Taipei 101. Tối (18:30 - 21:30): Thỏa sức mua sắm & uống trà sữa tại phố đi bộ Tây Môn Đinh.\nNgày 4: Công viên Địa chất Dã Liễu — Thả đèn Thập Phần — Phố cổ Cửu Phần | Sáng (07:30 - 11:30): Tham quan Công viên Địa chất Dã Liễu (Yehliu) với tảng đá Đầu Nữ Hoàng. Trưa (12:00 - 13:30): Ăn trưa hải sản. Chiều (14:00 - 18:00): Thả đèn trời tại Phố cổ Thập Phần và ngắm hoàng hôn tại Phố cổ Cửu Phần. Tối (19:00 - 21:00): Ăn tối lẩu Mala Đài Loan.\nNgày 5: Đài Bắc — Sân bay Đào Viên — Về Việt Nam | Sáng (07:30 - 11:00): Trả phòng, tự do mua sắm miễn thuế rồi ra sân bay Đào Viên bay về Việt Nam.',
      basePrice: '13490000.00',
      durationDays: 5,
      maxAdvanceBookingDays: 90,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Đài Bắc - Đài Trung - Cao Hùng',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-tam-linh-le-hoi',
      title: 'Yên Tử — Chùa Ba Vàng — Thiền Viện Trúc Lâm 2N1Đ',
      slug: 'yen-tu-chua-ba-vang-2n1d',
      description: `Hành trình hành hương thanh tịnh 2 ngày 1 đêm về Đất Tổ Thiền phái Trúc Lâm Yên Tử — đi cáp treo xuyên mây lên Chùa Đồng ở độ cao 1.068m, nghỉ dưỡng tại Làng Nương Yên Tử và chiêm bái Chùa Ba Vàng uy nghiêm.

Điểm nhấn nổi bật:
• Chinh phục đỉnh thiêng Chùa Đồng Yên Tử bằng hệ thống cáp treo hiện đại qua Chùa Hoa Yên, Tượng Phật Hoàng Trần Nhân Tông.
• Nghỉ dưỡng 1 đêm tại Làng Nương Yên Tử kiến trúc cung đình cổ, tham gia đêm hội làng và ngâm chân thảo dược.
• Chiêm bái Chùa Ba Vàng — ngôi chùa có tòa chính điện trên núi lớn nhất Việt Nam.`,
      itinerary:
        'Ngày 1: Hà Nội — Chùa Ba Vàng — Làng Nương Yên Tử | Sáng (07:30 - 11:30): Xe đón đoàn tại Hà Nội đi Uông Bí (Quảng Ninh), chiêm bái Chùa Ba Vàng. Trưa (12:00 - 13:30): Dùng bữa trưa thực đơn chay/mặn thanh đạm. Chiều (14:30 - 17:30): Nhận phòng tại Làng Nương Yên Tử, tham quan Thiền Viện Trúc Lâm Yên Tử và tự do trải nghiệm ngâm chân thảo dược. Tối (18:30 - 21:00): Ăn tối cơm quê và tham gia đêm hội làng truyền thống.\nNgày 2: Cáp treo Yên Tử — Chùa Hoa Yên — Đỉnh Chùa Đồng — Về Hà Nội | Sáng (07:00 - 11:30): Ăn sáng, đi cáp treo lên Chùa Hoa Yên, tiếp tục chặng 2 lên chiêm bái Tượng Phật Hoàng và Đỉnh Chùa Đồng 1.068m săn mây. Trưa (12:00 - 13:30): Xuống núi ăn trưa đặc sản măng trúc Yên Tử & rượu mơ. Chiều (14:00 - 17:30): Lên xe trở về Hà Nội, kết thúc hành trình hành hương.',
      basePrice: '2090000.00',
      durationDays: 2,
      maxAdvanceBookingDays: 45,
      departureLocation: 'Hà Nội',
      destination: 'Yên Tử (Quảng Ninh)',
      status: TourStatus.PUBLISHED,
    },
    {
      categorySlug: 'tour-trekking-trai-nghiem',
      title: 'Trekking Tà Năng — Phan Dũng — Cung Đường Đẹp Nhất Việt Nam 2N1Đ',
      slug: 'trekking-ta-nang-phan-dung-2n1d',
      description: `Thử thách bản thân trên cung đường trekking đẹp nhất Việt Nam (32km xuyên 3 tỉnh Lâm Đồng – Ninh Thuận – Bình Thuận): băng qua rừng thông cao nguyên xanh mướt, chinh phục những triền đồi cỏ trải dài bất tận và cắm trại săn mây ngắm sao đêm trên Đồi Lính.

Điểm nhấn nổi bật:
• Trọn gói Porter khuân đồ chung, lều trại 2 lớp chống mưa, túi ngủ, gậy trekking, đồ sơ cứu y tế và HDV chuyên tuyến tỉ lệ 1:5.
• Check-in Cột mốc 3 tỉnh, Đồi Lính ngắm hoàng hôn & bình minh săn mây rực rỡ trên độ cao 1.100m.
• Tiệc BBQ thịt nướng, gà nướng, cháo nóng giữa núi rừng cùng cà phê pha phin sáng sớm.`,
      itinerary:
        'Ngày 1: Tà Năng (Đức Trọng) — Cột mốc 3 tỉnh — Cắm trại Đồi Lính (15km) | Sáng (06:30 - 11:30): Tập trung tại điểm xuất phát xã Tà Năng, ăn sáng, nhận gậy trekking và bắt đầu hành trình băng qua rừng thông & đồi cỏ. Trưa (12:00 - 13:30): Nghỉ trưa ăn cơm nắm/bánh mì tiếp năng lượng giữa rừng. Chiều (13:30 - 17:00): Chinh phục Cột mốc 3 tỉnh và hạ trại tại Đồi Lính đón hoàng hôn tuyệt đẹp. Tối (18:00 - 21:30): Tiệc BBQ nướng than hoa, quây quần lửa trại ngắm bầu trời đầy sao.\nNgày 2: Săn mây Đồi Lính — Đồi Cỏ Cháy — Xã Phan Dũng — Về TP.HCM (17km) | Sáng (05:30 - 11:30): Đón bình minh săn mây, thưởng thức cà phê & bữa sáng nóng, sau đó hạ độ cao qua các đồi cỏ trải dài hướng về Phan Dũng. Trưa (12:00 - 13:30): Dừng chân bên suối ăn trưa và nghỉ ngơi. Chiều (13:30 - 16:30): Hoàn thành cung đường bằng xe ôm địa hình ra xã Phan Dũng, tắm rửa, ăn tiệc mừng hoàn thành rồi lên xe giường nằm về lại TP.HCM.',
      basePrice: '3490000.00',
      durationDays: 2,
      maxAdvanceBookingDays: 60,
      departureLocation: 'TP. Hồ Chí Minh',
      destination: 'Tà Năng - Phan Dũng',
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
  const past30Days = new Date(Date.now() - 30 * dayMs);
  const past5Days = new Date(Date.now() - 5 * dayMs);
  const next30Days = new Date(Date.now() + 30 * dayMs);
  const next90Days = new Date(Date.now() + 90 * dayMs);
  const next120Days = new Date(Date.now() + 120 * dayMs);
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
    {
      code: 'TOURNOW15',
      discountType: VoucherDiscountType.PERCENT,
      discountValue: '15.00',
      maxDiscountAmount: '1000000.00',
      minOrderAmount: '5000000.00',
      usageLimit: 80,
      usedCount: 12,
      startAt: now,
      endAt: next90Days,
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'GIAM500K',
      discountType: VoucherDiscountType.FIXED,
      discountValue: '500000.00',
      maxDiscountAmount: null,
      minOrderAmount: '5000000.00',
      usageLimit: 60,
      usedCount: 9,
      startAt: now,
      endAt: next90Days,
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'GIAM1TR',
      discountType: VoucherDiscountType.FIXED,
      discountValue: '1000000.00',
      maxDiscountAmount: null,
      minOrderAmount: '10000000.00',
      usageLimit: 40,
      usedCount: 6,
      startAt: now,
      endAt: next120Days,
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'VIP20',
      discountType: VoucherDiscountType.PERCENT,
      discountValue: '20.00',
      maxDiscountAmount: '2000000.00',
      minOrderAmount: '12000000.00',
      usageLimit: 30,
      usedCount: 4,
      startAt: now,
      endAt: next120Days,
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'FAMILY12',
      discountType: VoucherDiscountType.PERCENT,
      discountValue: '12.00',
      maxDiscountAmount: '800000.00',
      minOrderAmount: '4000000.00',
      usageLimit: 70,
      usedCount: 15,
      startAt: now,
      endAt: next90Days,
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'SUMMER200K',
      discountType: VoucherDiscountType.FIXED,
      discountValue: '200000.00',
      maxDiscountAmount: null,
      minOrderAmount: '1500000.00',
      usageLimit: 120,
      usedCount: 28,
      startAt: now,
      endAt: next90Days,
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'FLASH250K',
      discountType: VoucherDiscountType.FIXED,
      discountValue: '250000.00',
      maxDiscountAmount: null,
      minOrderAmount: '2500000.00',
      usageLimit: 40,
      usedCount: 11,
      startAt: now,
      endAt: next30Days,
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'TET2027',
      discountType: VoucherDiscountType.PERCENT,
      discountValue: '8.00',
      maxDiscountAmount: '600000.00',
      minOrderAmount: '3000000.00',
      usageLimit: 150,
      usedCount: 7,
      startAt: now,
      endAt: next120Days,
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'BLACKFRIDAY',
      discountType: VoucherDiscountType.PERCENT,
      discountValue: '25.00',
      maxDiscountAmount: '1500000.00',
      minOrderAmount: '4000000.00',
      usageLimit: 50,
      usedCount: 50,
      startAt: past30Days,
      endAt: past5Days,
      status: VoucherStatus.ACTIVE,
    },
    {
      code: 'OLDMEMBER',
      discountType: VoucherDiscountType.FIXED,
      discountValue: '100000.00',
      maxDiscountAmount: null,
      minOrderAmount: '1000000.00',
      usageLimit: 100,
      usedCount: 34,
      startAt: past30Days,
      endAt: next30Days,
      status: VoucherStatus.INACTIVE,
    },
  ];

  for (const v of voucherSeeds) {
    const exists = await voucherRepo.findOne({ where: { code: v.code } });
    if (!exists) {
      await voucherRepo.save(voucherRepo.create(v));
      console.log(`+ Created voucher: ${v.code}`);
    }
  }

  // 5. Seed Rich Business Data (Customers, Bookings, Passengers, Payments, Reviews, Favorites, Notifications)
  await seedRichDemoData(AppDataSource);

  // 6. Seed 5 location-matched album images for every Tour that has no attachments yet
  await seedTourImages(AppDataSource);

  // Clear cached tour list/filters in Redis so newly seeded reviews & counts appear immediately
  try {
    const redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: Number(process.env.REDIS_PORT || 6379),
      password: process.env.REDIS_PASSWORD || undefined,
      db: Number(process.env.REDIS_DB || 0),
      lazyConnect: true,
      maxRetriesPerRequest: 1,
    });
    await redis.connect();
    const keys = await redis.keys('tours:list:*');
    if (keys.length > 0) {
      await redis.del(...keys);
      console.log(`~ Cleared ${keys.length} Redis tour cache keys`);
    }
    await redis.quit();
  } catch {
    // Redis cache invalidation is best-effort during seeding
  }

  await AppDataSource.destroy();
  console.log('Seeding completed successfully!');
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
