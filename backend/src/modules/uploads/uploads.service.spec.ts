import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AttachableType } from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import { StorageService } from '../../common/storage/storage.service';
import { Attachment, Tour } from '../../database/entities';
import { TOUR_LIST_CACHE_PATTERN } from '../tours/tour-cache.constants';
import { UploadsService } from './uploads.service';

describe('UploadsService', () => {
  let service: UploadsService;

  const mockAttachmentRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };

  const mockTourRepo = {
    findOne: jest.fn(),
  };

  const mockRedisService = {
    delByPattern: jest.fn(),
  };

  const mockStorageService = {
    uploadImage: jest.fn(),
    deleteByUrl: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockRedisService.delByPattern.mockResolvedValue(0);
    mockStorageService.deleteByUrl.mockResolvedValue(undefined);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadsService,
        { provide: getRepositoryToken(Attachment), useValue: mockAttachmentRepo },
        { provide: getRepositoryToken(Tour), useValue: mockTourRepo },
        { provide: RedisService, useValue: mockRedisService },
        { provide: StorageService, useValue: mockStorageService },
      ],
    }).compile();

    service = module.get<UploadsService>(UploadsService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should throw BadRequestException when no files are uploaded', async () => {
    await expect(service.uploadTourImages(1, [])).rejects.toThrow(BadRequestException);
  });

  it('should throw NotFoundException before uploading when tour does not exist', async () => {
    mockTourRepo.findOne.mockResolvedValue(null);

    const fakeFiles = [
      {
        originalname: 'photo.jpg',
        mimetype: 'image/jpeg',
        size: 1024,
        buffer: Buffer.from('img'),
      } as Express.Multer.File,
    ];

    await expect(service.uploadTourImages(999, fakeFiles)).rejects.toThrow(NotFoundException);
    expect(mockStorageService.uploadImage).not.toHaveBeenCalled();
  });

  it('should upload images via StorageService and save polymorphic Tour attachments', async () => {
    mockTourRepo.findOne.mockResolvedValue({ id: 1 });
    mockStorageService.uploadImage
      .mockResolvedValueOnce({
        url: 'https://cdn.tournow.vn/tours/img1.jpg',
        key: 'tours/img1.jpg',
        provider: 'r2',
      })
      .mockResolvedValueOnce({
        url: 'https://cdn.tournow.vn/tours/img2.webp',
        key: 'tours/img2.webp',
        provider: 'r2',
      });
    mockAttachmentRepo.create.mockImplementation((data) => data);
    mockAttachmentRepo.save.mockImplementation(async (rows) =>
      rows.map((row: Record<string, unknown>, idx: number) => ({ id: `uuid-${idx + 1}`, ...row })),
    );

    const fakeFiles = [
      {
        originalname: 'beach.jpg',
        mimetype: 'image/jpeg',
        size: 2048,
        buffer: Buffer.from('img1'),
      } as Express.Multer.File,
      {
        originalname: 'island.webp',
        mimetype: 'image/webp',
        size: 4096,
        buffer: Buffer.from('img2'),
      } as Express.Multer.File,
    ];

    const saved = await service.uploadTourImages(1, fakeFiles);

    expect(saved).toHaveLength(2);
    expect(saved[0]).toMatchObject({
      attachableType: AttachableType.TOUR,
      attachableId: 1,
      url: 'https://cdn.tournow.vn/tours/img1.jpg',
      fileName: 'beach.jpg',
      fileType: 'image/jpeg',
      fileSize: 2048,
    });
    expect(saved[1].url).toBe('https://cdn.tournow.vn/tours/img2.webp');
    expect(mockRedisService.delByPattern).toHaveBeenCalledWith(TOUR_LIST_CACHE_PATTERN);
  });

  it('should rollback uploaded R2 objects if DB save fails', async () => {
    mockTourRepo.findOne.mockResolvedValue({ id: 1 });
    mockStorageService.uploadImage.mockResolvedValueOnce({
      url: 'https://cdn.tournow.vn/tours/rollback.jpg',
      key: 'tours/rollback.jpg',
      provider: 'r2',
    });
    mockAttachmentRepo.create.mockImplementation((data) => data);
    mockAttachmentRepo.save.mockRejectedValue(new Error('DB write error'));

    const fakeFiles = [
      {
        originalname: 'beach.jpg',
        mimetype: 'image/jpeg',
        size: 2048,
        buffer: Buffer.from('img1'),
      } as Express.Multer.File,
    ];

    await expect(service.uploadTourImages(1, fakeFiles)).rejects.toThrow('DB write error');
    expect(mockStorageService.deleteByUrl).toHaveBeenCalledWith(
      'https://cdn.tournow.vn/tours/rollback.jpg',
    );
  });

  it('should list tour images ordered by createdAt', async () => {
    mockTourRepo.findOne.mockResolvedValue({ id: 1 });
    mockAttachmentRepo.find.mockResolvedValue([{ id: 'uuid-1', url: '/uploads/tours/img1.jpg' }]);

    const result = await service.listTourImages(1);
    expect(result).toHaveLength(1);
    expect(mockAttachmentRepo.find).toHaveBeenCalledWith({
      where: { attachableType: AttachableType.TOUR, attachableId: 1 },
      order: { createdAt: 'ASC' },
    });
  });

  it('should throw NotFoundException when deleting non-existent attachment', async () => {
    mockAttachmentRepo.findOne.mockResolvedValue(null);

    await expect(
      service.deleteTourImage(1, '550e8400-e29b-41d4-a716-446655440000'),
    ).rejects.toThrow(NotFoundException);
  });

  it('should delete DB record and remove file from StorageService synchronously', async () => {
    const attachment = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      attachableType: AttachableType.TOUR,
      attachableId: 1,
      url: 'https://cdn.tournow.vn/tours/img1.jpg',
    };
    mockAttachmentRepo.findOne.mockResolvedValue(attachment);
    mockAttachmentRepo.remove.mockResolvedValue(attachment);

    const result = await service.deleteTourImage(1, attachment.id);

    expect(result).toEqual({ deleted: true, id: attachment.id, tourId: 1 });
    expect(mockAttachmentRepo.remove).toHaveBeenCalledWith(attachment);
    expect(mockStorageService.deleteByUrl).toHaveBeenCalledWith(attachment.url);
    expect(mockRedisService.delByPattern).toHaveBeenCalledWith(TOUR_LIST_CACHE_PATTERN);
  });
});
