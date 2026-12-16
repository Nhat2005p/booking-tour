import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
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
  TourStatus,
  UserRole,
  UserStatus,
} from '../src/common/constants/enums';
import { RedisService } from '../src/common/redis/redis.service';
import { Notification, Payment, Review } from '../src/database/entities';
import { createE2eApp, truncateTestDatabase } from './helpers/e2e-app.helper';
import {
  createTestBooking,
  createTestCategory,
  createTestSchedule,
  createTestTour,
  createTestUser,
  loginTestUser,
} from './helpers/e2e-fake-data.helper';

describe('New Modules E2E — Notifications, Tour Filters, Exports, OTP Reset, Passengers, Final Payments & Analytics Overview', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let redisService: RedisService;

  beforeAll(async () => {
    const ctx = await createE2eApp();
    app = ctx.app;
    dataSource = ctx.dataSource;
    redisService = ctx.redisService;
  });

  beforeEach(async () => {
    await truncateTestDatabase(dataSource);
    await redisService.delByPattern('*');
  });

  afterAll(async () => {
    await truncateTestDatabase(dataSource);
    await redisService.delByPattern('*');
    await app.close();
  });

  it('GET /tours/filters returns unique departureLocations & destinations from PUBLISHED tours only', async () => {
    const category = await createTestCategory(dataSource, { name: 'Biển Đảo', slug: 'bien-dao' });
    await createTestTour(dataSource, category.id, {
      title: 'Phú Quốc 3N2Đ',
      slug: 'phu-quoc-3n2d',
      departureLocation: 'TP.HCM',
      destination: 'Phú Quốc',
      status: TourStatus.PUBLISHED,
    });
    await createTestTour(dataSource, category.id, {
      title: 'Đà Nẵng 4N3Đ',
      slug: 'da-nang-4n3d',
      departureLocation: 'Hà Nội',
      destination: 'Đà Nẵng',
      status: TourStatus.PUBLISHED,
    });
    await createTestTour(dataSource, category.id, {
      title: 'Tour Nháp Côn Đảo',
      slug: 'tour-nhap-con-dao',
      departureLocation: 'Cần Thơ',
      destination: 'Côn Đảo',
      status: TourStatus.DRAFT,
    });

    const res = await request(app.getHttpServer()).get('/api/v1/tours/filters').expect(200);
    expect(res.body.departureLocations).toEqual(expect.arrayContaining(['TP.HCM', 'Hà Nội']));
    expect(res.body.departureLocations).not.toContain('Cần Thơ');
    expect(res.body.destinations).toEqual(expect.arrayContaining(['Phú Quốc', 'Đà Nẵng']));
    expect(res.body.destinations).not.toContain('Côn Đảo');
  });

  it('Forgot / Reset Password OTP flow — reject invalid OTP, reset with valid OTP & revoke old password', async () => {
    await createTestUser(dataSource, {
      email: 'otp.user@example.com',
      plainPassword: 'OldPassword123!',
      status: UserStatus.ACTIVE,
    });

    const forgotRes = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'otp.user@example.com' })
      .expect(200);

    const otp = forgotRes.body.otp as string;
    expect(otp).toMatch(/^\d{6}$/);

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        email: 'otp.user@example.com',
        otp: '000000',
        newPassword: 'NewPassword123!',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        email: 'otp.user@example.com',
        otp,
        newPassword: 'NewPassword123!',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'otp.user@example.com', password: 'OldPassword123!' })
      .expect(401);

    const loginNew = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'otp.user@example.com', password: 'NewPassword123!' })
      .expect(200);
    expect(loginNew.body.accessToken).toBeDefined();
  });

  it('BookingPassengers & Exports (Invoice PDF, Passenger Manifest XLSX & PDF)', async () => {
    const admin = await createTestUser(dataSource, {
      email: 'admin.exp@example.com',
      role: UserRole.ADMIN,
    });
    const customer = await createTestUser(dataSource, {
      email: 'cust.exp@example.com',
      role: UserRole.USER,
    });
    const otherUser = await createTestUser(dataSource, {
      email: 'other.exp@example.com',
      role: UserRole.USER,
    });

    const adminAuth = await loginTestUser(app, admin.email);
    const customerAuth = await loginTestUser(app, customer.email);
    const otherAuth = await loginTestUser(app, otherUser.email);

    const category = await createTestCategory(dataSource, { name: 'Văn Hóa', slug: 'van-hoa' });
    const tour = await createTestTour(dataSource, category.id, {
      title: 'Huế - Hội An 3N2Đ',
      slug: 'hue-hoi-an-3n2d',
      basePrice: '4000000.00',
    });
    const schedule = await createTestSchedule(dataSource, tour.id, {
      price: '4000000.00',
      maxParticipants: 20,
      bookedCount: 0,
    });

    // Create booking with detailed ADULT + CHILD passengers
    const bookingRes = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerAuth.accessToken}`)
      .send({
        tourScheduleId: Number(schedule.id),
        numPeople: 2,
        paymentOption: PaymentOption.DEPOSIT,
        passengers: [
          {
            fullName: 'Nguyễn Văn Lớn',
            dateOfBirth: '1992-03-15',
            idNumber: '079092001234',
            passengerType: PassengerType.ADULT,
            specialNote: 'Không ăn cay',
          },
          {
            fullName: 'Nguyễn Bé Con',
            dateOfBirth: '2018-07-20',
            passengerType: PassengerType.CHILD,
            specialNote: 'Ghế trẻ em',
          },
        ],
      })
      .expect(201);

    const bookingId = Number(bookingRes.body.id);

    // Owner fetches detail with passengers
    const detailRes = await request(app.getHttpServer())
      .get(`/api/v1/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${customerAuth.accessToken}`)
      .expect(200);
    expect(detailRes.body.passengers).toHaveLength(2);

    // Non-owner blocked from downloading invoice PDF (403)
    await request(app.getHttpServer())
      .get(`/api/v1/bookings/${bookingId}/invoice/pdf`)
      .set('Authorization', `Bearer ${otherAuth.accessToken}`)
      .expect(403);

    // Owner downloads PDF invoice (%PDF)
    const userPdfRes = await request(app.getHttpServer())
      .get(`/api/v1/bookings/${bookingId}/invoice/pdf`)
      .set('Authorization', `Bearer ${customerAuth.accessToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(userPdfRes.headers['content-type']).toContain('application/pdf');
    expect((userPdfRes.body as Buffer).subarray(0, 4).toString('utf8')).toBe('%PDF');

    // Admin downloads passenger manifest JSON, XLSX (PK) and PDF (%PDF)
    const manifestJsonRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/schedules/${schedule.id}/passengers`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .expect(200);
    expect(manifestJsonRes.body.totalPassengers).toBe(2);

    const xlsxRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/schedules/${schedule.id}/passengers/export?format=xlsx`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect((xlsxRes.body as Buffer).subarray(0, 2).toString('utf8')).toBe('PK');

    const manifestPdfRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/schedules/${schedule.id}/passengers/export?format=pdf`)
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect((manifestPdfRes.body as Buffer).subarray(0, 4).toString('utf8')).toBe('%PDF');
  });

  it('Notifications CRUD (DB persist, mark-read, read-all, clear) + Admin review notification', async () => {
    const admin = await createTestUser(dataSource, {
      email: 'admin.notif@example.com',
      role: UserRole.ADMIN,
    });
    const customer = await createTestUser(dataSource, {
      email: 'cust.notif@example.com',
      role: UserRole.USER,
    });
    const adminAuth = await loginTestUser(app, admin.email);
    const customerAuth = await loginTestUser(app, customer.email);

    const notifRepo = dataSource.getRepository(Notification);
    const n1 = await notifRepo.save(
      notifRepo.create({
        id: '11111111-1111-4111-8111-111111111111',
        userId: Number(customer.id),
        type: 'BOOKING_CREATED',
        title: 'Đặt tour thành công',
        message: 'Đơn BK-001 đã được tạo',
        isRead: false,
      }),
    );
    await notifRepo.save(
      notifRepo.create({
        id: '22222222-2222-4222-8222-222222222222',
        userId: Number(customer.id),
        type: 'PAYMENT_VERIFIED',
        title: 'Đã xác nhận cọc',
        message: 'Giao dịch đã được duyệt',
        isRead: false,
      }),
    );

    const listRes = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${customerAuth.accessToken}`)
      .expect(200);
    expect(listRes.body.data).toHaveLength(2);
    expect(listRes.body.unreadCount).toBe(2);

    await request(app.getHttpServer())
      .patch(`/api/v1/notifications/${n1.id}/read`)
      .set('Authorization', `Bearer ${customerAuth.accessToken}`)
      .expect(200);

    const afterOneRead = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${customerAuth.accessToken}`)
      .expect(200);
    expect(afterOneRead.body.unreadCount).toBe(1);

    await request(app.getHttpServer())
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${customerAuth.accessToken}`)
      .expect(200);

    const afterAllRead = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${customerAuth.accessToken}`)
      .expect(200);
    expect(afterAllRead.body.unreadCount).toBe(0);

    await request(app.getHttpServer())
      .delete('/api/v1/notifications')
      .set('Authorization', `Bearer ${customerAuth.accessToken}`)
      .expect(200);

    const afterClear = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${customerAuth.accessToken}`)
      .expect(200);
    expect(afterClear.body.data).toHaveLength(0);

    // Creating a review notifies admins in DB
    const category = await createTestCategory(dataSource);
    const tour = await createTestTour(dataSource, category.id);
    const schedule = await createTestSchedule(dataSource, tour.id, {
      startDate: new Date('2025-01-01T08:00:00Z'),
      endDate: new Date('2025-01-03T18:00:00Z'),
      status: TourScheduleStatus.COMPLETED,
    });
    await createTestBooking(dataSource, Number(customer.id), Number(schedule.id), {
      status: BookingStatus.COMPLETED,
      paidAmount: '7000000.00',
    });

    await request(app.getHttpServer())
      .post(`/api/v1/tours/${tour.id}/reviews`)
      .set('Authorization', `Bearer ${customerAuth.accessToken}`)
      .send({ rating: 5, comment: 'Rất hài lòng!' })
      .expect(201);

    // Allow async fire-and-forget notification persistence to flush
    await new Promise((r) => setTimeout(r, 150));

    const adminNotifs = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .expect(200);
    expect(
      adminNotifs.body.data.some((item: { type: string }) => item.type === 'REVIEW_CREATED'),
    ).toBe(true);
  });

  it('POST /admin/bookings/process-final-payments & Analytics Overview + Revenue Excel Export', async () => {
    const admin = await createTestUser(dataSource, {
      email: 'admin.final@example.com',
      role: UserRole.ADMIN,
    });
    const customer = await createTestUser(dataSource, {
      email: 'cust.final@example.com',
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
    });
    const adminAuth = await loginTestUser(app, admin.email);

    const category = await createTestCategory(dataSource, { name: 'Khám Phá', slug: 'kham-pha' });
    const tour = await createTestTour(dataSource, category.id);

    // Schedule 4 days away -> reminder; Schedule 2 days away -> auto-cancel overdue deposit
    const reminderSchedule = await createTestSchedule(dataSource, tour.id, {
      startDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      bookedCount: 2,
    });
    const overdueSchedule = await createTestSchedule(dataSource, tour.id, {
      startDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      bookedCount: 2,
    });

    const reminderBooking = await createTestBooking(
      dataSource,
      Number(customer.id),
      Number(reminderSchedule.id),
      { status: BookingStatus.DEPOSITED, paidAmount: '2100000.00' },
    );
    await createTestBooking(dataSource, Number(customer.id), Number(overdueSchedule.id), {
      status: BookingStatus.DEPOSITED,
      paidAmount: '2100000.00',
    });

    const processRes = await request(app.getHttpServer())
      .post('/api/v1/admin/bookings/process-final-payments')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .expect(200);
    expect(processRes.body.remindedCount).toBeGreaterThanOrEqual(1);
    expect(processRes.body.cancelledCount).toBeGreaterThanOrEqual(1);

    // Seed pending payment, pending refund, paid payment, and pending review for Analytics Overview + Export
    const paymentRepo = dataSource.getRepository(Payment);
    await paymentRepo.save([
      paymentRepo.create({
        bookingId: Number(reminderBooking.id),
        paymentCode: 'PAY-OV-PENDING',
        paymentType: PaymentType.FINAL_PAYMENT,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        amount: '4900000.00',
        status: PaymentStatus.PENDING,
      }),
      paymentRepo.create({
        bookingId: Number(reminderBooking.id),
        paymentCode: 'PAY-OV-REFUND-PENDING',
        paymentType: PaymentType.REFUND,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        amount: '1000000.00',
        status: PaymentStatus.PENDING,
      }),
      paymentRepo.create({
        bookingId: Number(reminderBooking.id),
        paymentCode: 'PAY-OV-PAID',
        paymentType: PaymentType.DEPOSIT,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        amount: '2100000.00',
        status: PaymentStatus.PAID,
        paidAt: new Date('2026-06-15T10:00:00Z'),
      }),
    ]);

    const reviewRepo = dataSource.getRepository(Review);
    await reviewRepo.save(
      reviewRepo.create({
        userId: Number(customer.id),
        tourId: Number(tour.id),
        bookingId: Number(reminderBooking.id),
        rating: 5,
        comment: 'Pending moderation',
        status: ReviewStatus.PENDING,
      }),
    );

    const overviewRes = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/overview')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .expect(200);
    expect(overviewRes.body).toEqual({
      pendingPaymentsCount: 1,
      pendingRefundsCount: 1,
      pendingReviewsCount: 1,
      activeCustomersCount: 1,
    });

    const exportRes = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/revenue/export?year=2026')
      .set('Authorization', `Bearer ${adminAuth.accessToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(exportRes.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect((exportRes.body as Buffer).subarray(0, 2).toString('utf8')).toBe('PK');
  });
});

