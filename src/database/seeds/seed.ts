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
      description: 'Trọn gói khách sạn 4 sao, cano 4 đảo, cáp treo Hòn Thơm và tiệc BBQ hải sản.',
      itinerary:
        'Ngày 1: Đón sân bay, check-in Sunset Town.\nNgày 2: Cano 4 đảo, lặn ngắm san hô.\nNgày 3: Tham quan vườn tiêu, tiễn sân bay.',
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
      description: 'Săn mây đỉnh Fansipan, bản Cát Cát, đèo Ô Quy Hồ và ẩm thực Tây Bắc.',
      itinerary:
        'Ngày 1: Hà Nội - Sapa, tham quan bản Cát Cát.\nNgày 2: Cáp treo Fansipan, đèo Ô Quy Hồ.\nNgày 3: Chợ phiên Sapa, về Hà Nội.',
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
      description: 'Bà Nà Hills, Phố cổ Hội An về đêm và Đại Nội Kinh Thành Huế.',
      itinerary:
        'Ngày 1: Đà Nẵng - Sơn Trà - Phố cổ Hội An.\nNgày 2: Bà Nà Hills - Cầu Vàng.\nNgày 3: Vượt đèo Hải Vân - Đại Nội Huế.\nNgày 4: Chùa Thiên Mụ - Tiễn sân bay.',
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
          departureLocation: t.departureLocation,
          destination: t.destination,
          status: t.status,
        }),
      );
      console.log(`+ Created tour: ${t.title}`);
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
