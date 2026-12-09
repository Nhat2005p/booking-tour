import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  BookingStatus,
  PaymentOption,
  TourScheduleStatus,
} from '../../common/constants/enums';
import { Booking, Payment, TourSchedule } from '../../database/entities';
import { VouchersService } from '../vouchers/vouchers.service';
import { BookingsService } from './bookings.service';

describe('BookingsService (QT1-QT5)', () => {
  let service: BookingsService;

  const mockQb = {
    setLock: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };

  const mockManager = {
    createQueryBuilder: jest.fn(() => mockQb),
    create: jest.fn((_entity, data) => data),
    save: jest.fn(async (_entity, data) => ({ id: 1, ...data })),
  };

  const mockDataSource = {
    transaction: jest.fn((cb) => cb(mockManager)),
  };

  const mockBookingRepo = {
    createQueryBuilder: jest.fn(),
    findOne: jest.fn(),
  };

  const mockVouchersService = {
    validateAndCalculateDiscount: jest.fn().mockReturnValue(0),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: DataSource, useValue: mockDataSource },
        { provide: getRepositoryToken(Booking), useValue: mockBookingRepo },
        { provide: VouchersService, useValue: mockVouchersService },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
    jest.clearAllMocks();
  });

  it('QT2: should reject numPeople > 10', async () => {
    await expect(
      service.createBooking(1, {
        tourScheduleId: 1,
        numPeople: 11,
        paymentOption: PaymentOption.DEPOSIT,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('QT1: should throw ConflictException when bookedCount + numPeople > maxParticipants', async () => {
    mockQb.getOne.mockResolvedValueOnce({
      id: 1,
      status: TourScheduleStatus.OPEN,
      startDate: new Date(Date.now() + 48 * 3600 * 1000),
      price: '2000000',
      maxParticipants: 10,
      bookedCount: 9,
    } as TourSchedule);

    await expect(
      service.createBooking(1, {
        tourScheduleId: 1,
        numPeople: 2,
        paymentOption: PaymentOption.DEPOSIT,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('QT2: should reject booking when startDate is less than 24h away', async () => {
    mockQb.getOne.mockResolvedValueOnce({
      id: 1,
      status: TourScheduleStatus.OPEN,
      startDate: new Date(Date.now() + 12 * 3600 * 1000),
      price: '2000000',
      maxParticipants: 10,
      bookedCount: 0,
    } as TourSchedule);

    await expect(
      service.createBooking(1, {
        tourScheduleId: 1,
        numPeople: 2,
        paymentOption: PaymentOption.DEPOSIT,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('QT3: should create booking with 30% depositAmount and PENDING_PAYMENT', async () => {
    mockQb.getOne.mockResolvedValueOnce({
      id: 1,
      status: TourScheduleStatus.OPEN,
      startDate: new Date(Date.now() + 72 * 3600 * 1000),
      price: '1000000',
      maxParticipants: 10,
      bookedCount: 2,
    } as TourSchedule);

    const result = await service.createBooking(1, {
      tourScheduleId: 1,
      numPeople: 3,
      paymentOption: PaymentOption.DEPOSIT,
    });

    expect(result.status).toBe(BookingStatus.PENDING_PAYMENT);
    expect(result.totalAmount).toBe('3000000');
    expect(result.depositAmount).toBe('900000');
  });

  it('QT4: should throw ForbiddenException if non-owner tries to cancel', async () => {
    mockQb.getOne.mockResolvedValueOnce({
      id: 1,
      userId: 99,
      status: BookingStatus.DEPOSITED,
    } as Booking);

    await expect(service.cancelBooking(1, 1, {})).rejects.toThrow(ForbiddenException);
  });

  it('QT4: should refund 80% when cancelled >= 7 days before startDate', async () => {
    mockQb.getOne
      .mockResolvedValueOnce({
        id: 1,
        userId: 1,
        tourScheduleId: 1,
        numPeople: 2,
        paidAmount: '1000000',
        status: BookingStatus.DEPOSITED,
      } as Booking)
      .mockResolvedValueOnce({
        id: 1,
        bookedCount: 5,
        startDate: new Date(Date.now() + 10 * 24 * 3600 * 1000),
      } as TourSchedule);

    const res = await service.cancelBooking(1, 1, { cancelReason: 'Busy' });
    expect(res.refundAmount).toBe(800000);
    expect(res.booking.status).toBe(BookingStatus.CANCELLED);
    expect(res.refundPayment).toBeDefined();
    expect((res.refundPayment as Payment).amount).toBe('800000');
  });
});
