import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { BookingStatus, TourStatus, UserRole, UserStatus } from '../src/common/constants/enums';
import { createE2eApp, truncateTestDatabase } from './helpers/e2e-app.helper';
import {
  createTestBooking,
  createTestCategory,
  createTestSchedule,
  createTestTour,
  createTestUser,
  loginTestUser,
} from './helpers/e2e-fake-data.helper';

describe('Auth (QT8) & Catalog (QT7) Integration Flows (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const setup = await createE2eApp();
    app = setup.app;
    dataSource = setup.dataSource;
  });

  afterEach(async () => {
    await truncateTestDatabase(dataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('AuthModule & QT8 (Register -> Activate -> Login -> Refresh -> Logout -> Lock)', () => {
    it('blocks login for INACTIVE account until activated, then allows login, refresh & logout blacklist', async () => {
      const email = 'newbie@tourbooking.test';
      const password = 'Password123!';

      // 1. Register (G01)
      const regRes = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email,
          password,
          fullName: 'Newbie Traveler',
          phone: '0912345678',
        })
        .expect(201);

      expect(regRes.body.activationToken).toBeDefined();

      // 2. Duplicate email -> 409
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email,
          password,
          fullName: 'Duplicate User',
          phone: '0912345679',
        })
        .expect(409);

      // 3. Login while INACTIVE -> 403 (QT8)
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(403);

      // 4. Activate account (G02)
      await request(app.getHttpServer())
        .post('/api/v1/auth/activate')
        .send({ token: regRes.body.activationToken })
        .expect(200);

      // 5. Login after activation -> 200 (U01)
      const { accessToken, refreshToken } = await loginTestUser(app, email, password);
      expect(accessToken).toBeDefined();
      expect(refreshToken).toBeDefined();

      // 6. Access protected profile endpoint
      const profileRes = await request(app.getHttpServer())
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
      expect(profileRes.body.email).toBe(email);
      expect(profileRes.body.passwordHash).toBeUndefined();

      // 7. Refresh token rotation (U02)
      const refreshRes = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken })
        .expect(200);
      expect(refreshRes.body.accessToken).toBeDefined();
      const rotatedRefreshToken = refreshRes.body.refreshToken;

      // 8. Logout blacklists accessToken in Redis & revokes refreshToken (QT8)
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ refreshToken: rotatedRefreshToken })
        .expect(200);

      // 9. Revoked accessToken is rejected by JwtAuthGuard (401)
      await request(app.getHttpServer())
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(401);

      // 10. Revoked refreshToken is rejected (401)
      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: rotatedRefreshToken })
        .expect(401);
    });

    it('blocks LOCKED account on login and revokes access when Admin locks active user (QT8)', async () => {
      const admin = await createTestUser(dataSource, { role: UserRole.ADMIN });
      const lockedUser = await createTestUser(dataSource, { status: UserStatus.LOCKED });
      const activeUser = await createTestUser(dataSource, { status: UserStatus.ACTIVE });

      // Locked user cannot log in (403)
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: lockedUser.email, password: 'Password123!' })
        .expect(403);

      // Active user logs in, then Admin locks them -> ActiveUserGuard blocks subsequent calls (403)
      const { accessToken: userToken } = await loginTestUser(app, activeUser.email);
      const { accessToken: adminToken } = await loginTestUser(app, admin.email);

      await request(app.getHttpServer())
        .patch(`/api/v1/admin/users/${activeUser.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: UserStatus.LOCKED })
        .expect(200);

      await request(app.getHttpServer())
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
    });
  });

  describe('Catalog Public APIs (G03, G04, G05) & Deletion Constraints (QT7)', () => {
    it('lists public categories with tourCount and searches/filters published tours', async () => {
      const catSea = await createTestCategory(dataSource, { name: 'Biển Đảo', slug: 'bien-dao' });
      const catMountain = await createTestCategory(dataSource, { name: 'Núi', slug: 'nui' });

      const tour1 = await createTestTour(dataSource, catSea.id, {
        title: 'Phú Quốc 3N2Đ',
        slug: 'phu-quoc-3n2d',
        basePrice: '4500000.00',
        status: TourStatus.PUBLISHED,
      });
      await createTestTour(dataSource, catMountain.id, {
        title: 'Sapa Draft',
        slug: 'sapa-draft',
        basePrice: '2500000.00',
        status: TourStatus.DRAFT,
      });
      await createTestSchedule(dataSource, tour1.id, {
        maxParticipants: 20,
        bookedCount: 5,
      });

      // G03: GET /categories
      const catRes = await request(app.getHttpServer()).get('/api/v1/categories').expect(200);
      expect(catRes.body.length).toBeGreaterThanOrEqual(2);

      // G04: GET /tours filters out DRAFT and applies categoryId/price filters
      const listRes = await request(app.getHttpServer())
        .get(`/api/v1/tours?categoryId=${catSea.id}&minPrice=4000000&maxPrice=5000000`)
        .expect(200);
      expect(listRes.body.data).toHaveLength(1);
      expect(listRes.body.data[0].slug).toBe('phu-quoc-3n2d');

      // G04: Invalid price range -> 400
      await request(app.getHttpServer())
        .get('/api/v1/tours?minPrice=5000000&maxPrice=1000000')
        .expect(400);

      // G05: GET /tours/:slug returns detail with availableSlots
      const detailRes = await request(app.getHttpServer())
        .get('/api/v1/tours/phu-quoc-3n2d')
        .expect(200);
      expect(detailRes.body.slug).toBe('phu-quoc-3n2d');
      expect(detailRes.body.schedules[0].availableSlots).toBe(15);

      // G05: Unknown slug -> 404
      await request(app.getHttpServer()).get('/api/v1/tours/non-existent-slug').expect(404);
    });

    it('enforces QT7 deletion constraints on categories & tours and blocks non-admin access (403)', async () => {
      const admin = await createTestUser(dataSource, { role: UserRole.ADMIN });
      const customer = await createTestUser(dataSource, { role: UserRole.USER });
      const { accessToken: adminToken } = await loginTestUser(app, admin.email);
      const { accessToken: customerToken } = await loginTestUser(app, customer.email);

      const category = await createTestCategory(dataSource);
      const tour = await createTestTour(dataSource, category.id);
      const schedule = await createTestSchedule(dataSource, tour.id);
      await createTestBooking(dataSource, customer.id, schedule.id, {
        status: BookingStatus.PAID,
      });

      // Non-admin cannot delete category (403)
      await request(app.getHttpServer())
        .delete(`/api/v1/admin/categories/${category.id}`)
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(403);

      // QT7: Cannot delete category while tours still exist (409)
      await request(app.getHttpServer())
        .delete(`/api/v1/admin/categories/${category.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(409);

      // QT7: Cannot delete tour while active bookings (PAID) exist (409)
      await request(app.getHttpServer())
        .delete(`/api/v1/admin/tours/${tour.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(409);
    });
  });

  describe('Resend Activation & Forgot/Reset Password (e2e)', () => {
    it('supports resending activation token, activating, and full forgot/reset password flow', async () => {
      const email = 'recovery@tourbooking.test';
      const oldPassword = 'Password123!';
      const newPassword = 'NewPassword456!';

      // 1. Register -> get initial activation token
      const regRes = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: oldPassword, fullName: 'Recovery User' })
        .expect(201);
      const firstToken = regRes.body.activationToken;

      // 2. Resend activation email -> issues fresh token and invalidates old token
      const resendRes = await request(app.getHttpServer())
        .post('/api/v1/auth/resend-activation')
        .send({ email })
        .expect(200);
      const secondToken = resendRes.body.activationToken;
      expect(secondToken).toBeDefined();
      expect(secondToken).not.toBe(firstToken);

      // Old token fails
      await request(app.getHttpServer())
        .post('/api/v1/auth/activate')
        .send({ token: firstToken })
        .expect(400);

      // New token succeeds
      await request(app.getHttpServer())
        .post('/api/v1/auth/activate')
        .send({ token: secondToken })
        .expect(200);

      // Resend on already ACTIVE account -> 400
      await request(app.getHttpServer())
        .post('/api/v1/auth/resend-activation')
        .send({ email })
        .expect(400);

      // 3. Forgot password -> generates 6-digit OTP stored in Redis (15m TTL)
      const forgotRes = await request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .send({ email })
        .expect(200);
      const otp = forgotRes.body.otp;
      expect(otp).toMatch(/^\d{6}$/);

      // Wrong OTP -> 400 INVALID_OTP
      const wrongOtp = otp === '000000' ? '111111' : '000000';
      await request(app.getHttpServer())
        .post('/api/v1/auth/reset-password')
        .send({ email, otp: wrongOtp, newPassword })
        .expect(400);

      // 4. Reset password with valid 6-digit OTP -> 200
      await request(app.getHttpServer())
        .post('/api/v1/auth/reset-password')
        .send({ email, otp, newPassword })
        .expect(200);

      // Reusing same OTP -> 400
      await request(app.getHttpServer())
        .post('/api/v1/auth/reset-password')
        .send({ email, otp, newPassword: 'AnotherPassword789!' })
        .expect(400);

      // Old password fails -> 401
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: oldPassword })
        .expect(401);

      // New password succeeds -> 200
      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: newPassword })
        .expect(200);
      expect(loginRes.body.accessToken).toBeDefined();
    });
  });
});
