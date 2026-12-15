import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TourStatus } from '../../common/constants/enums';
import { Tour, UserFavorite } from '../../database/entities';
import { FavoritesService } from './favorites.service';

describe('FavoritesService', () => {
  let service: FavoritesService;

  const mockInsertQb = {
    insert: jest.fn().mockReturnThis(),
    into: jest.fn().mockReturnThis(),
    values: jest.fn().mockReturnThis(),
    orIgnore: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({ identifiers: [] }),
  };

  const mockListQb = {
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn(),
  };

  const mockFavoriteRepo = {
    findOne: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockTourRepo = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FavoritesService,
        { provide: getRepositoryToken(UserFavorite), useValue: mockFavoriteRepo },
        { provide: getRepositoryToken(Tour), useValue: mockTourRepo },
      ],
    }).compile();

    service = module.get<FavoritesService>(FavoritesService);
  });

  describe('toggleFavorite', () => {
    it('should throw NotFoundException when tour does not exist', async () => {
      mockTourRepo.findOne.mockResolvedValue(null);

      await expect(service.toggleFavorite(1, 999)).rejects.toThrow(NotFoundException);
      expect(mockFavoriteRepo.findOne).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when trying to favorite a DRAFT tour', async () => {
      mockTourRepo.findOne.mockResolvedValue({ id: 10, status: TourStatus.DRAFT });
      mockFavoriteRepo.findOne.mockResolvedValue(null);

      await expect(service.toggleFavorite(1, 10)).rejects.toThrow(BadRequestException);
    });

    it('should add favorite using orIgnore when not yet favorited', async () => {
      mockTourRepo.findOne.mockResolvedValue({ id: 10, status: TourStatus.PUBLISHED });
      mockFavoriteRepo.findOne.mockResolvedValue(null);
      mockFavoriteRepo.createQueryBuilder.mockReturnValue(mockInsertQb);
      mockFavoriteRepo.count.mockResolvedValue(1);

      const result = await service.toggleFavorite(1, 10);

      expect(mockInsertQb.orIgnore).toHaveBeenCalled();
      expect(mockInsertQb.execute).toHaveBeenCalled();
      expect(result).toEqual({ tourId: 10, favorited: true, favoritesCount: 1 });
    });

    it('should remove favorite when already favorited', async () => {
      mockTourRepo.findOne.mockResolvedValue({ id: 10, status: TourStatus.PUBLISHED });
      mockFavoriteRepo.findOne.mockResolvedValue({ userId: 1, tourId: 10 });
      mockFavoriteRepo.delete.mockResolvedValue({ affected: 1 });
      mockFavoriteRepo.count.mockResolvedValue(0);

      const result = await service.toggleFavorite(1, 10);

      expect(mockFavoriteRepo.delete).toHaveBeenCalledWith({ userId: 1, tourId: 10 });
      expect(result).toEqual({ tourId: 10, favorited: false, favoritesCount: 0 });
    });
  });

  describe('getMyFavorites', () => {
    it('should return paginated favorites with tour details and meta', async () => {
      const createdAt = new Date('2026-12-01T00:00:00Z');
      mockFavoriteRepo.createQueryBuilder.mockReturnValue(mockListQb);
      mockListQb.getManyAndCount.mockResolvedValue([
        [
          {
            userId: 1,
            tourId: 10,
            createdAt,
            tour: { id: 10, title: 'Ha Long Bay', slug: 'ha-long-bay' },
          },
        ],
        3,
      ]);

      const result = await service.getMyFavorites(1, { page: 2, limit: 1 });

      expect(mockListQb.where).toHaveBeenCalledWith('favorite.userId = :userId', { userId: 1 });
      expect(mockListQb.skip).toHaveBeenCalledWith(1);
      expect(mockListQb.take).toHaveBeenCalledWith(1);
      expect(result).toEqual({
        data: [
          {
            tourId: 10,
            favoritedAt: createdAt,
            tour: { id: 10, title: 'Ha Long Bay', slug: 'ha-long-bay' },
          },
        ],
        meta: {
          page: 2,
          limit: 1,
          totalItems: 3,
          totalPages: 3,
          hasNextPage: true,
          hasPreviousPage: true,
        },
      });
    });

    it('should return empty data and zero totalPages when user has no favorites', async () => {
      mockFavoriteRepo.createQueryBuilder.mockReturnValue(mockListQb);
      mockListQb.getManyAndCount.mockResolvedValue([[], 0]);

      const result = await service.getMyFavorites(1, {});

      expect(result).toEqual({
        data: [],
        meta: {
          page: 1,
          limit: 10,
          totalItems: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });
    });
  });
});
