import { ClassSerializerInterceptor, INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import {
  BookingStatus,
  PaymentMethod,
  PaymentOption,
  PaymentStatus,
  PaymentType,
  ReviewStatus,
  TourScheduleStatus,
  TourStatus,
  UserRole,
  UserStatus,
} from '../src/common/constants/enums';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { RedisService } from '../src/common/redis/redis.service';
import { Booking, Category, Payment, Tour, TourSchedule, User } from '../src/database/entities';

describe('Favorites, Schedule Completion, Reviews (QT6) & Analytics (N06) E2E', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let redisService: RedisService;

  const truncateDatabase = async () => {
    await dataSource.query('SET FOREIGN_KEY_CHECKS = 0');
    const tables = [
      'reviews',
      'user_favorites',
      'payments',
      'bookings',
      'tour_schedules',
      'attachments',
      'tours',
      'categories',
      'vouchers',
      'refresh_tokens',
      'users',
    ];
    for (const table of tables) {
      await dataSource.query(`TRUNCATE TABLE \`${table}\``);
    }
    await dataSource.query('SET FOREIGN_KEY_CHECKS = 1');
    await redisService.delByPattern('*');
  };

  const createVerifiedUser = async (
    email: string,
    password: string,
    role: UserRole = UserRole.USER,
    fullName = 'E2E User',
  ): Promise<User> => {
    const passwordHash = await bcrypt.hash(password, 10);
    const repo = dataSource.getRepository(User);
    return repo.save(
      repo.create({
        email,
        passwordHash,
        fullName,
        phone: '0901234567',
        role,
        status: UserStatus.ACTIVE,
      }),
    );
  };

  const loginAndGetToken = async (email: string, password: string): Promise<string> => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    return res.body.accessToken as string;
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

    await app.init();
    dataSource = app.get(DataSource);
    redisService = app.get(RedisService);
  });

  beforeEach(async () => {
    await truncateDatabase();
  });

  afterAll(async () => {
    await truncateDatabase();
    await app.close();
  });

  it('U05 — Favorites toggle on PUBLISHED tour, reject DRAFT tour, and paginate my favorites', async () => {
    await createVerifiedUser('fav.user@example.com', 'User@12345', UserRole.USER, 'Fav User');
    const userToken = await loginAndGetToken('fav.user@example.com', 'User@12345');

    const category = await dataSource.getRepository(Category).save(
      dataSource.getRepository(Category).create({
        name: 'Biển Đảo',
        slug: 'bien-dao',
        description: 'Tour biển đảo',
      }),
    );

    const publishedTour = await dataSource.getRepository(Tour).save(
      dataSource.getRepository(Tour).create({
        categoryId: category.id,
        title: 'Phú Quốc 3N2Đ',
        slug: 'phu-quoc-3n2d',
        description: 'Tour Phú Quốc',
        itinerary: 'Ngày 1 - 3',
        basePrice: '4500000.00',
        durationDays: 3,
        departureLocation: 'TP.HCM',
        destination: 'Phú Quốc',
        status: TourStatus.PUBLISHED,
      }),
    );

    const draftTour = await dataSource.getRepository(Tour).save(
      dataSource.getRepository(Tour).create({
        categoryId: category.id,
        title: 'Tour Nháp',
        slug: 'tour-nhap',
        description: 'Draft',
        itinerary: 'Draft',
        basePrice: '2000000.00',
        durationDays: 2,
        departureLocation: 'Hà Nội',
        destination: 'Hạ Long',
        status: TourStatus.DRAFT,
      }),
    );

    await request(app.getHttpServer())
      .post(`/api/v1/tours/${draftTour.id}/favorite`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(400);

    const addRes = await request(app.getHttpServer())
      .post(`/api/v1/tours/${publishedTour.id}/favorite`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(addRes.body.favorited).toBe(true);

    const listRes = await request(app.getHttpServer())
      .get('/api/v1/users/me/favorites?page=1&limit=10')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(Number(listRes.body.data[0].tourId)).toBe(Number(publishedTour.id));

    const removeRes = await request(app.getHttpServer())
      .post(`/api/v1/tours/${publishedTour.id}/favorite`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(removeRes.body.favorited).toBe(false);
  });

  it('A11 -> U12 -> A12 (QT6) — Schedule completion, review gating, moderation & averageRating isolation', async () => {
    await createVerifiedUser('admin.qa@example.com', 'Admin@12345', UserRole.ADMIN, 'Admin QA');
    const user1 = await createVerifiedUser(
      'customer1@example.com',
      'User@12345',
      UserRole.USER,
      'Customer One',
    );
    const user2 = await createVerifiedUser(
      'customer2@example.com',
      'User@12345',
      UserRole.USER,
      'Customer Two',
    );
    const user3 = await createVerifiedUser(
      'customer3@example.com',
      'User@12345',
      UserRole.USER,
      'Customer Three',
    );

    const adminToken = await loginAndGetToken('admin.qa@example.com', 'Admin@12345');
    const user1Token = await loginAndGetToken('customer1@example.com', 'User@12345');
    const user2Token = await loginAndGetToken('customer2@example.com', 'User@12345');
    const user3Token = await loginAndGetToken('customer3@example.com', 'User@12345');

    const category = await dataSource.getRepository(Category).save(
      dataSource.getRepository(Category).create({
        name: 'Văn Hóa',
        slug: 'van-hoa',
        description: 'Tour văn hóa',
      }),
    );

    const tour = await dataSource.getRepository(Tour).save(
      dataSource.getRepository(Tour).create({
        categoryId: category.id,
        title: 'Đà Nẵng Hội An 4N3Đ',
        slug: 'da-nang-hoi-an-4n3d',
        description: 'Khám phá miền Trung',
        itinerary: 'Ngày 1 - 4',
        basePrice: '5000000.00',
        durationDays: 4,
        departureLocation: 'Hà Nội',
        destination: 'Đà Nẵng',
        status: TourStatus.PUBLISHED,
      }),
    );

    const pastSchedule = await dataSource.getRepository(TourSchedule).save(
      dataSource.getRepository(TourSchedule).create({
        tourId: tour.id,
        startDate: new Date('2025-01-01T08:00:00Z'),
        endDate: new Date('2025-01-04T18:00:00Z'),
        price: '5000000.00',
        maxParticipants: 20,
        bookedCount: 3,
        status: TourScheduleStatus.OPEN,
      }),
    );

    const futureSchedule = await dataSource.getRepository(TourSchedule).save(
      dataSource.getRepository(TourSchedule).create({
        tourId: tour.id,
        startDate: new Date('2099-05-01T08:00:00Z'),
        endDate: new Date('2099-05-04T18:00:00Z'),
        price: '5000000.00',
        maxParticipants: 20,
        bookedCount: 0,
        status: TourScheduleStatus.OPEN,
      }),
    );

    const bookingRepo = dataSource.getRepository(Booking);
    const holdExpiresAt = new Date('2025-01-02T00:00:00Z');

    await bookingRepo.save([
      bookingRepo.create({
        bookingCode: 'BK-E2E-PAID-1',
        userId: user1.id,
        tourScheduleId: pastSchedule.id,
        numPeople: 1,
        unitPrice: '5000000.00',
        discountAmount: '0.00',
        totalAmount: '5000000.00',
        depositAmount: '1500000.00',
        paidAmount: '5000000.00',
        paymentOption: PaymentOption.FULL,
        status: BookingStatus.PAID,
        holdExpiresAt,
      }),
      bookingRepo.create({
        bookingCode: 'BK-E2E-DEP-2',
        userId: user2.id,
        tourScheduleId: pastSchedule.id,
        numPeople: 1,
        unitPrice: '5000000.00',
        discountAmount: '0.00',
        totalAmount: '5000000.00',
        depositAmount: '1500000.00',
        paidAmount: '1500000.00',
        paymentOption: PaymentOption.DEPOSIT,
        status: BookingStatus.DEPOSITED,
        holdExpiresAt,
      }),
      bookingRepo.create({
        bookingCode: 'BK-E2E-PAID-3',
        userId: user3.id,
        tourScheduleId: pastSchedule.id,
        numPeople: 1,
        unitPrice: '5000000.00',
        discountAmount: '0.00',
        totalAmount: '5000000.00',
        depositAmount: '1500000.00',
        paidAmount: '5000000.00',
        paymentOption: PaymentOption.FULL,
        status: BookingStatus.PAID,
        holdExpiresAt,
      }),
    ]);

    // QT6: PAID booking before trip completion cannot review (403)
    await request(app.getHttpServer())
      .post(`/api/v1/tours/${tour.id}/reviews`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ rating: 5, comment: 'Tuyệt vời' })
      .expect(403);

    // Non-admin cannot complete schedule (403)
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/schedules/${pastSchedule.id}/complete`)
      .set('Authorization', `Bearer ${user1Token}`)
      .expect(403);

    // Future schedule cannot be completed before endDate (400)
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/schedules/${futureSchedule.id}/complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);

    // Admin completes past schedule -> 2 PAID bookings become COMPLETED, 1 DEPOSITED stays DEPOSITED
    const completeRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/schedules/${pastSchedule.id}/complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(completeRes.body.status).toBe(TourScheduleStatus.COMPLETED);
    expect(completeRes.body.completedBookingsCount).toBe(2);

    // Completing again returns 409 Conflict
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/schedules/${pastSchedule.id}/complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    // User 2 (still DEPOSITED) cannot review (403)
    await request(app.getHttpServer())
      .post(`/api/v1/tours/${tour.id}/reviews`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ rating: 4, comment: 'Chưa đóng đủ tiền' })
      .expect(403);

    // User 1 (COMPLETED) submits 5-star review -> PENDING
    const review1Res = await request(app.getHttpServer())
      .post(`/api/v1/tours/${tour.id}/reviews`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ rating: 5, comment: 'Hướng dẫn viên rất nhiệt tình' })
      .expect(201);
    const review1Id = Number(review1Res.body.id);
    expect(review1Res.body.status).toBe(ReviewStatus.PENDING);

    // Duplicate review by same user -> 409 Conflict
    await request(app.getHttpServer())
      .post(`/api/v1/tours/${tour.id}/reviews`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ rating: 5, comment: 'Spam review' })
      .expect(409);

    // Public list excludes PENDING reviews
    const publicBeforeApprove = await request(app.getHttpServer())
      .get(`/api/v1/tours/${tour.id}/reviews`)
      .expect(200);
    expect(publicBeforeApprove.body.data).toHaveLength(0);
    expect(publicBeforeApprove.body.summary.averageRating).toBe(0);

    // Admin approves review 1
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/reviews/${review1Id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: ReviewStatus.APPROVED })
      .expect(200);

    // User 3 (COMPLETED) submits 1-star review, Admin hides it
    const review3Res = await request(app.getHttpServer())
      .post(`/api/v1/tours/${tour.id}/reviews`)
      .set('Authorization', `Bearer ${user3Token}`)
      .send({ rating: 1, comment: 'Spam content' })
      .expect(201);
    const review3Id = Number(review3Res.body.id);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/reviews/${review3Id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: ReviewStatus.HIDDEN })
      .expect(200);

    // Public list only shows APPROVED review 1; HIDDEN review does not affect averageRating
    const publicAfterModeration = await request(app.getHttpServer())
      .get(`/api/v1/tours/${tour.id}/reviews`)
      .expect(200);
    expect(publicAfterModeration.body.data).toHaveLength(1);
    expect(publicAfterModeration.body.summary.averageRating).toBe(5);
    expect(publicAfterModeration.body.summary.approvedCount).toBe(1);
  });

  it('N06 — Admin Analytics revenue (PAID - REFUNDED), deposit receivables & schedule occupancy', async () => {
    await createVerifiedUser(
      'admin.analytics@example.com',
      'Admin@12345',
      UserRole.ADMIN,
      'Admin Analytics',
    );
    const customer = await createVerifiedUser(
      'customer.analytics@example.com',
      'User@12345',
      UserRole.USER,
      'Customer Analytics',
    );

    const adminToken = await loginAndGetToken('admin.analytics@example.com', 'Admin@12345');
    const customerToken = await loginAndGetToken('customer.analytics@example.com', 'User@12345');

    const category = await dataSource.getRepository(Category).save(
      dataSource.getRepository(Category).create({
        name: 'Núi Rừng',
        slug: 'nui-rung',
        description: 'Tour núi rừng',
      }),
    );

    const tour = await dataSource.getRepository(Tour).save(
      dataSource.getRepository(Tour).create({
        categoryId: category.id,
        title: 'Sapa 3N2Đ',
        slug: 'sapa-3n2d',
        description: 'Tour Sapa',
        itinerary: 'Ngày 1 - 3',
        basePrice: '4000000.00',
        durationDays: 3,
        departureLocation: 'Hà Nội',
        destination: 'Sapa',
        status: TourStatus.PUBLISHED,
      }),
    );

    const schedule = await dataSource.getRepository(TourSchedule).save(
      dataSource.getRepository(TourSchedule).create({
        tourId: tour.id,
        startDate: new Date('2026-06-01T08:00:00Z'),
        endDate: new Date('2026-06-03T18:00:00Z'),
        price: '4000000.00',
        maxParticipants: 20,
        bookedCount: 10,
        status: TourScheduleStatus.OPEN,
      }),
    );

    const booking = await dataSource.getRepository(Booking).save(
      dataSource.getRepository(Booking).create({
        bookingCode: 'BK-ANA-001',
        userId: customer.id,
        tourScheduleId: schedule.id,
        numPeople: 2,
        unitPrice: '4000000.00',
        discountAmount: '0.00',
        totalAmount: '8000000.00',
        depositAmount: '2400000.00',
        paidAmount: '2400000.00',
        paymentOption: PaymentOption.DEPOSIT,
        status: BookingStatus.DEPOSITED,
        holdExpiresAt: new Date('2026-05-10T00:00:00Z'),
      }),
    );

    const paymentRepo = dataSource.getRepository(Payment);
    await paymentRepo.save([
      paymentRepo.create({
        bookingId: booking.id,
        paymentCode: 'PAY-ANA-001',
        paymentType: PaymentType.DEPOSIT,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        amount: '2400000.00',
        status: PaymentStatus.PAID,
        paidAt: new Date('2026-05-01T10:00:00Z'),
      }),
      paymentRepo.create({
        bookingId: booking.id,
        paymentCode: 'PAY-ANA-REF-001',
        paymentType: PaymentType.REFUND,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        amount: '400000.00',
        status: PaymentStatus.REFUNDED,
        paidAt: new Date('2026-05-02T10:00:00Z'),
      }),
    ]);

    // Non-admin blocked (403)
    await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/revenue')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);

    // Revenue endpoint: 2,400,000 - 400,000 = 2,000,000
    const revenueRes = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/revenue?year=2026')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(revenueRes.body.summary.grossPaid).toBe(2400000);
    expect(revenueRes.body.summary.totalRefunded).toBe(400000);
    expect(revenueRes.body.summary.netRevenue).toBe(2000000);

    // Deposit receivables endpoint: remaining = 8,000,000 - 2,400,000 = 5,600,000
    const receivablesRes = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/deposit-receivables')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(receivablesRes.body.summary.depositedBookingsCount).toBe(1);
    expect(receivablesRes.body.summary.totalRemainingAmount).toBe(5600000);

    // Occupancy endpoint: 10 / 20 = 50%
    const occupancyRes = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/occupancy')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(occupancyRes.body.summary.overallOccupancyRate).toBe(50);
  });
});
