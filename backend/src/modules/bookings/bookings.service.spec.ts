import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  BookingStatus,
  PassengerType,
  PaymentOption,
  PaymentStatus,
  TourScheduleStatus,
} from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import { Booking, Payment, TourSchedule, Voucher } from '../../database/entities';
import { MailService } from '../mail/mail.service';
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
    findOne: jest.fn(),
    create: jest.fn((_entity, data) => data),
    save: jest.fn(async (_entity, data) => ({ id: 1, ...data })),
    update: jest.fn().mockResolvedValue({ affected: 0 }),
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

  const mockMailService = {
    sendFinalPaymentReminderEmail: jest.fn().mockResolvedValue(undefined),
    sendDepositOverdueCancelledEmail: jest.fn().mockResolvedValue(undefined),
  };

  const mockRedisService = {
    exists: jest.fn().mockResolvedValue(false),
    setWithTtl: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: DataSource, useValue: mockDataSource },
        { provide: getRepositoryToken(Booking), useValue: mockBookingRepo },
        { provide: VouchersService, useValue: mockVouchersService },
        { provide: MailService, useValue: mockMailService },
        { provide: RedisService, useValue: mockRedisService },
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

  it('QT2: should reject booking when startDate exceeds tour maxAdvanceBookingDays (e.g., 30 days)', async () => {
    mockQb.getOne.mockResolvedValueOnce({
      id: 1,
      tourId: 10,
      status: TourScheduleStatus.OPEN,
      startDate: new Date(Date.now() + 45 * 24 * 3600 * 1000),
      price: '2000000',
      maxParticipants: 10,
      bookedCount: 0,
    } as TourSchedule);
    mockManager.findOne.mockResolvedValueOnce({
      id: 10,
      maxAdvanceBookingDays: 30,
    });

    await expect(
      service.createBooking(1, {
        tourScheduleId: 1,
        numPeople: 2,
        paymentOption: PaymentOption.DEPOSIT,
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ errorCode: 'BOOKING_ADVANCE_LIMIT_EXCEEDED' }),
    });
  });

  it('QT2: should allow booking when startDate is within tour maxAdvanceBookingDays (e.g., 60 days)', async () => {
    mockQb.getOne.mockResolvedValueOnce({
      id: 1,
      tourId: 10,
      status: TourScheduleStatus.OPEN,
      startDate: new Date(Date.now() + 45 * 24 * 3600 * 1000),
      price: '1000000',
      maxParticipants: 10,
      bookedCount: 0,
    } as TourSchedule);
    mockManager.findOne.mockResolvedValueOnce({
      id: 10,
      maxAdvanceBookingDays: 60,
    });

    const result = await service.createBooking(1, {
      tourScheduleId: 1,
      numPeople: 2,
      paymentOption: PaymentOption.DEPOSIT,
    });

    expect(result.status).toBe(BookingStatus.PENDING_PAYMENT);
    expect(result.totalAmount).toBe('2000000');
  });

  it('should compute age-based pricing (ADULT/CHILD/INFANT) and save passenger details', async () => {
    mockQb.getOne.mockResolvedValueOnce({
      id: 1,
      tourId: 10,
      status: TourScheduleStatus.OPEN,
      startDate: new Date(Date.now() + 72 * 3600 * 1000),
      price: '2000000',
      childPrice: '1200000',
      infantPrice: '0',
      maxParticipants: 10,
      bookedCount: 0,
    } as TourSchedule);
    mockManager.findOne.mockResolvedValueOnce({ id: 10, maxAdvanceBookingDays: null });

    const result = await service.createBooking(1, {
      tourScheduleId: 1,
      numPeople: 3,
      paymentOption: PaymentOption.DEPOSIT,
      passengers: [
        {
          fullName: 'Nguyễn Văn A',
          dateOfBirth: '1990-01-01',
          idNumber: '079090001111',
          passengerType: PassengerType.ADULT,
        },
        {
          fullName: 'Nguyễn Bé B',
          dateOfBirth: '2018-06-15',
          passengerType: PassengerType.CHILD,
          specialNote: 'Dị ứng đậu phộng',
        },
        {
          fullName: 'Nguyễn Em C',
          dateOfBirth: '2025-02-01',
          passengerType: PassengerType.INFANT,
        },
      ],
    });

    // 2,000,000 + 1,200,000 + 0 = 3,200,000; 30% deposit = 960,000
    expect(result.totalAmount).toBe('3200000');
    expect(result.depositAmount).toBe('960000');
  });

  it('should reject when passengers.length !== numPeople', async () => {
    mockQb.getOne.mockResolvedValueOnce({
      id: 1,
      tourId: 10,
      status: TourScheduleStatus.OPEN,
      startDate: new Date(Date.now() + 72 * 3600 * 1000),
      price: '2000000',
      maxParticipants: 10,
      bookedCount: 0,
    } as TourSchedule);
    mockManager.findOne.mockResolvedValueOnce({ id: 10, maxAdvanceBookingDays: null });

    await expect(
      service.createBooking(1, {
        tourScheduleId: 1,
        numPeople: 2,
        paymentOption: PaymentOption.DEPOSIT,
        passengers: [{ fullName: 'Only One', passengerType: PassengerType.ADULT }],
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ errorCode: 'PASSENGERS_COUNT_MISMATCH' }),
    });
  });

  it('should reject booking without any ADULT passenger', async () => {
    mockQb.getOne.mockResolvedValueOnce({
      id: 1,
      tourId: 10,
      status: TourScheduleStatus.OPEN,
      startDate: new Date(Date.now() + 72 * 3600 * 1000),
      price: '2000000',
      maxParticipants: 10,
      bookedCount: 0,
    } as TourSchedule);
    mockManager.findOne.mockResolvedValueOnce({ id: 10, maxAdvanceBookingDays: null });

    await expect(
      service.createBooking(1, {
        tourScheduleId: 1,
        numPeople: 1,
        paymentOption: PaymentOption.DEPOSIT,
        passengers: [{ fullName: 'Child Alone', passengerType: PassengerType.CHILD }],
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ errorCode: 'ADULT_PASSENGER_REQUIRED' }),
    });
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

  it('should reject duplicate booking on the same TourSchedule when user already has an active booking', async () => {
    mockQb.getOne.mockResolvedValueOnce({
      id: 1,
      tourId: 10,
      status: TourScheduleStatus.OPEN,
      startDate: new Date(Date.now() + 72 * 3600 * 1000),
      price: '1000000',
      maxParticipants: 10,
      bookedCount: 2,
    } as TourSchedule);
    mockManager.findOne
      .mockResolvedValueOnce({ id: 10, maxAdvanceBookingDays: null })
      .mockResolvedValueOnce({
        id: 99,
        userId: 1,
        tourScheduleId: 1,
        status: BookingStatus.PENDING_PAYMENT,
      } as Booking);

    await expect(
      service.createBooking(1, {
        tourScheduleId: 1,
        numPeople: 2,
        paymentOption: PaymentOption.DEPOSIT,
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ errorCode: 'BOOKING_ALREADY_EXISTS' }),
    });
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

  it('Việc 1: should reopen FULL -> OPEN, fail PENDING payments, and restore voucher.usedCount when cancelling PENDING_PAYMENT booking', async () => {
    const schedule = {
      id: 1,
      status: TourScheduleStatus.FULL,
      maxParticipants: 5,
      bookedCount: 5,
      startDate: new Date(Date.now() + 10 * 24 * 3600 * 1000),
    } as TourSchedule;
    const voucher = { id: 9, usedCount: 3 } as Voucher;

    mockQb.getOne
      .mockResolvedValueOnce({
        id: 1,
        userId: 1,
        tourScheduleId: 1,
        voucherId: 9,
        numPeople: 2,
        paidAmount: '0',
        status: BookingStatus.PENDING_PAYMENT,
      } as Booking)
      .mockResolvedValueOnce(schedule)
      .mockResolvedValueOnce(voucher);

    const res = await service.cancelBooking(1, 1, { cancelReason: 'Đổi kế hoạch' });

    expect(res.refundAmount).toBe(0);
    expect(schedule.bookedCount).toBe(3);
    expect(schedule.status).toBe(TourScheduleStatus.OPEN);
    expect(mockManager.update).toHaveBeenCalledWith(
      Payment,
      { bookingId: 1, status: PaymentStatus.PENDING },
      expect.objectContaining({ status: PaymentStatus.FAILED }),
    );
    expect(voucher.usedCount).toBe(2);
  });

  it('Việc 1: should throw clean Vietnamese error message when cancelling COMPLETED booking', async () => {
    mockQb.getOne.mockResolvedValueOnce({
      id: 1,
      userId: 1,
      status: BookingStatus.COMPLETED,
    } as Booking);

    await expect(service.cancelBooking(1, 1, {})).rejects.toMatchObject({
      response: {
        errorCode: 'BOOKING_CANNOT_CANCEL',
        message: 'Không thể hủy đơn vì đơn đang ở trạng thái đã hoàn thành',
      },
    });
  });

  it('Việc 1: should reopen FULL -> OPEN and restore voucher.usedCount in expireOverdueBookings', async () => {
    const listQb = {
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([{ id: 5 }]),
    };
    mockBookingRepo.createQueryBuilder.mockReturnValueOnce(listQb);

    const schedule = {
      id: 2,
      status: TourScheduleStatus.FULL,
      maxParticipants: 10,
      bookedCount: 10,
      startDate: new Date(Date.now() + 5 * 24 * 3600 * 1000),
    } as TourSchedule;
    const voucher = { id: 7, usedCount: 1 } as Voucher;

    mockQb.getOne
      .mockResolvedValueOnce({
        id: 5,
        tourScheduleId: 2,
        voucherId: 7,
        numPeople: 2,
        status: BookingStatus.PENDING_PAYMENT,
      } as Booking)
      .mockResolvedValueOnce(schedule)
      .mockResolvedValueOnce(voucher);

    const count = await service.expireOverdueBookings();

    expect(count).toBe(1);
    expect(schedule.bookedCount).toBe(8);
    expect(schedule.status).toBe(TourScheduleStatus.OPEN);
    expect(voucher.usedCount).toBe(0);
  });

  it('U08: should list my bookings with status and date filters', async () => {
    const listQb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 10 }], 1]),
    };
    mockBookingRepo.createQueryBuilder.mockReturnValue(listQb);

    const res = await service.findMyBookings(1, {
      page: 1,
      limit: 10,
      status: BookingStatus.DEPOSITED,
      fromDate: '2026-01-01',
      toDate: '2026-12-31',
    });

    expect(res.items).toHaveLength(1);
    expect(res.meta.total).toBe(1);
  });

  it('U08: should enforce ownership in findOneForUser and throw 404/403', async () => {
    mockBookingRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.findOneForUser(1, 999)).rejects.toThrow(NotFoundException);

    mockBookingRepo.findOne.mockResolvedValueOnce({ id: 5, userId: 2 });
    await expect(service.findOneForUser(1, 5)).rejects.toThrow(ForbiddenException);

    mockBookingRepo.findOne.mockResolvedValueOnce({ id: 5, userId: 1 });
    const booking = await service.findOneForUser(1, 5);
    expect(booking.id).toBe(5);
  });

  it('A07: should list and find bookings for admin', async () => {
    const adminQb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 20 }], 1]),
    };
    mockBookingRepo.createQueryBuilder.mockReturnValue(adminQb);

    const listRes = await service.findAllForAdmin({
      page: 1,
      limit: 10,
      status: BookingStatus.PAID,
      tourId: 1,
      tourScheduleId: 2,
      userId: 3,
      fromDate: '2026-01-01',
      toDate: '2026-12-31',
      search: 'Phú Quốc',
    });
    expect(adminQb.andWhere).toHaveBeenCalledTimes(7);
    expect(listRes.items).toHaveLength(1);

    mockBookingRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.findOneForAdmin(999)).rejects.toThrow(NotFoundException);

    mockBookingRepo.findOne.mockResolvedValueOnce({ id: 20 });
    const detail = await service.findOneForAdmin(20);
    expect(detail.id).toBe(20);
  });

  it('N03: should expire overdue PENDING_PAYMENT bookings and release schedule slots', async () => {
    const overdueQb = {
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([{ id: 30 }]),
    };
    mockBookingRepo.createQueryBuilder.mockReturnValue(overdueQb);

    const schedule = { id: 4, bookedCount: 5 } as TourSchedule;
    const booking = {
      id: 30,
      tourScheduleId: 4,
      numPeople: 2,
      status: BookingStatus.PENDING_PAYMENT,
    } as Booking;

    mockQb.getOne.mockResolvedValueOnce(booking).mockResolvedValueOnce(schedule);

    const expiredCount = await service.expireOverdueBookings();
    expect(expiredCount).toBe(1);
    expect(booking.status).toBe(BookingStatus.EXPIRED);
    expect(schedule.bookedCount).toBe(3);
  });

  it('should send 70% final-payment reminder email once per DEPOSITED booking (dedup via Redis)', async () => {
    const reminderQb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([
        {
          id: 40,
          bookingCode: 'BK-REMIND-1',
          totalAmount: '5000000',
          paidAmount: '1500000',
          status: BookingStatus.DEPOSITED,
          user: { id: 1, email: 'guest@example.com', fullName: 'Guest A' },
          tourSchedule: { id: 9, startDate: new Date(Date.now() + 4 * 24 * 3600 * 1000) },
        },
      ]),
    };
    mockBookingRepo.createQueryBuilder.mockReturnValue(reminderQb);
    mockRedisService.exists.mockResolvedValueOnce(false);

    const reminded = await service.sendFinalPaymentReminders();
    expect(reminded).toBe(1);
    expect(mockMailService.sendFinalPaymentReminderEmail).toHaveBeenCalledWith(
      'guest@example.com',
      'Guest A',
      'BK-REMIND-1',
      3500000,
      expect.any(Date),
      expect.any(Date),
    );
    expect(mockRedisService.setWithTtl).toHaveBeenCalledWith(
      'final_pay_reminded:40',
      '1',
      expect.any(Number),
    );
  });

  it('should auto-cancel overdue DEPOSITED bookings (< 3 days before departure), release slots & notify user', async () => {
    const overdueDepQb = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([{ id: 41 }]),
    };
    mockBookingRepo.createQueryBuilder.mockReturnValue(overdueDepQb);

    const booking = {
      id: 41,
      bookingCode: 'BK-OVERDUE-70',
      userId: 5,
      tourScheduleId: 10,
      numPeople: 2,
      status: BookingStatus.DEPOSITED,
    } as Booking;
    const schedule = {
      id: 10,
      maxParticipants: 10,
      bookedCount: 10,
      status: TourScheduleStatus.FULL,
      startDate: new Date(Date.now() + 2 * 24 * 3600 * 1000),
    } as TourSchedule;

    mockQb.getOne.mockResolvedValueOnce(booking).mockResolvedValueOnce(schedule);
    mockManager.findOne.mockResolvedValueOnce({
      id: 5,
      email: 'late@example.com',
      fullName: 'Late Guest',
    });

    const cancelled = await service.cancelOverdueDepositedBookings();
    expect(cancelled).toBe(1);
    expect(booking.status).toBe(BookingStatus.CANCELLED);
    expect(schedule.bookedCount).toBe(8);
    expect(schedule.status).toBe(TourScheduleStatus.OPEN);
    expect(mockMailService.sendDepositOverdueCancelledEmail).toHaveBeenCalledWith(
      'late@example.com',
      'Late Guest',
      'BK-OVERDUE-70',
      schedule.startDate,
    );
  });
});
