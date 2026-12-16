import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BookingStatus, ReviewStatus } from '../../common/constants/enums';
import { PaginationQueryDto } from '../../common/dto';
import { RedisService } from '../../common/redis/redis.service';
import { Booking, Review, Tour } from '../../database/entities';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { TOUR_LIST_CACHE_PATTERN } from '../tours/tour-cache.constants';
import { ReviewsService } from './reviews.service';

describe('ReviewsService', () => {
  let service: ReviewsService;

  const mockBookingQb = {
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };

  const mockReviewListQb = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn(),
  };

  const mockReviewStatsQb = {
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getRawOne: jest.fn(),
  };

  const mockReviewRepo = {
    findOne: jest.fn(),
    create: jest.fn((data: unknown) => data),
    save: jest.fn((entity: unknown) => Promise.resolve(entity)),
    createQueryBuilder: jest.fn(),
  };

  const mockBookingRepo = {
    createQueryBuilder: jest.fn(() => mockBookingQb),
  };

  const mockTourRepo = {
    findOne: jest.fn(),
  };

  const mockRedisService = {
    delByPattern: jest.fn().mockResolvedValue(1),
  };

  const mockNotificationsGateway = {
    notifyAdmins: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewsService,
        { provide: getRepositoryToken(Review), useValue: mockReviewRepo },
        { provide: getRepositoryToken(Booking), useValue: mockBookingRepo },
        { provide: getRepositoryToken(Tour), useValue: mockTourRepo },
        { provide: RedisService, useValue: mockRedisService },
        { provide: NotificationsGateway, useValue: mockNotificationsGateway },
      ],
    }).compile();

    service = module.get<ReviewsService>(ReviewsService);
  });

  describe('createReview (U12 / QT6)', () => {
    it('should throw NotFoundException when tour does not exist', async () => {
      mockTourRepo.findOne.mockResolvedValue(null);

      await expect(
        service.createReview(1, 999, { rating: 5, comment: 'Great tour!' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when user already reviewed the tour', async () => {
      mockTourRepo.findOne.mockResolvedValue({ id: 10 });
      mockReviewRepo.findOne.mockResolvedValue({ id: 1, userId: 1, tourId: 10 });

      await expect(
        service.createReview(1, 10, { rating: 5, comment: 'Second review' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ForbiddenException when user has no COMPLETED booking for this tour', async () => {
      mockTourRepo.findOne.mockResolvedValue({ id: 10 });
      mockReviewRepo.findOne.mockResolvedValue(null);
      mockBookingQb.getOne.mockResolvedValue(null);

      await expect(
        service.createReview(1, 10, { rating: 4, comment: 'Not completed yet' }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockBookingQb.andWhere).toHaveBeenCalledWith('booking.status = :completedStatus', {
        completedStatus: BookingStatus.COMPLETED,
      });
    });

    it('should create review with default PENDING status when user has COMPLETED booking', async () => {
      mockTourRepo.findOne.mockResolvedValue({ id: 10 });
      mockReviewRepo.findOne.mockResolvedValue(null);
      mockBookingQb.getOne.mockResolvedValue({ id: 55, status: BookingStatus.COMPLETED });

      const result = await service.createReview(1, 10, {
        rating: 5,
        comment: 'Amazing experience!',
      });

      expect(mockReviewRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 1,
          tourId: 10,
          bookingId: 55,
          rating: 5,
          comment: 'Amazing experience!',
          status: ReviewStatus.PENDING,
        }),
      );
      expect(result.status).toBe(ReviewStatus.PENDING);
      expect(mockNotificationsGateway.notifyAdmins).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'REVIEW_CREATED',
          bookingId: 55,
        }),
      );
    });

    it('should filter by bookingId when dto.bookingId is provided', async () => {
      mockTourRepo.findOne.mockResolvedValue({ id: 10 });
      mockReviewRepo.findOne.mockResolvedValue(null);
      mockBookingQb.getOne.mockResolvedValue({ id: 77, status: BookingStatus.COMPLETED });

      const result = await service.createReview(1, 10, {
        bookingId: 77,
        rating: 4,
        comment: 'Good trip',
      });

      expect(mockBookingQb.andWhere).toHaveBeenCalledWith('booking.id = :bookingId', {
        bookingId: 77,
      });
      expect(result.bookingId).toBe(77);
    });
  });

  describe('getApprovedReviewsByTour', () => {
    it('should throw NotFoundException if tour does not exist', async () => {
      mockTourRepo.findOne.mockResolvedValue(null);

      await expect(service.getApprovedReviewsByTour(999, new PaginationQueryDto())).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return only APPROVED reviews and compute averageRating from APPROVED rows only', async () => {
      mockTourRepo.findOne.mockResolvedValue({ id: 10 });
      mockReviewRepo.createQueryBuilder
        .mockReturnValueOnce(mockReviewListQb)
        .mockReturnValueOnce(mockReviewStatsQb);
      mockReviewListQb.getManyAndCount.mockResolvedValue([
        [{ id: 1, rating: 5, comment: 'Great', status: ReviewStatus.APPROVED }],
        2,
      ]);
      mockReviewStatsQb.getRawOne.mockResolvedValue({ avgRating: '4.5000' });

      const query = Object.assign(new PaginationQueryDto(), { page: 1, limit: 1 });
      const result = await service.getApprovedReviewsByTour(10, query);

      expect(mockReviewListQb.andWhere).toHaveBeenCalledWith('review.status = :status', {
        status: ReviewStatus.APPROVED,
      });
      expect(mockReviewStatsQb.andWhere).toHaveBeenCalledWith('review.status = :status', {
        status: ReviewStatus.APPROVED,
      });
      expect(result.summary).toEqual({
        tourId: 10,
        averageRating: 4.5,
        approvedCount: 2,
      });
      expect(result.meta.totalItems).toBe(2);
    });
  });

  describe('findAllForAdmin & moderateReview (A12)', () => {
    it('should filter admin review list by status and tourId', async () => {
      mockReviewRepo.createQueryBuilder.mockReturnValue(mockReviewListQb);
      mockReviewListQb.getManyAndCount.mockResolvedValue([[], 0]);

      const query = Object.assign(new PaginationQueryDto(), {
        page: 1,
        limit: 10,
        status: ReviewStatus.PENDING,
        tourId: 10,
      });
      const result = await service.findAllForAdmin(query);

      expect(mockReviewListQb.andWhere).toHaveBeenCalledWith('review.status = :status', {
        status: ReviewStatus.PENDING,
      });
      expect(mockReviewListQb.andWhere).toHaveBeenCalledWith('review.tourId = :tourId', {
        tourId: 10,
      });
      expect(result.data).toEqual([]);
    });

    it('should throw NotFoundException when moderating a non-existent review', async () => {
      mockReviewRepo.findOne.mockResolvedValue(null);

      await expect(service.moderateReview(999, { status: ReviewStatus.APPROVED })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should update review status to APPROVED or HIDDEN', async () => {
      mockReviewRepo.findOne.mockResolvedValue({
        id: 7,
        status: ReviewStatus.PENDING,
      });

      const result = await service.moderateReview(7, { status: ReviewStatus.HIDDEN });

      expect(result.status).toBe(ReviewStatus.HIDDEN);
      expect(mockReviewRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 7, status: ReviewStatus.HIDDEN }),
      );
      expect(mockRedisService.delByPattern).toHaveBeenCalledWith(TOUR_LIST_CACHE_PATTERN);
    });

    it('should not fail moderation when Redis cache invalidation throws', async () => {
      mockReviewRepo.findOne.mockResolvedValue({
        id: 8,
        status: ReviewStatus.PENDING,
      });
      mockRedisService.delByPattern.mockRejectedValueOnce(new Error('Redis down'));

      const result = await service.moderateReview(8, { status: ReviewStatus.APPROVED });
      expect(result.status).toBe(ReviewStatus.APPROVED);
    });
  });
});
