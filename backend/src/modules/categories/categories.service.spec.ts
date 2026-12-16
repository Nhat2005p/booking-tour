import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RedisService } from '../../common/redis/redis.service';
import { Category, Tour } from '../../database/entities';
import { TOUR_LIST_CACHE_PATTERN } from '../tours/tour-cache.constants';
import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  let service: CategoriesService;

  const mockQueryBuilder = {
    leftJoin: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getRawAndEntities: jest.fn(),
  };

  const mockCategoryRepo = {
    createQueryBuilder: jest.fn(() => mockQueryBuilder),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };

  const mockTourRepo = {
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
        CategoriesService,
        { provide: getRepositoryToken(Category), useValue: mockCategoryRepo },
        { provide: getRepositoryToken(Tour), useValue: mockTourRepo },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
  });

  it('should return categories with numeric tourCount', async () => {
    const now = new Date();
    mockQueryBuilder.getRawAndEntities.mockResolvedValue({
      entities: [
        {
          id: 1,
          name: 'Biển đảo',
          slug: 'bien-dao',
          description: null,
          createdAt: now,
          updatedAt: now,
        },
      ],
      raw: [{ tourCount: '4' }],
    });

    const result = await service.findAllWithTourCount();
    expect(result).toEqual([
      {
        id: 1,
        name: 'Biển đảo',
        slug: 'bien-dao',
        description: null,
        tourCount: 4,
        createdAt: now,
        updatedAt: now,
      },
    ]);
  });

  it('should create category with Vietnamese auto-generated slug', async () => {
    mockCategoryRepo.findOne.mockResolvedValue(null);
    mockCategoryRepo.create.mockImplementation((data) => data);
    mockCategoryRepo.save.mockImplementation(async (data) => ({ id: 1, ...data }));

    const created = await service.create({ name: 'Du lịch Đà Nẵng & Biển Đảo' });
    expect(created.slug).toBe('du-lich-da-nang-bien-dao');
    expect(mockRedisService.delByPattern).toHaveBeenCalledWith(TOUR_LIST_CACHE_PATTERN);
  });

  it('should throw ConflictException when creating duplicate name', async () => {
    mockCategoryRepo.findOne.mockResolvedValueOnce({ id: 2, name: 'Biển đảo' });

    await expect(service.create({ name: 'Biển đảo' })).rejects.toThrow(ConflictException);
  });

  it('should throw BadRequestException when slug cannot be generated', async () => {
    await expect(service.create({ name: '!!!' })).rejects.toThrow(BadRequestException);
  });

  it('should throw NotFoundException when updating missing category', async () => {
    mockCategoryRepo.findOne.mockResolvedValue(null);

    await expect(service.update(999, { name: 'New' })).rejects.toThrow(NotFoundException);
  });

  it('should update category and regenerate slug when name changes', async () => {
    const existing = {
      id: 1,
      name: 'Cũ',
      slug: 'cu',
      description: null,
    };
    mockCategoryRepo.findOne
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    mockCategoryRepo.save.mockImplementation(async (c) => c);

    const updated = await service.update(1, { name: 'Miền Núi' });
    expect(updated.name).toBe('Miền Núi');
    expect(updated.slug).toBe('mien-nui');
    expect(mockRedisService.delByPattern).toHaveBeenCalledWith(TOUR_LIST_CACHE_PATTERN);
  });

  it('should block deletion when category still has tours (QT7)', async () => {
    mockCategoryRepo.findOne.mockResolvedValue({ id: 1, name: 'Biển đảo' });
    mockTourRepo.count.mockResolvedValue(3);

    await expect(service.remove(1)).rejects.toThrow(ConflictException);
    expect(mockCategoryRepo.delete).not.toHaveBeenCalled();
  });

  it('should delete category when no tours reference it', async () => {
    mockCategoryRepo.findOne.mockResolvedValue({ id: 1, name: 'Biển đảo' });
    mockTourRepo.count.mockResolvedValue(0);
    mockCategoryRepo.delete.mockResolvedValue({ affected: 1 });

    const result = await service.remove(1);
    expect(result).toEqual({ deleted: true, id: 1 });
    expect(mockCategoryRepo.delete).toHaveBeenCalledWith(1);
    expect(mockRedisService.delByPattern).toHaveBeenCalledWith(TOUR_LIST_CACHE_PATTERN);
  });
});
