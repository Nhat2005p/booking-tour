import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AttachableType } from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import { StorageService } from '../../common/storage/storage.service';
import { Attachment, Tour } from '../../database/entities';
import { TOUR_LIST_CACHE_PATTERN } from '../tours/tour-cache.constants';

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);

  constructor(
    @InjectRepository(Attachment)
    private readonly attachmentRepo: Repository<Attachment>,
    @InjectRepository(Tour)
    private readonly tourRepo: Repository<Tour>,
    private readonly redisService: RedisService,
    private readonly storageService: StorageService,
  ) {}

  private async invalidateTourListCache(): Promise<void> {
    try {
      await this.redisService.delByPattern(TOUR_LIST_CACHE_PATTERN);
    } catch (error) {
      this.logger.warn(`Failed to invalidate tour list cache: ${(error as Error).message}`);
    }
  }

  private async cleanupUploadedUrls(urls: string[]): Promise<void> {
    await Promise.all(urls.map((url) => this.storageService.deleteByUrl(url)));
  }

  async listTourImages(tourId: number): Promise<Attachment[]> {
    const tour = await this.tourRepo.findOne({ where: { id: tourId } });
    if (!tour) {
      throw new NotFoundException({
        errorCode: 'TOUR_NOT_FOUND',
        message: 'Tour not found',
      });
    }

    return this.attachmentRepo.find({
      where: {
        attachableType: AttachableType.TOUR,
        attachableId: tourId,
      },
      order: { createdAt: 'ASC' },
    });
  }

  async uploadTourImages(tourId: number, files: Express.Multer.File[]): Promise<Attachment[]> {
    if (!files || files.length === 0) {
      throw new BadRequestException({
        errorCode: 'INVALID_UPLOAD_FILE',
        message: 'At least one image file (jpg, png, webp <= 5MB) is required',
      });
    }

    const tour = await this.tourRepo.findOne({ where: { id: tourId } });
    if (!tour) {
      throw new NotFoundException({
        errorCode: 'TOUR_NOT_FOUND',
        message: 'Tour not found',
      });
    }

    const uploadedUrls: string[] = [];
    try {
      const attachments: Attachment[] = [];
      for (const file of files) {
        const uploaded = await this.storageService.uploadImage('tours', file);
        uploadedUrls.push(uploaded.url);
        attachments.push(
          this.attachmentRepo.create({
            attachableType: AttachableType.TOUR,
            attachableId: tourId,
            url: uploaded.url,
            fileName: file.originalname,
            fileType: file.mimetype,
            fileSize: file.size,
          }),
        );
      }

      const saved = await this.attachmentRepo.save(attachments);
      await this.invalidateTourListCache();
      return saved;
    } catch (error) {
      await this.cleanupUploadedUrls(uploadedUrls);
      throw error;
    }
  }

  /**
   * N01: Delete tour image attachment record and synchronize storage removal (R2 or local disk).
   */
  async deleteTourImage(
    tourId: number,
    attachmentId: string,
  ): Promise<{ deleted: true; id: string; tourId: number }> {
    const attachment = await this.attachmentRepo.findOne({
      where: {
        id: attachmentId,
        attachableType: AttachableType.TOUR,
        attachableId: tourId,
      },
    });

    if (!attachment) {
      throw new NotFoundException({
        errorCode: 'ATTACHMENT_NOT_FOUND',
        message: 'Tour image attachment not found',
      });
    }

    await this.attachmentRepo.remove(attachment);
    await this.storageService.deleteByUrl(attachment.url);
    await this.invalidateTourListCache();

    return {
      deleted: true,
      id: attachmentId,
      tourId,
    };
  }
}
