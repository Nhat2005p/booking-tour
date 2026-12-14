import { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import {
  BookingStatus,
  PaymentOption,
  TourScheduleStatus,
  TourStatus,
  UserRole,
  UserStatus,
} from '../../src/common/constants/enums';
import { Booking, Category, Tour, TourSchedule, User } from '../../src/database/entities';

let sequence = 0;

export async function createTestUser(
  dataSource: DataSource,
  overrides: Partial<User> & { plainPassword?: string } = {},
): Promise<User> {
  sequence += 1;
  const repo = dataSource.getRepository(User);
  const plainPassword = overrides.plainPassword ?? 'Password123!';
  const passwordHash = await bcrypt.hash(plainPassword, 4);

  const user = repo.create({
    email: overrides.email ?? `e2e_user_${sequence}@tourbooking.test`,
    passwordHash,
    fullName: overrides.fullName ?? `E2E User ${sequence}`,
    phone: overrides.phone ?? `090000${String(sequence).padStart(4, '0')}`,
    role: overrides.role ?? UserRole.USER,
    status: overrides.status ?? UserStatus.ACTIVE,
  });

  return repo.save(user);
}

export async function loginTestUser(
  app: INestApplication,
  email: string,
  password = 'Password123!',
): Promise<{ accessToken: string; refreshToken: string }> {
  const res = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password })
    .expect(200);

  return {
    accessToken: res.body.accessToken,
    refreshToken: res.body.refreshToken,
  };
}

export async function createTestCategory(
  dataSource: DataSource,
  overrides: Partial<Category> = {},
): Promise<Category> {
  sequence += 1;
  const repo = dataSource.getRepository(Category);
  return repo.save(
    repo.create({
      name: overrides.name ?? `Category ${sequence}`,
      slug: overrides.slug ?? `category-${sequence}`,
      description: overrides.description ?? 'Test category description',
    }),
  );
}

export async function createTestTour(
  dataSource: DataSource,
  categoryId: number,
  overrides: Partial<Tour> = {},
): Promise<Tour> {
  sequence += 1;
  const repo = dataSource.getRepository(Tour);
  return repo.save(
    repo.create({
      categoryId,
      title: overrides.title ?? `Test Tour ${sequence}`,
      slug: overrides.slug ?? `test-tour-${sequence}`,
      description: overrides.description ?? 'Test tour description',
      itinerary: overrides.itinerary ?? 'Day 1: Arrival\nDay 2: Departure',
      basePrice: overrides.basePrice ?? '3500000.00',
      durationDays: overrides.durationDays ?? 3,
      departureLocation: overrides.departureLocation ?? 'Hanoi',
      destination: overrides.destination ?? 'Da Nang',
      status: overrides.status ?? TourStatus.PUBLISHED,
    }),
  );
}

export async function createTestSchedule(
  dataSource: DataSource,
  tourId: number,
  overrides: Partial<TourSchedule> = {},
): Promise<TourSchedule> {
  const repo = dataSource.getRepository(TourSchedule);
  const startDate = overrides.startDate ?? new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  const endDate = overrides.endDate ?? new Date(startDate.getTime() + 3 * 24 * 60 * 60 * 1000);

  return repo.save(
    repo.create({
      tourId,
      startDate,
      endDate,
      price: overrides.price ?? '3500000.00',
      maxParticipants: overrides.maxParticipants ?? 20,
      bookedCount: overrides.bookedCount ?? 0,
      status: overrides.status ?? TourScheduleStatus.OPEN,
    }),
  );
}

export async function createTestBooking(
  dataSource: DataSource,
  userId: number,
  tourScheduleId: number,
  overrides: Partial<Booking> = {},
): Promise<Booking> {
  sequence += 1;
  const repo = dataSource.getRepository(Booking);
  return repo.save(
    repo.create({
      bookingCode: overrides.bookingCode ?? `BK-E2E-${Date.now()}-${sequence}`,
      userId,
      tourScheduleId,
      numPeople: overrides.numPeople ?? 2,
      unitPrice: overrides.unitPrice ?? '3500000.00',
      discountAmount: overrides.discountAmount ?? '0.00',
      totalAmount: overrides.totalAmount ?? '7000000.00',
      depositAmount: overrides.depositAmount ?? '2100000.00',
      paidAmount: overrides.paidAmount ?? '0.00',
      paymentOption: overrides.paymentOption ?? PaymentOption.DEPOSIT,
      status: overrides.status ?? BookingStatus.PENDING_PAYMENT,
      holdExpiresAt: overrides.holdExpiresAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000),
    }),
  );
}

