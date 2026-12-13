import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TourScheduleStatus } from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import { Booking, Tour, TourSchedule } from '../../database/entities';
import { TOUR_LIST_CACHE_PATTERN } from '../tours/tour-cache.constants';
import { SchedulesService } from './schedules.service';

describe('SchedulesService', () => {
  let service: SchedulesService;

  const mockScheduleQb = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn(),
  };

  const mockScheduleRepo = {
    createQueryBuilder: jest.fn(() => mockScheduleQb),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };

  const mockTourRepo = {
    findOne: jest.fn(),
  };

  const mockBookingRepo = {
    count: jest.fn(),
  };

  const mockRedisService = {
    delByPattern: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockRedisService.delByPattern.mockResolvedValue(0);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SchedulesService,
        { provide: getRepositoryToken(TourSchedule), useValue: mockScheduleRepo },
        { provide: getRepositoryToken(Tour), useValue: mockTourRepo },
        { provide: getRepositoryToken(Booking), useValue: mockBookingRepo },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<SchedulesService>(SchedulesService);
  });

  it('should create schedule and return availableSlots', async () => {
    mockTourRepo.findOne.mockResolvedValue({ id: 1 });
    mockScheduleRepo.create.mockImplementation((data) => data);
    mockScheduleRepo.save.mockImplementation(async (data) => ({ id: 10, ...data }));

    const result = await service.create({
      tourId: 1,
      startDate: '2026-12-20T07:00:00.000Z',
      endDate: '2026-12-22T18:00:00.000Z',
      price: 4500000,
      maxParticipants: 20,
    });

    expect(result.price).toBe('4500000.00');
    expect(result.availableSlots).toBe(20);
    expect(result.status).toBe(TourScheduleStatus.OPEN);
  });

  it('should throw NotFoundException when tour does not exist', async () => {
    mockTourRepo.findOne.mockResolvedValue(null);

    await expect(
      service.create({
        tourId: 999,
        startDate: '2026-12-20T07:00:00.000Z',
        endDate: '2026-12-22T18:00:00.000Z',
        price: 1000000,
        maxParticipants: 10,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should throw BadRequestException when endDate <= startDate', async () => {
    mockTourRepo.findOne.mockResolvedValue({ id: 1 });

    await expect(
      service.create({
        tourId: 1,
        startDate: '2026-12-22T07:00:00.000Z',
        endDate: '2026-12-20T18:00:00.000Z',
        price: 1000000,
        maxParticipants: 10,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject updating maxParticipants below bookedCount', async () => {
    mockScheduleRepo.findOne.mockResolvedValue({
      id: 1,
      startDate: new Date('2026-12-20T07:00:00.000Z'),
      endDate: new Date('2026-12-22T18:00:00.000Z'),
      maxParticipants: 20,
      bookedCount: 12,
      price: '4500000.00',
      status: TourScheduleStatus.OPEN,
    });

    await expect(service.update(1, { maxParticipants: 10 })).rejects.toThrow(BadRequestException);
  });

  it('should block schedule deletion when active bookings exist (QT7)', async () => {
    mockScheduleRepo.findOne.mockResolvedValue({ id: 1 });
    mockBookingRepo.count.mockResolvedValue(2);

    await expect(service.remove(1)).rejects.toThrow(ConflictException);
    expect(mockScheduleRepo.delete).not.toHaveBeenCalled();
  });

  it('should delete schedule when no active bookings exist', async () => {
    mockScheduleRepo.findOne.mockResolvedValue({ id: 1 });
    mockBookingRepo.count.mockResolvedValue(0);
    mockScheduleRepo.delete.mockResolvedValue({ affected: 1 });

    const result = await service.remove(1);
    expect(result).toEqual({ deleted: true, id: 1 });
    expect(mockScheduleRepo.delete).toHaveBeenCalledWith(1);
    expect(mockRedisService.delByPattern).toHaveBeenCalledWith(TOUR_LIST_CACHE_PATTERN);
  });
});
