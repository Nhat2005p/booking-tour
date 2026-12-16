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

    const futureStart = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const futureEnd = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString();

    const result = await service.create({
      tourId: 1,
      startDate: futureStart,
      endDate: futureEnd,
      price: 4500000,
      maxParticipants: 20,
    });

    expect(result.price).toBe('4500000.00');
    expect(result.availableSlots).toBe(20);
    expect(result.status).toBe(TourScheduleStatus.OPEN);
  });

  it('should reject creating schedule with startDate in the past', async () => {
    mockTourRepo.findOne.mockResolvedValue({ id: 1 });

    await expect(
      service.create({
        tourId: 1,
        startDate: '2020-01-01T07:00:00.000Z',
        endDate: '2020-01-04T18:00:00.000Z',
        price: 1000000,
        maxParticipants: 10,
      }),
    ).rejects.toThrow(BadRequestException);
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

  it('should throw NotFoundException when removing non-existent schedule', async () => {
    mockScheduleRepo.findOne.mockResolvedValue(null);
    await expect(service.remove(999)).rejects.toThrow(NotFoundException);
  });

  it('should list schedules for admin with tourId and status filters', async () => {
    mockScheduleQb.getManyAndCount.mockResolvedValue([
      [{ id: 1, tourId: 2, maxParticipants: 20, bookedCount: 5, status: TourScheduleStatus.OPEN }],
      1,
    ]);

    const res = await service.findAllForAdmin({
      page: 1,
      limit: 10,
      tourId: 2,
      status: TourScheduleStatus.OPEN,
    });

    expect(mockScheduleQb.andWhere).toHaveBeenCalledWith('schedule.tourId = :tourId', {
      tourId: 2,
    });
    expect(mockScheduleQb.andWhere).toHaveBeenCalledWith('schedule.status = :status', {
      status: TourScheduleStatus.OPEN,
    });
    expect(res.data[0].availableSlots).toBe(15);
    expect(res.meta.totalItems).toBe(1);
  });

  it('should return one schedule for admin or throw NotFoundException', async () => {
    mockScheduleRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.findOneForAdmin(999)).rejects.toThrow(NotFoundException);

    mockScheduleRepo.findOne.mockResolvedValueOnce({
      id: 3,
      maxParticipants: 10,
      bookedCount: 4,
    });
    const res = await service.findOneForAdmin(3);
    expect(res.availableSlots).toBe(6);
  });

  it('should update schedule fields and invalidate cache', async () => {
    mockScheduleRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.update(999, { price: 2000000 })).rejects.toThrow(NotFoundException);

    const existing = {
      id: 1,
      startDate: new Date('2026-12-20T07:00:00.000Z'),
      endDate: new Date('2026-12-22T18:00:00.000Z'),
      maxParticipants: 20,
      bookedCount: 5,
      price: '4500000.00',
      status: TourScheduleStatus.OPEN,
    };
    mockScheduleRepo.findOne.mockResolvedValueOnce(existing);
    mockScheduleRepo.save.mockImplementation(async (s) => s);

    const updated = await service.update(1, {
      price: 5000000,
      maxParticipants: 25,
      status: TourScheduleStatus.CLOSED,
    });

    expect(updated.price).toBe('5000000.00');
    expect(updated.availableSlots).toBe(20);
    expect(updated.status).toBe(TourScheduleStatus.CLOSED);
    expect(mockRedisService.delByPattern).toHaveBeenCalledWith(TOUR_LIST_CACHE_PATTERN);
  });

  it('should reopen FULL schedule to OPEN when maxParticipants increases above bookedCount', async () => {
    const existing = {
      id: 2,
      startDate: new Date('2026-12-20T07:00:00.000Z'),
      endDate: new Date('2026-12-22T18:00:00.000Z'),
      maxParticipants: 10,
      bookedCount: 10,
      price: '3500000.00',
      status: TourScheduleStatus.FULL,
    };
    mockScheduleRepo.findOne.mockResolvedValueOnce(existing);
    mockScheduleRepo.save.mockImplementation(async (s) => s);

    const updated = await service.update(2, { maxParticipants: 15 });

    expect(updated.status).toBe(TourScheduleStatus.OPEN);
    expect(updated.availableSlots).toBe(5);
  });

  it('should filter admin schedules by search keyword and date range and reject invalid range', async () => {
    await expect(
      service.findAllForAdmin({
        page: 1,
        limit: 10,
        fromDate: '2026-12-31',
        toDate: '2026-12-01',
      }),
    ).rejects.toThrow(BadRequestException);

    mockScheduleQb.getManyAndCount.mockResolvedValue([[], 0]);
    await service.findAllForAdmin({
      page: 1,
      limit: 10,
      search: 'Phú Quốc',
      fromDate: '2026-12-01',
      toDate: '2026-12-31',
    });

    expect(mockScheduleQb.andWhere).toHaveBeenCalledWith(
      '(tour.title LIKE :keyword OR tour.destination LIKE :keyword)',
      { keyword: '%Phú Quốc%' },
    );
  });
});
