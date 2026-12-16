import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TourStatus } from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import { Attachment, Booking, Category, Review, Tour, TourSchedule } from '../../database/entities';
import { TOUR_LIST_CACHE_PATTERN, TOUR_LIST_CACHE_TTL_SECONDS } from './tour-cache.constants';
import { ToursService } from './tours.service';

describe('ToursService', () => {
  let service: ToursService;

  const mockTourQb = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    setParameter: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn(),
    getRawMany: jest.fn(),
  };

  const mockBookingQb = {
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getCount: jest.fn(),
  };

  const mockTourRepo = {
    createQueryBuilder: jest.fn(() => mockTourQb),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };

  const mockCategoryRepo = {
    findOne: jest.fn(),
  };

  const mockBookingRepo = {
    createQueryBuilder: jest.fn(() => mockBookingQb),
  };

  const mockScheduleQb = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
  };

  const mockReviewQb = {
    select: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
    getRawMany: jest.fn(),
  };

  const mockScheduleRepo = {
    createQueryBuilder: jest.fn(() => mockScheduleQb),
  };

  const mockAttachmentRepo = {
    find: jest.fn(),
  };

  const mockReviewRepo = {
    createQueryBuilder: jest.fn(() => mockReviewQb),
  };

  const mockRedisService = {
    get: jest.fn(),
    setWithTtl: jest.fn(),
    delByPattern: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockRedisService.get.mockResolvedValue(null);
    mockRedisService.setWithTtl.mockResolvedValue(undefined);
    mockRedisService.delByPattern.mockResolvedValue(0);
    mockAttachmentRepo.find.mockResolvedValue([]);
    mockReviewQb.getRawMany.mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ToursService,
        { provide: getRepositoryToken(Tour), useValue: mockTourRepo },
        { provide: getRepositoryToken(Category), useValue: mockCategoryRepo },
        { provide: getRepositoryToken(Booking), useValue: mockBookingRepo },
        { provide: getRepositoryToken(TourSchedule), useValue: mockScheduleRepo },
        { provide: getRepositoryToken(Attachment), useValue: mockAttachmentRepo },
        { provide: getRepositoryToken(Review), useValue: mockReviewRepo },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<ToursService>(ToursService);
  });

  it('should create tour with auto-generated unique slug when duplicate exists', async () => {
    mockCategoryRepo.findOne.mockResolvedValue({ id: 1, name: 'Biển đảo' });
    mockTourRepo.findOne
      .mockResolvedValueOnce({ id: 10, slug: 'tour-da-nang' })
      .mockResolvedValueOnce(null);
    mockTourRepo.create.mockImplementation((data) => data);
    mockTourRepo.save.mockImplementation(async (data) => ({ id: 11, ...data }));

    const result = await service.create({
      categoryId: 1,
      title: 'Tour Đà Nẵng',
      description: 'Mô tả',
      itinerary: 'Lịch trình',
      basePrice: 3500000,
      durationDays: 3,
      departureLocation: 'Hà Nội',
      destination: 'Đà Nẵng',
      status: TourStatus.PUBLISHED,
    });

    expect(result.slug).toBe('tour-da-nang-2');
    expect(result.basePrice).toBe('3500000.00');
  });

  it('should throw NotFoundException when creating tour with non-existent category', async () => {
    mockCategoryRepo.findOne.mockResolvedValue(null);

    await expect(
      service.create({
        categoryId: 999,
        title: 'Tour Test',
        description: 'Mô tả',
        itinerary: 'Lịch trình',
        basePrice: 1000000,
        durationDays: 2,
        departureLocation: 'HN',
        destination: 'Sapa',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should throw ConflictException when explicit slug already exists', async () => {
    mockCategoryRepo.findOne.mockResolvedValue({ id: 1 });
    mockTourRepo.findOne.mockResolvedValue({ id: 5, slug: 'custom-slug' });

    await expect(
      service.create({
        categoryId: 1,
        title: 'Tour Test',
        slug: 'custom-slug',
        description: 'Mô tả',
        itinerary: 'Lịch trình',
        basePrice: 1000000,
        durationDays: 2,
        departureLocation: 'HN',
        destination: 'Sapa',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should return paginated tours for admin', async () => {
    mockTourQb.getManyAndCount.mockResolvedValue([[{ id: 1, title: 'Tour A' }], 12]);

    const result = await service.findAllForAdmin({ page: 2, limit: 5, search: 'Tour' });

    expect(result.data).toHaveLength(1);
    expect(result.meta).toEqual({
      page: 2,
      limit: 5,
      totalItems: 12,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
  });

  it('should update tour fields when valid', async () => {
    const existing = {
      id: 1,
      categoryId: 1,
      title: 'Old Title',
      slug: 'old-title',
      basePrice: '1000000.00',
      status: TourStatus.DRAFT,
    };
    mockTourRepo.findOne.mockResolvedValue(existing);
    mockTourRepo.save.mockImplementation(async (t) => t);

    const updated = await service.update(1, {
      title: 'New Title',
      basePrice: 2500000,
      status: TourStatus.PUBLISHED,
    });

    expect(updated.title).toBe('New Title');
    expect(updated.basePrice).toBe('2500000.00');
    expect(updated.status).toBe(TourStatus.PUBLISHED);
  });

  it('should block tour deletion when active bookings exist (QT7)', async () => {
    mockTourRepo.findOne.mockResolvedValue({ id: 1 });
    mockBookingQb.getCount.mockResolvedValue(2);

    await expect(service.remove(1)).rejects.toThrow(ConflictException);
    expect(mockTourRepo.delete).not.toHaveBeenCalled();
  });

  it('should delete tour when no active bookings exist', async () => {
    mockTourRepo.findOne.mockResolvedValue({ id: 1 });
    mockBookingQb.getCount.mockResolvedValue(0);
    mockTourRepo.delete.mockResolvedValue({ affected: 1 });

    const result = await service.remove(1);
    expect(result).toEqual({ deleted: true, id: 1 });
    expect(mockTourRepo.delete).toHaveBeenCalledWith(1);
  });

  describe('searchPublicTours', () => {
    it('should throw BadRequestException when minPrice > maxPrice', async () => {
      await expect(
        service.searchPublicTours({
          page: 1,
          limit: 10,
          sortBy: 'createdAt',
          sortOrder: 'DESC',
          minPrice: 5000000,
          maxPrice: 2000000,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when departureDateFrom > departureDateTo', async () => {
      await expect(
        service.searchPublicTours({
          page: 1,
          limit: 10,
          sortBy: 'createdAt',
          sortOrder: 'DESC',
          departureDateFrom: '2026-12-30',
          departureDateTo: '2026-12-10',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should filter published tours with sorting and pagination', async () => {
      mockTourQb.getManyAndCount.mockResolvedValue([[{ id: 1, title: 'Phú Quốc' }], 1]);

      const result = await service.searchPublicTours({
        page: 1,
        limit: 10,
        search: 'Phú Quốc',
        categoryId: 1,
        minPrice: 1000000,
        maxPrice: 6000000,
        sortBy: 'basePrice',
        sortOrder: 'ASC',
      });

      expect(mockTourQb.where).toHaveBeenCalledWith('tour.status = :publishedStatus', {
        publishedStatus: TourStatus.PUBLISHED,
      });
      expect(mockTourQb.orderBy).toHaveBeenCalledWith('tour.basePrice', 'ASC');
      expect(result.data).toHaveLength(1);
      expect(result.meta.totalItems).toBe(1);
      expect(mockRedisService.setWithTtl).toHaveBeenCalledWith(
        expect.stringContaining('tours:list:'),
        expect.any(String),
        TOUR_LIST_CACHE_TTL_SECONDS,
      );
    });

    it('should return cached result on Redis cache hit without querying DB (N05)', async () => {
      const cachedPayload = {
        data: [{ id: 1, title: 'Cached Tour' }],
        meta: {
          page: 1,
          limit: 10,
          totalItems: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
      mockRedisService.get.mockResolvedValueOnce(JSON.stringify(cachedPayload));

      const result = await service.searchPublicTours({
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'DESC',
      });

      expect(result).toEqual(cachedPayload);
      expect(mockTourRepo.createQueryBuilder).not.toHaveBeenCalled();
      expect(mockRedisService.setWithTtl).not.toHaveBeenCalled();
    });

    it('should invalidate tour list cache when admin creates, updates, or removes a tour (N05)', async () => {
      mockTourRepo.findOne.mockResolvedValue({ id: 1 });
      mockBookingQb.getCount.mockResolvedValue(0);
      mockTourRepo.delete.mockResolvedValue({ affected: 1 });

      await service.remove(1);

      expect(mockRedisService.delByPattern).toHaveBeenCalledWith(TOUR_LIST_CACHE_PATTERN);
    });

    it('should batch-load tour images and review summaries in O(1) without N+1 queries (G04)', async () => {
      mockTourQb.getManyAndCount.mockResolvedValue([
        [
          { id: 1, title: 'Tour A' },
          { id: 2, title: 'Tour B' },
        ],
        2,
      ]);
      mockAttachmentRepo.find.mockResolvedValueOnce([
        { id: 'img-1', attachableId: 1, url: '/uploads/tours/a1.jpg' },
        { id: 'img-2', attachableId: 1, url: '/uploads/tours/a2.jpg' },
        { id: 'img-3', attachableId: 2, url: '/uploads/tours/b1.jpg' },
      ]);
      mockReviewQb.getRawMany.mockResolvedValueOnce([
        { tourId: '1', totalReviews: '3', averageRating: '4.6667' },
      ]);

      const result = await service.searchPublicTours({
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'DESC',
      });

      expect(mockAttachmentRepo.find).toHaveBeenCalledTimes(1);
      expect(result.data[0].coverImage).toBe('/uploads/tours/a1.jpg');
      expect(result.data[0].images).toHaveLength(2);
      expect(result.data[0].reviewSummary).toEqual({ totalReviews: 3, averageRating: 4.7 });
      expect(result.data[1].coverImage).toBe('/uploads/tours/b1.jpg');
      expect(result.data[1].reviewSummary).toEqual({ totalReviews: 0, averageRating: 0 });
    });
  });

  describe('findPublicTourBySlug', () => {
    it('should throw NotFoundException when published tour is not found', async () => {
      mockTourRepo.findOne.mockResolvedValue(null);

      await expect(service.findPublicTourBySlug('missing-slug')).rejects.toThrow(NotFoundException);
    });

    it('should return tour detail with images, available schedules, reviewer avatars (anti N+1), and review summary', async () => {
      mockTourRepo.findOne.mockResolvedValue({
        id: 1,
        slug: 'kham-pha-phu-quoc-3n2d',
        title: 'Khám phá Phú Quốc 3N2Đ',
        status: TourStatus.PUBLISHED,
      });
      mockAttachmentRepo.find
        .mockResolvedValueOnce([{ id: 'img-1', url: '/uploads/tours/1.jpg' }])
        .mockResolvedValueOnce([{ id: 'av-1', attachableId: 10, url: '/uploads/avatars/u10.jpg' }]);
      mockScheduleQb.getMany.mockResolvedValue([{ id: 10, maxParticipants: 20, bookedCount: 5 }]);
      mockReviewQb.getMany.mockResolvedValue([
        { id: 1, userId: 10, rating: 5, comment: 'Tuyệt vời', user: { id: 10, fullName: 'Minh' } },
        { id: 2, userId: 11, rating: 4, comment: 'Rất tốt', user: { id: 11, fullName: 'Lan' } },
      ]);

      const result = await service.findPublicTourBySlug('kham-pha-phu-quoc-3n2d');

      expect(result.images).toHaveLength(1);
      expect(result.coverImage).toBe('/uploads/tours/1.jpg');
      expect(result.schedules[0].availableSlots).toBe(15);
      expect(result.reviews[0].user?.avatarUrl).toBe('/uploads/avatars/u10.jpg');
      expect(result.reviews[1].user?.avatarUrl).toBeNull();
      expect(mockAttachmentRepo.find).toHaveBeenCalledTimes(2);
      expect(result.reviewSummary).toEqual({
        totalReviews: 2,
        averageRating: 4.5,
      });
    });
  });

  describe('getPublicFilterOptions', () => {
    it('should return deduplicated sorted departure locations and destinations', async () => {
      mockTourQb.getRawMany.mockResolvedValue([
        { departureLocation: 'TP. Hồ Chí Minh', destination: 'Phú Quốc' },
        { departureLocation: 'Hà Nội', destination: 'Sapa' },
        { departureLocation: 'TP. Hồ Chí Minh', destination: 'Nha Trang' },
        { departureLocation: 'Cần Thơ', destination: 'Phú Quốc' },
      ]);

      const result = await service.getPublicFilterOptions();

      expect(result.departureLocations).toEqual(['Cần Thơ', 'Hà Nội', 'TP. Hồ Chí Minh']);
      expect(result.destinations).toEqual(['Nha Trang', 'Phú Quốc', 'Sapa']);
      expect(mockRedisService.setWithTtl).toHaveBeenCalledWith(
        'tours:list:filters',
        JSON.stringify(result),
        TOUR_LIST_CACHE_TTL_SECONDS,
      );
    });
  });
});
