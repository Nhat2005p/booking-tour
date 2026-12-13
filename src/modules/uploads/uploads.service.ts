import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { Repository } from 'typeorm';
import { AttachableType } from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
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
  ) {}

  private async invalidateTourListCache(): Promise<void> {
    try {
      await this.redisService.delByPattern(TOUR_LIST_CACHE_PATTERN);
    } catch (error) {
      this.logger.warn(`Failed to invalidate tour list cache: ${(error as Error).message}`);
    }
  }

  private safeUnlink(filePath: string): void {
    try {
      if (filePath && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Ignore file removal error if file was already removed externally
    }
  }

  private resolveUploadDiskPath(publicUrl: string): string | null {
    const uploadsRoot = path.resolve(process.cwd(), 'public', 'uploads');
    const relativePath = publicUrl.replace(/^\/+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', relativePath);

    if (!fullPath.startsWith(uploadsRoot + path.sep)) {
      return null;
    }
    return fullPath;
  }

  private cleanupUploadedFiles(files: Express.Multer.File[]): void {
    for (const file of files) {
      if (file.path) {
        this.safeUnlink(file.path);
      }
    }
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
      this.cleanupUploadedFiles(files);
      throw new NotFoundException({
        errorCode: 'TOUR_NOT_FOUND',
        message: 'Tour not found',
      });
    }

    const attachments = files.map((file) =>
      this.attachmentRepo.create({
        attachableType: AttachableType.TOUR,
        attachableId: tourId,
        url: `/uploads/tours/${file.filename}`,
        fileName: file.originalname,
        fileType: file.mimetype,
        fileSize: file.size,
      }),
    );

    try {
      const saved = await this.attachmentRepo.save(attachments);
      await this.invalidateTourListCache();
      return saved;
    } catch (error) {
      this.cleanupUploadedFiles(files);
      throw error;
    }
  }

  /**
   * N01: Delete tour image attachment record and synchronize disk file removal.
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

    const diskPath = this.resolveUploadDiskPath(attachment.url);
    if (diskPath) {
      this.safeUnlink(diskPath);
    }

    await this.invalidateTourListCache();

    return {
      deleted: true,
      id: attachmentId,
      tourId,
    };
  }
}
