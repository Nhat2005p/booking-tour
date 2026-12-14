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
        'Ngày 1: Đón sân bay Phú Quốc — Nam Đảo — Sunset Town — Cầu Hôn | Sáng: Xe và HDV đón đoàn tại sân bay Phú Quốc, đưa về trung tâm ăn trưa đặc sản gỏi cá trích và nhận phòng khách sạn 4 sao nghỉ ngơi. Chiều: Khởi hành đi Nam Đảo tham quan nhà thùng nước mắm truyền thống, cơ sở nuôi cấy ngọc trai và check-in Thị trấn Hoàng Hôn (Sunset Town), dạo bước trên Cầu Hôn ngắm hoàng hôn tuyệt đẹp. Tối: Ăn tối hải sản tại chợ đêm Vui-Fest Bazaar, tự do xem show diễn pháo hoa nghệ thuật bên biển.\nNgày 2: Cano cao tốc 4 Đảo — Lặn ngắm san hô — Cáp treo Hòn Thơm | Sáng: Dùng buffet sáng tại khách sạn. 08h30 lên cano cao tốc tại cảng An Thới, lần lượt khám phá Hòn Móng Tay (tắm biển, chụp ảnh), Hòn Gầm Ghì (trang bị kính lặn, ống thở ngắm san hô tự nhiên) và Hòn Mây Rút Trong (quay flycam, chèo SUP). Trưa: Dùng bữa trưa hải sản trên đảo. Chiều: Di chuyển sang Hòn Thơm vui chơi tại Công viên nước Aquatopia và trải nghiệm tuyến cáp treo 3 dây vượt biển trở về đất liền. Tối: Tiệc BBQ hải sản và tự do khám phá Phú Quốc về đêm.\nNgày 3: Dinh Cậu — Vườn tiêu — Mua sắm đặc sản — Tiễn sân bay | Sáng: Dùng buffet sáng, tự do tắm biển hoặc nghỉ ngơi tại hồ bơi khách sạn. 09h30 làm thủ tục trả phòng, tham quan Dinh Cậu, vườn tiêu xanh Phú Quốc và cơ sở sản xuất rượu sim rừng để mua quà cho người thân. Trưa: Dùng bữa trưa đặc sản bún quậy, sau đó xe đưa đoàn ra sân bay Phú Quốc làm thủ tục đáp chuyến bay về lại điểm xuất phát, kết thúc hành trình.',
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
        "Ngày 1: Hà Nội — Cao tốc Lào Cai — Sapa — Bản Cát Cát | Sáng: Xe limousine đón đoàn tại Hà Nội khởi hành đi Sapa theo tuyến cao tốc Nội Bài – Lào Cai. Trưa: Đến thị trấn Sapa, dùng bữa trưa với thực đơn đặc sản vùng cao và nhận phòng khách sạn nghỉ ngơi. Chiều: HDV đưa đoàn tản bộ khám phá Bản Cát Cát — bản làng lâu đời của người H'Mông, tham quan thác Tiên Sa, nhà máy thủy điện cũ và xem biểu diễn văn nghệ dân tộc. Tối: Thưởng thức lẩu cá hồi Sapa, tự do dạo Quảng trường, Nhà thờ Đá và chợ đêm đồ nướng Sapa.\nNgày 2: Chinh phục Đỉnh Fansipan 3.143m — Đèo Ô Quy Hồ | Sáng: Ăn sáng tại khách sạn, xe đưa đoàn tới ga cáp treo Fansipan Legend. Lên cabin băng qua thung lũng Mường Hoa và dãy Hoàng Liên Sơn, tham quan Bảo An Thiền Tự, Bích Vân Thiền Tự và chạm tay vào cột mốc 3.143m Nóc nhà Đông Dương. Trưa: Dùng buffet trưa tại nhà hàng Vân Sam. Chiều: Tham quan Đèo Ô Quy Hồ và Cổng Trời Sapa săn mây, chụp ảnh hoàng hôn trên dãy núi trùng điệp. Tối: Ăn tối tự chọn đặc sản nướng Tây Bắc và nghỉ đêm tại khách sạn.\nNgày 3: Núi Hàm Rồng / Moana Sapa — Chợ phiên — Trở về Hà Nội | Sáng: Ăn sáng, đoàn tham quan khu du lịch Núi Hàm Rồng (vườn Lan Đông Dương, Cổng Trời, Sân Mây ngắm toàn cảnh thị trấn Sapa từ trên cao) hoặc check-in tổ hợp sống ảo Moana Sapa. Trưa: Trả phòng khách sạn, dùng bữa trưa và tự do mua sắm đặc sản (thịt trâu gác bếp, táo mèo, mận hậu, hạt dẻ). Chiều: 13h30 lên xe khởi hành về Hà Nội, khoảng 19h30 về tới điểm đón ban đầu, kết thúc chuyến đi.",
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
        "Ngày 1: Đà Nẵng — Bán đảo Sơn Trà — Ngũ Hành Sơn — Phố cổ Hội An | Sáng: Đón đoàn tại sân bay/ga Đà Nẵng, ăn trưa đặc sản bánh tráng cuốn thịt heo 2 đầu da và nhận phòng khách sạn 4 sao gần biển Mỹ Khê. Chiều: Tham quan Bán đảo Sơn Trà viếng Chùa Linh Ứng với tượng Phật Quan Thế Âm cao 67m, tiếp tục khám phá danh thắng Ngũ Hành Sơn và làng đá mỹ nghệ Non Nước. Tối: Khởi hành vào Phố cổ Hội An, dùng bữa tối đặc sản cao lầu – hoành thánh, dạo bộ Chùa Cầu, thả đèn hoa đăng sông Hoài rồi quay về Đà Nẵng nghỉ đêm.\nNgày 2: Sun World Bà Nà Hills — Cầu Vàng — Biển Mỹ Khê | Sáng: Dùng buffet sáng, 08h00 khởi hành lên khu du lịch Bà Nà Hills. Trải nghiệm tuyến cáp treo đạt kỷ lục thế giới, check-in Cầu Vàng trên bàn tay đá khổng lồ, Hầm rượu Debay, Vườn hoa Le Jardin D'Amour và Chùa Linh Ứng Bà Nà. Trưa: Thưởng thức buffet quốc tế hơn 70 món tại nhà hàng Làng Pháp. Chiều: Tự do vui chơi tại Fantasy Park và quảng trường Nhật Thực; 15h30 xuống cáp treo về tắm biển Mỹ Khê. Tối: Ăn tối hải sản Đà Nẵng, tự do ngắm Cầu Rồng và Cầu Tình Yêu.\nNgày 3: Vượt Đèo Hải Vân — Vịnh Lăng Cô — Đại Nội Huế — Ca Huế Sông Hương | Sáng: Ăn sáng và trả phòng, đoàn rời Đà Nẵng đi Cố đô Huế qua cung đường Đèo Hải Vân hùng vĩ, dừng chân chụp ảnh Vịnh Lăng Cô và đầm Lập An. Trưa: Đến Huế ăn trưa đặc sản bún bò & bánh bèo nậm lọc, nhận phòng khách sạn. Chiều: Tham quan Đại Nội Kinh Thành Huế (Ngọ Môn, Điện Thái Hòa, Tử Cấm Thành, Thế Miếu) tìm hiểu lịch sử 13 vị vua Triều Nguyễn. Tối: Ăn tối ẩm thực cung đình và nghe Ca Huế trên thuyền rồng sông Hương.\nNgày 4: Chùa Thiên Mụ — Lăng Khải Định — Chợ Đông Ba — Tiễn sân bay | Sáng: Dùng buffet sáng, khởi hành viếng Chùa Thiên Mụ cổ kính bên bờ sông Hương, sau đó tham quan Lăng Khải Định với kiến trúc giao thoa Đông – Tây tinh xảo bậc nhất xứ Huế. Trưa: Ghé Chợ Đông Ba mua đặc sản mè xửng, tôm chua, trà cung đình làm quà và dùng bữa trưa. Chiều: Xe đưa đoàn ra sân bay Phú Bài (Huế) hoặc quay về sân bay Đà Nẵng tiễn đoàn, kết thúc hành trình Di sản Miền Trung 4N3Đ.",
      basePrice: '5200000.00',
      durationDays: 4,
      maxAdvanceBookingDays: 90,
      departureLocation: 'Đà Nẵng',
      destination: 'Đà Nẵng - Hội An - Huế',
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
