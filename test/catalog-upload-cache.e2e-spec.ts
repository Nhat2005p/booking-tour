import { ClassSerializerInterceptor, INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import {
  PaymentOption,
  TourScheduleStatus,
  TourStatus,
  UserRole,
  UserStatus,
} from '../src/common/constants/enums';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { RedisService } from '../src/common/redis/redis.service';
import { Booking, Category, Tour, TourSchedule, User } from '../src/database/entities';
import {
  buildTourListCacheKey,
  TOUR_LIST_CACHE_PATTERN,
} from '../src/modules/tours/tour-cache.constants';

// Minimal valid 1x1 transparent PNG binary buffer for Multer upload tests
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

describe('Catalog Uploads (N01), Redis Cache-Aside (N05) & Deletion Constraints (QT7) (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let redisService: RedisService;

  const runSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const adminEmail = `e2e-admin-${runSuffix}@tourbooking.test`;
  const userEmail = `e2e-user-${runSuffix}@tourbooking.test`;
  const testPassword = 'Password123!';

  let adminId: number;
  let customerId: number;
  let adminToken: string;
  let customerToken: string;

  const createdCategoryIds: number[] = [];
  const createdTourIds: number[] = [];
  const createdScheduleIds: number[] = [];
  const createdBookingIds: number[] = [];
  const uploadedDiskPaths: string[] = [];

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

    const userRepo = dataSource.getRepository(User);
    const passwordHash = await bcrypt.hash(testPassword, 10);

    const adminUser = await userRepo.save(
      userRepo.create({
        email: adminEmail,
        passwordHash,
        fullName: 'E2E Admin',
        phone: '0900001111',
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
      }),
    );
    adminId = Number(adminUser.id);

    const customerUser = await userRepo.save(
      userRepo.create({
        email: userEmail,
        passwordHash,
        fullName: 'E2E Customer',
        phone: '0900002222',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      }),
    );
    customerId = Number(customerUser.id);

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password: testPassword })
      .expect(200);
    adminToken = adminLogin.body.accessToken;

    const customerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: userEmail, password: testPassword })
      .expect(200);
    customerToken = customerLogin.body.accessToken;
  });

  afterAll(async () => {
    try {
      for (const filePath of uploadedDiskPaths) {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }

      if (dataSource?.isInitialized) {
        if (createdBookingIds.length > 0) {
          await dataSource.query('DELETE FROM payments WHERE booking_id IN (?)', [
            createdBookingIds,
          ]);
          await dataSource.query('DELETE FROM bookings WHERE id IN (?)', [createdBookingIds]);
        }
        if (createdScheduleIds.length > 0) {
          await dataSource.query('DELETE FROM tour_schedules WHERE id IN (?)', [
            createdScheduleIds,
          ]);
        }
        if (createdTourIds.length > 0) {
          await dataSource.query(
            "DELETE FROM attachments WHERE attachable_type = 'Tour' AND attachable_id IN (?)",
            [createdTourIds],
          );
          await dataSource.query('DELETE FROM tours WHERE id IN (?)', [createdTourIds]);
        }
        if (createdCategoryIds.length > 0) {
          await dataSource.query('DELETE FROM categories WHERE id IN (?)', [createdCategoryIds]);
        }

        const userIds = [adminId, customerId].filter(Boolean);
        if (userIds.length > 0) {
          await dataSource.query('DELETE FROM refresh_tokens WHERE user_id IN (?)', [userIds]);
          await dataSource.query('DELETE FROM users WHERE id IN (?)', [userIds]);
        }
      }

      if (redisService) {
        await redisService.delByPattern(TOUR_LIST_CACHE_PATTERN);
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });

  describe('N01 — Upload & Synced Disk Deletion of Tour Album Images', () => {
    let categoryId: number;
    let tourId: number;
    let firstAttachmentId: string;
    let firstFileDiskPath: string;
    let secondAttachmentId: string;
    let secondFileDiskPath: string;

    beforeAll(async () => {
      const catRes = await request(app.getHttpServer())
        .post('/api/v1/admin/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `E2E Upload Cat ${runSuffix}` })
        .expect(201);
      categoryId = Number(catRes.body.id);
      createdCategoryIds.push(categoryId);

      const tourRes = await request(app.getHttpServer())
        .post('/api/v1/admin/tours')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          categoryId,
          title: `E2E Upload Tour ${runSuffix}`,
          description: 'Tour for N01 upload e2e test',
          itinerary: 'Day 1: Check-in',
          basePrice: 3200000,
          durationDays: 2,
          departureLocation: 'Hà Nội',
          destination: 'Hạ Long',
          status: TourStatus.PUBLISHED,
        })
        .expect(201);
      tourId = Number(tourRes.body.id);
      createdTourIds.push(tourId);
    });

    it('should reject non-image file uploads with 400 INVALID_UPLOAD_FILE', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/admin/tours/${tourId}/images`)
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('files', Buffer.from('plain text file'), {
          filename: 'malicious.txt',
          contentType: 'text/plain',
        })
        .expect(400);

      expect(res.body.errorCode).toBe('INVALID_UPLOAD_FILE');
    });

    it('should upload multiple valid images to attachments table and write files to disk', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/admin/tours/${tourId}/images`)
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('files', TINY_PNG_BUFFER, { filename: 'beach-1.png', contentType: 'image/png' })
        .attach('files', TINY_PNG_BUFFER, { filename: 'beach-2.png', contentType: 'image/png' })
        .expect(201);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toHaveLength(2);

      firstAttachmentId = res.body[0].id;
      secondAttachmentId = res.body[1].id;

      firstFileDiskPath = path.resolve(
        process.cwd(),
        'public',
        res.body[0].url.replace(/^\/+/, ''),
      );
      secondFileDiskPath = path.resolve(
        process.cwd(),
        'public',
        res.body[1].url.replace(/^\/+/, ''),
      );
      uploadedDiskPaths.push(firstFileDiskPath, secondFileDiskPath);

      expect(fs.existsSync(firstFileDiskPath)).toBe(true);
      expect(fs.existsSync(secondFileDiskPath)).toBe(true);

      const listRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/tours/${tourId}/images`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(listRes.body).toHaveLength(2);
    });

    it('should delete DB record and remove file from disk synchronously', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/admin/tours/${tourId}/images/${firstAttachmentId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(fs.existsSync(firstFileDiskPath)).toBe(false);
      expect(fs.existsSync(secondFileDiskPath)).toBe(true);

      await request(app.getHttpServer())
        .delete(`/api/v1/admin/tours/${tourId}/images/${secondAttachmentId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(fs.existsSync(secondFileDiskPath)).toBe(false);

      const listRes = await request(app.getHttpServer())
        .get(`/api/v1/admin/tours/${tourId}/images`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(listRes.body).toHaveLength(0);
    });
  });

  describe('N05 — Redis Cache-Aside (HIT/MISS) & Automatic Invalidation', () => {
    const cacheSearchToken = `cachetoken${runSuffix}`;
    let categoryId: number;
    let tourId: number;
    let scheduleId: number;
    let originalTitle: string;

    beforeAll(async () => {
      await redisService.delByPattern(TOUR_LIST_CACHE_PATTERN);

      const catRes = await request(app.getHttpServer())
        .post('/api/v1/admin/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `E2E Cache Cat ${runSuffix}` })
        .expect(201);
      categoryId = Number(catRes.body.id);
      createdCategoryIds.push(categoryId);

      originalTitle = `Original ${cacheSearchToken}`;
      const tourRes = await request(app.getHttpServer())
        .post('/api/v1/admin/tours')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          categoryId,
          title: originalTitle,
          description: 'Tour for N05 Redis cache e2e test',
          itinerary: 'Day 1: Explore',
          basePrice: 4100000,
          durationDays: 3,
          departureLocation: 'TP. Hồ Chí Minh',
          destination: 'Phú Quốc',
          status: TourStatus.PUBLISHED,
        })
        .expect(201);
      tourId = Number(tourRes.body.id);
      createdTourIds.push(tourId);
    });

    it('should cache GET /tours in Redis (HIT) and invalidate automatically on Admin update', async () => {
      const cacheKey = buildTourListCacheKey({ search: cacheSearchToken });
      expect(await redisService.get(cacheKey)).toBeNull();

      // 1. First request -> Cache MISS, populates Redis
      const firstRes = await request(app.getHttpServer())
        .get('/api/v1/tours')
        .query({ search: cacheSearchToken })
        .expect(200);
      expect(firstRes.body.data).toHaveLength(1);
      expect(firstRes.body.data[0].title).toBe(originalTitle);

      const cachedRaw = await redisService.get(cacheKey);
      expect(cachedRaw).not.toBeNull();

      // 2. Direct DB change bypassing API -> Second GET must return stale cached value (proving Cache HIT)
      const directDbTitle = `DirectDB ${cacheSearchToken}`;
      await dataSource.getRepository(Tour).update(tourId, { title: directDbTitle });

      const cachedRes = await request(app.getHttpServer())
        .get('/api/v1/tours')
        .query({ search: cacheSearchToken })
        .expect(200);
      expect(cachedRes.body.data[0].title).toBe(originalTitle);

      // 3. Admin PATCH /admin/tours/:id -> Must invalidate cache automatically
      const updatedTitle = `Updated ${cacheSearchToken}`;
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/tours/${tourId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ title: updatedTitle })
        .expect(200);

      expect(await redisService.get(cacheKey)).toBeNull();

      // 4. Subsequent GET /tours -> Fresh data from MySQL + repopulates Redis
      const freshRes = await request(app.getHttpServer())
        .get('/api/v1/tours')
        .query({ search: cacheSearchToken })
        .expect(200);
      expect(freshRes.body.data[0].title).toBe(updatedTitle);
      expect(await redisService.get(cacheKey)).not.toBeNull();

      // 5. Creating a TourSchedule also invalidates tour list cache
      const start = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
      const end = new Date(Date.now() + 13 * 24 * 60 * 60 * 1000).toISOString();
      const schRes = await request(app.getHttpServer())
        .post('/api/v1/admin/schedules')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          tourId,
          startDate: start,
          endDate: end,
          price: 4200000,
          maxParticipants: 15,
          status: TourScheduleStatus.OPEN,
        })
        .expect(201);
      scheduleId = Number(schRes.body.id);
      createdScheduleIds.push(scheduleId);

      expect(await redisService.get(cacheKey)).toBeNull();
    });
  });

  describe('QT7 — Resource Deletion Constraints (Category / Tour / Schedule)', () => {
    let categoryWithTourId: number;
    let tourWithBookingId: number;
    let scheduleWithBookingId: number;
    let bookingId: number;

    beforeAll(async () => {
      const catRes = await request(app.getHttpServer())
        .post('/api/v1/admin/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `E2E QT7 Cat ${runSuffix}` })
        .expect(201);
      categoryWithTourId = Number(catRes.body.id);
      createdCategoryIds.push(categoryWithTourId);

      const tourRes = await request(app.getHttpServer())
        .post('/api/v1/admin/tours')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          categoryId: categoryWithTourId,
          title: `E2E QT7 Tour ${runSuffix}`,
          description: 'Tour for QT7 e2e test',
          itinerary: 'Day 1: Sightseeing',
          basePrice: 5000000,
          durationDays: 3,
          departureLocation: 'Đà Nẵng',
          destination: 'Hội An',
          status: TourStatus.PUBLISHED,
        })
        .expect(201);
      tourWithBookingId = Number(tourRes.body.id);
      createdTourIds.push(tourWithBookingId);

      const start = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      const end = new Date(Date.now() + 17 * 24 * 60 * 60 * 1000).toISOString();
      const schRes = await request(app.getHttpServer())
        .post('/api/v1/admin/schedules')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          tourId: tourWithBookingId,
          startDate: start,
          endDate: end,
          price: 5000000,
          maxParticipants: 20,
          status: TourScheduleStatus.OPEN,
        })
        .expect(201);
      scheduleWithBookingId = Number(schRes.body.id);
      createdScheduleIds.push(scheduleWithBookingId);

      const bookingRes = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          tourScheduleId: scheduleWithBookingId,
          numPeople: 2,
          paymentOption: PaymentOption.DEPOSIT,
        })
        .expect(201);
      bookingId = Number(bookingRes.body.id);
      createdBookingIds.push(bookingId);
    });

    it('should block deleting category while tours exist (409 CATEGORY_HAS_TOURS)', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/admin/categories/${categoryWithTourId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(409);

      expect(res.body.errorCode).toBe('CATEGORY_HAS_TOURS');
    });

    it('should block deleting schedule while active booking exists (409 SCHEDULE_HAS_ACTIVE_BOOKINGS)', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/admin/schedules/${scheduleWithBookingId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(409);

      expect(res.body.errorCode).toBe('SCHEDULE_HAS_ACTIVE_BOOKINGS');
    });

    it('should block deleting tour while active booking exists (409 TOUR_HAS_ACTIVE_BOOKINGS)', async () => {
      const res = await request(app.getHttpServer())
        .delete(`/api/v1/admin/tours/${tourWithBookingId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(409);

      expect(res.body.errorCode).toBe('TOUR_HAS_ACTIVE_BOOKINGS');
    });

    it('should allow deleting empty schedule, tour, and category with no dependencies', async () => {
      const emptyCat = await request(app.getHttpServer())
        .post('/api/v1/admin/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `E2E Deletable Cat ${runSuffix}` })
        .expect(201);
      const emptyCatId = Number(emptyCat.body.id);

      const emptyTour = await request(app.getHttpServer())
        .post('/api/v1/admin/tours')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          categoryId: emptyCatId,
          title: `E2E Deletable Tour ${runSuffix}`,
          description: 'Deletable tour',
          itinerary: 'Day 1',
          basePrice: 2000000,
          durationDays: 1,
          departureLocation: 'Hà Nội',
          destination: 'Ninh Bình',
          status: TourStatus.DRAFT,
        })
        .expect(201);
      const emptyTourId = Number(emptyTour.body.id);

      const start = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();
      const end = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString();
      const emptySch = await request(app.getHttpServer())
        .post('/api/v1/admin/schedules')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          tourId: emptyTourId,
          startDate: start,
          endDate: end,
          price: 2000000,
          maxParticipants: 10,
        })
        .expect(201);
      const emptySchId = Number(emptySch.body.id);

      await request(app.getHttpServer())
        .delete(`/api/v1/admin/schedules/${emptySchId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .delete(`/api/v1/admin/tours/${emptyTourId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .delete(`/api/v1/admin/categories/${emptyCatId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(
        await dataSource.getRepository(TourSchedule).findOne({ where: { id: emptySchId } }),
      ).toBeNull();
      expect(
        await dataSource.getRepository(Tour).findOne({ where: { id: emptyTourId } }),
      ).toBeNull();
      expect(
        await dataSource.getRepository(Category).findOne({ where: { id: emptyCatId } }),
      ).toBeNull();
      expect(
        await dataSource.getRepository(Booking).findOne({ where: { id: bookingId } }),
      ).not.toBeNull();
    });
  });
});
