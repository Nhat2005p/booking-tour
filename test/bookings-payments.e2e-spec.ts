import { ClassSerializerInterceptor, INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import * as request from 'supertest';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import {
  BookingStatus,
  PassengerType,
  PaymentMethod,
  PaymentOption,
  PaymentStatus,
  PaymentType,
  TourScheduleStatus,
  TourStatus,
  UserRole,
  UserStatus,
} from '../src/common/constants/enums';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import {
  Booking,
  Category,
  Payment,
  RefreshToken,
  Tour,
  TourSchedule,
  User,
} from '../src/database/entities';

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

describe('Bookings & Payments Concurrency (QT1) & Full Lifecycle (QT2-QT4, A08-A10) (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const runSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const testPassword = 'Password123!';
  const adminEmail = `e2e-bp-admin-${runSuffix}@tourbooking.test`;
  const userAEmail = `e2e-bp-usera-${runSuffix}@tourbooking.test`;
  const userBEmail = `e2e-bp-userb-${runSuffix}@tourbooking.test`;

  let adminId: number;
  let userAId: number;
  let userBId: number;
  let adminToken: string;
  let userAToken: string;
  let userBToken: string;

  let categoryId: number;
  let tourId: number;

  const createdScheduleIds: number[] = [];
  const createdBookingIds: number[] = [];

  async function loginAndGetToken(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: testPassword })
      .expect(200);
    return res.body.accessToken;
  }

  async function createSchedule(opts: {
    daysFromNow: number;
    price?: number;
    maxParticipants?: number;
    bookedCount?: number;
  }): Promise<TourSchedule> {
    const startDate = new Date(Date.now() + opts.daysFromNow * MS_PER_DAY);
    const endDate = new Date(startDate.getTime() + 3 * MS_PER_DAY);
    const scheduleRepo = dataSource.getRepository(TourSchedule);
    const saved = await scheduleRepo.save(
      scheduleRepo.create({
        tourId,
        startDate,
        endDate,
        price: String(opts.price ?? 2000000),
        maxParticipants: opts.maxParticipants ?? 10,
        bookedCount: opts.bookedCount ?? 0,
        status: TourScheduleStatus.OPEN,
      }),
    );
    createdScheduleIds.push(Number(saved.id));
    return saved;
  }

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

    // Seed users (Admin, User A, User B)
    const userRepo = dataSource.getRepository(User);
    const passwordHash = await bcrypt.hash(testPassword, 10);

    const admin = await userRepo.save(
      userRepo.create({
        email: adminEmail,
        passwordHash,
        fullName: 'E2E Admin',
        phone: '0901000001',
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
      }),
    );
    const userA = await userRepo.save(
      userRepo.create({
        email: userAEmail,
        passwordHash,
        fullName: 'E2E User A',
        phone: '0901000002',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      }),
    );
    const userB = await userRepo.save(
      userRepo.create({
        email: userBEmail,
        passwordHash,
        fullName: 'E2E User B',
        phone: '0901000003',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      }),
    );

    adminId = Number(admin.id);
    userAId = Number(userA.id);
    userBId = Number(userB.id);

    adminToken = await loginAndGetToken(adminEmail);
    userAToken = await loginAndGetToken(userAEmail);
    userBToken = await loginAndGetToken(userBEmail);

    // Seed Category & Tour
    const categoryRepo = dataSource.getRepository(Category);
    const category = await categoryRepo.save(
      categoryRepo.create({
        name: `E2E Category ${runSuffix}`,
        slug: `e2e-bp-cat-${runSuffix}`,
        description: 'Category for Bookings & Payments E2E tests',
      }),
    );
    categoryId = Number(category.id);

    const tourRepo = dataSource.getRepository(Tour);
    const tour = await tourRepo.save(
      tourRepo.create({
        categoryId,
        title: `E2E Tour ${runSuffix}`,
        slug: `e2e-bp-tour-${runSuffix}`,
        description: 'Tour for E2E testing',
        itinerary: 'Day 1 - Day 3',
        basePrice: '2000000',
        durationDays: 3,
        departureLocation: 'Hà Nội',
        destination: 'Đà Nẵng',
        status: TourStatus.PUBLISHED,
      }),
    );
    tourId = Number(tour.id);
  });

  afterAll(async () => {
    if (dataSource && dataSource.isInitialized) {
      if (createdScheduleIds.length > 0) {
        const bookings = await dataSource.getRepository(Booking).find({
          where: { tourScheduleId: In(createdScheduleIds) },
          select: ['id'],
        });
        const allBookingIds = Array.from(
          new Set([...createdBookingIds, ...bookings.map((b) => Number(b.id))]),
        );

        if (allBookingIds.length > 0) {
          await dataSource.getRepository(Payment).delete({ bookingId: In(allBookingIds) });
          await dataSource.getRepository(Booking).delete({ id: In(allBookingIds) });
        }
        await dataSource.getRepository(TourSchedule).delete({ id: In(createdScheduleIds) });
      }

      if (tourId) {
        await dataSource.getRepository(Tour).delete({ id: tourId });
      }
      if (categoryId) {
        await dataSource.getRepository(Category).delete({ id: categoryId });
      }

      const userIds = [adminId, userAId, userBId].filter(Boolean);
      if (userIds.length > 0) {
        await dataSource.getRepository(RefreshToken).delete({ userId: In(userIds) });
        await dataSource.getRepository(User).delete({ id: In(userIds) });
      }
    }

    if (app) {
      await app.close();
    }
  });

  describe('Group 1: Concurrency Anti-Overbooking (QT1 - SELECT ... FOR UPDATE)', () => {
    it('should allow only 1 of 2 concurrent bookings for the last 2 seats', async () => {
      const schedule = await createSchedule({
        daysFromNow: 10,
        price: 2000000,
        maxParticipants: 5,
        bookedCount: 3, // Only 2 seats left
      });
      const scheduleId = Number(schedule.id);

      const [resA, resB] = await Promise.all([
        request(app.getHttpServer())
          .post('/api/v1/bookings')
          .set('Authorization', `Bearer ${userAToken}`)
          .send({
            tourScheduleId: scheduleId,
            numPeople: 2,
            paymentOption: PaymentOption.DEPOSIT,
          }),
        request(app.getHttpServer())
          .post('/api/v1/bookings')
          .set('Authorization', `Bearer ${userBToken}`)
          .send({
            tourScheduleId: scheduleId,
            numPeople: 2,
            paymentOption: PaymentOption.DEPOSIT,
          }),
      ]);

      const responses = [resA, resB];
      const succeeded = responses.filter((r) => r.status === 201);
      const conflicted = responses.filter((r) => r.status === 409);

      expect(succeeded).toHaveLength(1);
      expect(conflicted).toHaveLength(1);
      expect(conflicted[0].body.errorCode).toBe('INSUFFICIENT_SEATS');

      createdBookingIds.push(Number(succeeded[0].body.id));

      // Verify DB consistency
      const updatedSchedule = await dataSource
        .getRepository(TourSchedule)
        .findOneOrFail({ where: { id: scheduleId } });
      expect(updatedSchedule.bookedCount).toBe(5);

      const bookingCount = await dataSource
        .getRepository(Booking)
        .count({ where: { tourScheduleId: scheduleId } });
      expect(bookingCount).toBe(1);
    });
  });

  describe('Group 2: Full Lifecycle (Booking -> Deposit 30% -> Final 70% -> Cancel & Refund)', () => {
    it('should complete Booking -> Deposit -> Final Payment -> Cancel (80% refund) -> Confirm Refund', async () => {
      const schedule = await createSchedule({
        daysFromNow: 10, // >= 7 days for 80% refund
        price: 2000000,
        maxParticipants: 10,
        bookedCount: 0,
      });
      const scheduleId = Number(schedule.id);

      // 1. Create Booking (2 people * 2,000,000 = 4,000,000; deposit 30% = 1,200,000)
      const beforeCreate = Date.now();
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          tourScheduleId: scheduleId,
          numPeople: 2,
          paymentOption: PaymentOption.DEPOSIT,
        })
        .expect(201);

      const bookingId = Number(createRes.body.id);
      createdBookingIds.push(bookingId);

      expect(createRes.body.status).toBe(BookingStatus.PENDING_PAYMENT);
      expect(Number(createRes.body.totalAmount)).toBe(4000000);
      expect(Number(createRes.body.depositAmount)).toBe(1200000);

      const holdExpiresAt = new Date(createRes.body.holdExpiresAt).getTime();
      expect(holdExpiresAt - beforeCreate).toBeGreaterThanOrEqual(23.5 * MS_PER_HOUR);
      expect(holdExpiresAt - beforeCreate).toBeLessThanOrEqual(24.5 * MS_PER_HOUR);

      let dbSchedule = await dataSource
        .getRepository(TourSchedule)
        .findOneOrFail({ where: { id: scheduleId } });
      expect(dbSchedule.bookedCount).toBe(2);

      // 2a. Wrong deposit amount -> 400 INVALID_DEPOSIT_AMOUNT
      const wrongDepositRes = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${bookingId}/payments`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          paymentType: PaymentType.DEPOSIT,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          amount: 1000000,
        })
        .expect(400);
      expect(wrongDepositRes.body.errorCode).toBe('INVALID_DEPOSIT_AMOUNT');

      // 2b. Correct 30% deposit + Admin verify -> DEPOSITED
      const depositRes = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${bookingId}/payments`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          paymentType: PaymentType.DEPOSIT,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          amount: 1200000,
          transactionRef: `DEP-${runSuffix}`,
        })
        .expect(201);

      const depositPaymentId = Number(depositRes.body.id);

      const verifyDepositRes = await request(app.getHttpServer())
        .patch(`/api/v1/admin/payments/${depositPaymentId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(verifyDepositRes.body.booking.status).toBe(BookingStatus.DEPOSITED);
      expect(Number(verifyDepositRes.body.booking.paidAmount)).toBe(1200000);

      // 3. Final Payment (70% = 2,800,000) + Admin verify -> PAID
      const finalPayRes = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${bookingId}/payments`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          paymentType: PaymentType.FINAL_PAYMENT,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          amount: 2800000,
          transactionRef: `FIN-${runSuffix}`,
        })
        .expect(201);

      const finalPaymentId = Number(finalPayRes.body.id);

      const verifyFinalRes = await request(app.getHttpServer())
        .patch(`/api/v1/admin/payments/${finalPaymentId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(verifyFinalRes.body.booking.status).toBe(BookingStatus.PAID);
      expect(Number(verifyFinalRes.body.booking.paidAmount)).toBe(4000000);

      // 4a. Cancel booking (>= 7 days before startDate -> 80% refund = 3,200,000)
      const cancelRes = await request(app.getHttpServer())
        .patch(`/api/v1/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ cancelReason: 'E2E cancel >= 7 days' })
        .expect(200);

      expect(cancelRes.body.booking.status).toBe(BookingStatus.CANCELLED);
      expect(cancelRes.body.refundAmount).toBe(3200000);
      expect(cancelRes.body.refundPayment).toBeDefined();
      expect(cancelRes.body.refundPayment.paymentType).toBe(PaymentType.REFUND);
      expect(cancelRes.body.refundPayment.status).toBe(PaymentStatus.PENDING);

      // Verify seats released
      dbSchedule = await dataSource
        .getRepository(TourSchedule)
        .findOneOrFail({ where: { id: scheduleId } });
      expect(dbSchedule.bookedCount).toBe(0);

      // 4b. Admin confirms refund -> REFUNDED
      const refundPaymentId = Number(cancelRes.body.refundPayment.id);
      const confirmRefundRes = await request(app.getHttpServer())
        .patch(`/api/v1/admin/payments/${refundPaymentId}/refund`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          transactionRef: `REF-BANK-${runSuffix}`,
          note: 'Đã hoàn tiền thành công',
        })
        .expect(200);

      expect(confirmRefundRes.body.status).toBe(PaymentStatus.REFUNDED);
      expect(confirmRefundRes.body.transactionRef).toBe(`REF-BANK-${runSuffix}`);
    });

    it('should block FINAL_PAYMENT when startDate is < 3 days away (QT3) and refund 0% on cancel (QT4)', async () => {
      const schedule = await createSchedule({
        daysFromNow: 2, // > 24h (can book) but < 3 days (cannot FINAL_PAYMENT, 0% refund)
        price: 1000000,
        maxParticipants: 10,
        bookedCount: 0,
      });

      const createRes = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          tourScheduleId: Number(schedule.id),
          numPeople: 1,
          paymentOption: PaymentOption.DEPOSIT,
        })
        .expect(201);
      const bookingId = Number(createRes.body.id);
      createdBookingIds.push(bookingId);

      // Deposit 30% (300,000) & verify
      const depRes = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${bookingId}/payments`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          paymentType: PaymentType.DEPOSIT,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          amount: 300000,
        })
        .expect(201);

      await request(app.getHttpServer())
        .patch(`/api/v1/admin/payments/${Number(depRes.body.id)}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      // FINAL_PAYMENT < 3 days -> 400 FINAL_PAYMENT_DEADLINE_PASSED
      const finalErr = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${bookingId}/payments`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          paymentType: PaymentType.FINAL_PAYMENT,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          amount: 700000,
        })
        .expect(400);
      expect(finalErr.body.errorCode).toBe('FINAL_PAYMENT_DEADLINE_PASSED');

      // Cancel < 3 days -> 0% refund, no REFUND payment created
      const cancelRes = await request(app.getHttpServer())
        .patch(`/api/v1/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ cancelReason: 'Cancel < 3 days' })
        .expect(200);

      expect(cancelRes.body.booking.status).toBe(BookingStatus.CANCELLED);
      expect(cancelRes.body.refundAmount).toBe(0);
      expect(cancelRes.body.refundPayment).toBeNull();
    });

    it('should refund 50% when cancelled 3-6 days before startDate (QT4)', async () => {
      const schedule = await createSchedule({
        daysFromNow: 5, // 3-6 days -> 50% refund
        price: 2000000,
        maxParticipants: 10,
        bookedCount: 0,
      });

      const createRes = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          tourScheduleId: Number(schedule.id),
          numPeople: 1,
          paymentOption: PaymentOption.DEPOSIT,
        })
        .expect(201);
      const bookingId = Number(createRes.body.id);
      createdBookingIds.push(bookingId);

      // Deposit 30% (600,000) & verify
      const depRes = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${bookingId}/payments`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          paymentType: PaymentType.DEPOSIT,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          amount: 600000,
        })
        .expect(201);

      await request(app.getHttpServer())
        .patch(`/api/v1/admin/payments/${Number(depRes.body.id)}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      // Cancel 5 days before -> 50% of 600,000 = 300,000
      const cancelRes = await request(app.getHttpServer())
        .patch(`/api/v1/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ cancelReason: 'Cancel 5 days before' })
        .expect(200);

      expect(cancelRes.body.booking.status).toBe(BookingStatus.CANCELLED);
      expect(cancelRes.body.refundAmount).toBe(300000);
      expect(cancelRes.body.refundPayment).toBeDefined();
      expect(Number(cancelRes.body.refundPayment.amount)).toBe(300000);
      expect(cancelRes.body.refundPayment.status).toBe(PaymentStatus.PENDING);
    });
  });

  describe('Per-tour Advance Booking Window (maxAdvanceBookingDays)', () => {
    it('should block booking beyond tour maxAdvanceBookingDays (30d) and allow after raising limit (60d)', async () => {
      const schedule = await createSchedule({
        daysFromNow: 45,
        price: 2000000,
        maxParticipants: 10,
        bookedCount: 0,
      });

      // Set tour limit to 30 days
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/tours/${tourId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ maxAdvanceBookingDays: 30 })
        .expect(200);

      // Schedule is 45 days away -> blocked with BOOKING_ADVANCE_LIMIT_EXCEEDED
      const blockedRes = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          tourScheduleId: Number(schedule.id),
          numPeople: 1,
          paymentOption: PaymentOption.DEPOSIT,
        })
        .expect(400);
      expect(blockedRes.body.errorCode).toBe('BOOKING_ADVANCE_LIMIT_EXCEEDED');

      // Raise tour limit to 60 days -> booking succeeds
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/tours/${tourId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ maxAdvanceBookingDays: 60 })
        .expect(200);

      const okRes = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          tourScheduleId: Number(schedule.id),
          numPeople: 1,
          paymentOption: PaymentOption.DEPOSIT,
        })
        .expect(201);
      createdBookingIds.push(Number(okRes.body.id));

      // Reset to unlimited (null)
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/tours/${tourId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ maxAdvanceBookingDays: null })
        .expect(200);
    });
  });

  describe('Passengers & Age-based Pricing (ADULT / CHILD / INFANT)', () => {
    it('should calculate ADULT/CHILD/INFANT pricing, persist passengers, and expose admin manifest', async () => {
      const schedule = await createSchedule({
        daysFromNow: 15,
        price: 2000000,
        maxParticipants: 10,
        bookedCount: 0,
      });

      // Admin configures childPrice = 1,200,000 (60%) and infantPrice = 200,000 (surcharge)
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/schedules/${Number(schedule.id)}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ childPrice: 1200000, infantPrice: 200000 })
        .expect(200);

      const bookingRes = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          tourScheduleId: Number(schedule.id),
          numPeople: 3,
          paymentOption: PaymentOption.DEPOSIT,
          passengers: [
            {
              fullName: 'Trần Văn Lớn',
              dateOfBirth: '1992-03-10',
              idNumber: '079092001234',
              passengerType: PassengerType.ADULT,
              specialNote: 'Ăn chay',
            },
            {
              fullName: 'Trần Bé Nhỏ',
              dateOfBirth: '2017-08-22',
              passengerType: PassengerType.CHILD,
              specialNote: 'Dị ứng hải sản',
            },
            {
              fullName: 'Trần Em Bé',
              dateOfBirth: '2025-01-05',
              passengerType: PassengerType.INFANT,
            },
          ],
        })
        .expect(201);

      const bookingId = Number(bookingRes.body.id);
      createdBookingIds.push(bookingId);

      // 2,000,000 + 1,200,000 + 200,000 = 3,400,000; 30% deposit = 1,020,000
      expect(Number(bookingRes.body.totalAmount)).toBe(3400000);
      expect(Number(bookingRes.body.depositAmount)).toBe(1020000);

      // User booking detail returns passengers
      const detailRes = await request(app.getHttpServer())
        .get(`/api/v1/bookings/${bookingId}`)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(200);
      expect(detailRes.body.passengers).toHaveLength(3);

      // Admin manifest endpoint returns all 3 passengers for insurance / roster
      const manifestRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/schedules/${Number(schedule.id)}/passengers`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(manifestRes.body.totalPassengers).toBe(3);
      expect(manifestRes.body.passengers.map((p: { fullName: string }) => p.fullName)).toEqual(
        expect.arrayContaining(['Trần Văn Lớn', 'Trần Bé Nhỏ', 'Trần Em Bé']),
      );
    });
  });
});
