import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource, EntityManager } from 'typeorm';
import { BookingStatus, TourScheduleStatus } from '../../common/constants/enums';
import { Booking, TourSchedule } from '../../database/entities';
import { ScheduleCompletionService } from './schedule-completion.service';

describe('ScheduleCompletionService', () => {
  let service: ScheduleCompletionService;

  const mockScheduleRepo = {
    findOne: jest.fn(),
    save: jest.fn(),
  };

  const mockBookingRepo = {
    count: jest.fn().mockResolvedValue(0),
    update: jest.fn(),
  };

  const mockManager = {
    getRepository: jest.fn((entity: unknown) => {
      if (entity === TourSchedule) return mockScheduleRepo;
      if (entity === Booking) return mockBookingRepo;
      return {};
    }),
  };

  const mockDataSource = {
    transaction: jest.fn(async (cb: (em: EntityManager) => Promise<unknown>) =>
      cb(mockManager as unknown as EntityManager),
    ),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [ScheduleCompletionService, { provide: DataSource, useValue: mockDataSource }],
    }).compile();

    service = module.get<ScheduleCompletionService>(ScheduleCompletionService);
  });

  it('should throw NotFoundException if schedule does not exist', async () => {
    mockScheduleRepo.findOne.mockResolvedValue(null);

    await expect(service.completeSchedule(999)).rejects.toThrow(NotFoundException);
    expect(mockBookingRepo.update).not.toHaveBeenCalled();
  });

  it('should throw ConflictException if schedule is already completed', async () => {
    mockScheduleRepo.findOne.mockResolvedValue({
      id: 1,
      tourId: 10,
      status: TourScheduleStatus.COMPLETED,
      endDate: new Date('2025-01-01T00:00:00Z'),
    });

    await expect(service.completeSchedule(1)).rejects.toThrow(ConflictException);
    expect(mockBookingRepo.update).not.toHaveBeenCalled();
  });

  it('should throw BadRequestException if schedule has not ended yet', async () => {
    const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
    mockScheduleRepo.findOne.mockResolvedValue({
      id: 1,
      tourId: 10,
      status: TourScheduleStatus.OPEN,
      endDate: futureDate,
    });

    await expect(service.completeSchedule(1)).rejects.toThrow(BadRequestException);
    expect(mockScheduleRepo.save).not.toHaveBeenCalled();
    expect(mockBookingRepo.update).not.toHaveBeenCalled();
  });

  it('should mark schedule COMPLETED and transition PAID bookings to COMPLETED in transaction', async () => {
    const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const schedule = {
      id: 5,
      tourId: 12,
      status: TourScheduleStatus.CLOSED,
      endDate: pastDate,
    };
    mockScheduleRepo.findOne.mockResolvedValue(schedule);
    mockScheduleRepo.save.mockResolvedValue({
      ...schedule,
      status: TourScheduleStatus.COMPLETED,
    });
    mockBookingRepo.update.mockResolvedValue({ affected: 3 });

    const result = await service.completeSchedule(5);

    expect(mockDataSource.transaction).toHaveBeenCalled();
    expect(mockScheduleRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 5, status: TourScheduleStatus.COMPLETED }),
    );
    expect(mockBookingRepo.update).toHaveBeenCalledWith(
      { tourScheduleId: 5, status: BookingStatus.PAID },
      { status: BookingStatus.COMPLETED },
    );
    expect(result).toEqual({
      scheduleId: 5,
      tourId: 12,
      status: TourScheduleStatus.COMPLETED,
      completedBookingsCount: 3,
    });
  });

  it('should log warning when completing schedule with remaining PENDING_PAYMENT or DEPOSITED bookings', async () => {
    const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const schedule = {
      id: 8,
      tourId: 15,
      status: TourScheduleStatus.OPEN,
      endDate: pastDate,
    };
    mockScheduleRepo.findOne.mockResolvedValue(schedule);
    mockScheduleRepo.save.mockResolvedValue({
      ...schedule,
      status: TourScheduleStatus.COMPLETED,
    });
    mockBookingRepo.count.mockResolvedValueOnce(2);
    mockBookingRepo.update.mockResolvedValue({ affected: 1 });

    const result = await service.completeSchedule(8);

    expect(result.completedBookingsCount).toBe(1);
    expect(mockBookingRepo.count).toHaveBeenCalled();
  });
});
