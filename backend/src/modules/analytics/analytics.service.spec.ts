import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TourScheduleStatus } from '../../common/constants/enums';
import { Booking, Payment, Review, TourSchedule, User } from '../../database/entities';
import { AnalyticsService } from './analytics.service';

function createMockQb(overrides: Partial<Record<string, jest.Mock>> = {}) {
  return {
    innerJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    setParameters: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getRawOne: jest.fn(),
    getRawMany: jest.fn(),
    ...overrides,
  };
}

describe('AnalyticsService', () => {
  let service: AnalyticsService;

  const mockPaymentRepo = { createQueryBuilder: jest.fn(), count: jest.fn() };
  const mockBookingRepo = { createQueryBuilder: jest.fn() };
  const mockScheduleRepo = { createQueryBuilder: jest.fn() };
  const mockReviewRepo = { count: jest.fn() };
  const mockUserRepo = { count: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        { provide: getRepositoryToken(Payment), useValue: mockPaymentRepo },
        { provide: getRepositoryToken(Booking), useValue: mockBookingRepo },
        { provide: getRepositoryToken(TourSchedule), useValue: mockScheduleRepo },
        { provide: getRepositoryToken(Review), useValue: mockReviewRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
  });

  describe('getRevenueAnalytics', () => {
    it('should throw BadRequestException when fromDate is after toDate', async () => {
      await expect(
        service.getRevenueAnalytics({ fromDate: '2026-12-31', toDate: '2026-01-01' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should aggregate net revenue (PAID - REFUNDED) by summary, month, and category', async () => {
      const summaryQb = createMockQb({
        getRawOne: jest.fn().mockResolvedValue({
          grossPaid: '15000000.00',
          totalRefunded: '2400000.00',
          paidCount: '4',
          refundedCount: '1',
        }),
      });
      const monthQb = createMockQb({
        getRawMany: jest.fn().mockResolvedValue([
          { month: '2026-11', grossPaid: '5000000.00', totalRefunded: '0.00' },
          { month: '2026-12', grossPaid: '10000000.00', totalRefunded: '2400000.00' },
        ]),
      });
      const categoryQb = createMockQb({
        getRawMany: jest.fn().mockResolvedValue([
          {
            categoryId: '1',
            categoryName: 'Tour Biển Đảo',
            grossPaid: '10000000.00',
            totalRefunded: '2400000.00',
          },
          {
            categoryId: '2',
            categoryName: 'Tour Núi',
            grossPaid: '5000000.00',
            totalRefunded: '0.00',
          },
        ]),
      });

      mockPaymentRepo.createQueryBuilder
        .mockReturnValueOnce(summaryQb)
        .mockReturnValueOnce(monthQb)
        .mockReturnValueOnce(categoryQb);

      const result = await service.getRevenueAnalytics({ year: 2026 });

      expect(result.summary).toEqual({
        grossPaid: 15000000,
        totalRefunded: 2400000,
        netRevenue: 12600000,
        paidTransactionsCount: 4,
        refundedTransactionsCount: 1,
      });
      expect(result.byMonth).toEqual([
        { month: '2026-11', grossPaid: 5000000, totalRefunded: 0, netRevenue: 5000000 },
        { month: '2026-12', grossPaid: 10000000, totalRefunded: 2400000, netRevenue: 7600000 },
      ]);
      expect(result.byCategory[0]).toEqual({
        categoryId: 1,
        categoryName: 'Tour Biển Đảo',
        grossPaid: 10000000,
        totalRefunded: 2400000,
        netRevenue: 7600000,
      });
    });
  });

  describe('getDepositReceivables', () => {
    it('should return summary and per-tour 70% remaining receivables for DEPOSITED bookings', async () => {
      const summaryQb = createMockQb({
        getRawOne: jest.fn().mockResolvedValue({
          depositedBookingsCount: '2',
          totalOrderAmount: '10000000.00',
          totalDepositedAmount: '3000000.00',
          totalRemainingAmount: '7000000.00',
        }),
      });
      const byTourQb = createMockQb({
        getRawMany: jest.fn().mockResolvedValue([
          {
            tourId: '3',
            tourTitle: 'Đà Nẵng 4N3Đ',
            bookingsCount: '2',
            paidAmount: '3000000.00',
            remainingAmount: '7000000.00',
          },
        ]),
      });

      mockBookingRepo.createQueryBuilder
        .mockReturnValueOnce(summaryQb)
        .mockReturnValueOnce(byTourQb);

      const result = await service.getDepositReceivables();

      expect(result.summary).toEqual({
        depositedBookingsCount: 2,
        totalOrderAmount: 10000000,
        totalDepositedAmount: 3000000,
        totalRemainingAmount: 7000000,
      });
      expect(result.byTour).toHaveLength(1);
      expect(result.byTour[0].remainingAmount).toBe(7000000);
    });
  });

  describe('getOccupancyAnalytics', () => {
    it('should compute occupancyRate and overallOccupancyRate across schedules', async () => {
      const scheduleQb = createMockQb({
        getRawMany: jest.fn().mockResolvedValue([
          {
            scheduleId: '1',
            tourId: '10',
            tourTitle: 'Phú Quốc 3N2Đ',
            startDate: new Date('2026-12-20T00:00:00Z'),
            endDate: new Date('2026-12-22T00:00:00Z'),
            status: TourScheduleStatus.OPEN,
            bookedCount: '15',
            maxParticipants: '20',
          },
          {
            scheduleId: '2',
            tourId: '10',
            tourTitle: 'Phú Quốc 3N2Đ',
            startDate: new Date('2026-12-25T00:00:00Z'),
            endDate: new Date('2026-12-27T00:00:00Z'),
            status: TourScheduleStatus.FULL,
            bookedCount: '20',
            maxParticipants: '20',
          },
        ]),
      });

      mockScheduleRepo.createQueryBuilder.mockReturnValue(scheduleQb);

      const result = await service.getOccupancyAnalytics({ tourId: 10 });

      expect(scheduleQb.andWhere).toHaveBeenCalledWith('schedule.tourId = :tourId', { tourId: 10 });
      expect(result.summary).toEqual({
        totalSchedules: 2,
        totalBooked: 35,
        totalCapacity: 40,
        overallOccupancyRate: 87.5,
      });
      expect(result.schedules[0].occupancyRate).toBe(75);
      expect(result.schedules[0].availableSlots).toBe(5);
      expect(result.schedules[1].occupancyRate).toBe(100);
      expect(result.schedules[1].availableSlots).toBe(0);
    });

    it('should return 0 overallOccupancyRate when there are no schedules', async () => {
      const scheduleQb = createMockQb({
        getRawMany: jest.fn().mockResolvedValue([]),
      });
      mockScheduleRepo.createQueryBuilder.mockReturnValue(scheduleQb);

      const result = await service.getOccupancyAnalytics({});

      expect(result.summary).toEqual({
        totalSchedules: 0,
        totalBooked: 0,
        totalCapacity: 0,
        overallOccupancyRate: 0,
      });
      expect(result.schedules).toEqual([]);
    });
  });

  describe('getOverviewKpis', () => {
    it('should return SQL counts for pending payments, refunds, reviews and active customers', async () => {
      mockPaymentRepo.count.mockResolvedValueOnce(4).mockResolvedValueOnce(2);
      mockReviewRepo.count.mockResolvedValueOnce(3);
      mockUserRepo.count.mockResolvedValueOnce(15);

      const result = await service.getOverviewKpis();

      expect(result).toEqual({
        pendingPaymentsCount: 4,
        pendingRefundsCount: 2,
        pendingReviewsCount: 3,
        activeCustomersCount: 15,
      });
      expect(mockPaymentRepo.count).toHaveBeenCalledTimes(2);
      expect(mockReviewRepo.count).toHaveBeenCalledTimes(1);
      expect(mockUserRepo.count).toHaveBeenCalledTimes(1);
    });
  });
});
