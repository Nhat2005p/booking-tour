import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

export type StorageFolder = 'tours' | 'avatars';

export interface UploadedObjectResult {
  url: string;
  key: string;
  provider: 'r2' | 'local';
}

export interface DetectedImageSignature {
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: '.jpg' | '.png' | '.webp';
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3Client: S3Client | null = null;
  private readonly bucketName: string = '';
  private readonly publicUrl: string = '';

  constructor(private readonly configService: ConfigService) {
    const accountId = this.cleanEnv('R2_ACCOUNT_ID');
    const explicitEndpoint = this.cleanEnv('R2_ENDPOINT');
    const accessKeyId = this.cleanEnv('R2_ACCESS_KEY_ID');
    const secretAccessKey = this.cleanEnv('R2_SECRET_ACCESS_KEY');
    const bucketName = this.cleanEnv('R2_BUCKET_NAME');
    const publicUrl = this.cleanEnv('R2_PUBLIC_URL').replace(/\/+$/, '');

    const endpoint =
      explicitEndpoint || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

    if (endpoint && accessKeyId && secretAccessKey && bucketName && publicUrl) {
      this.bucketName = bucketName;
      this.publicUrl = publicUrl;
      this.s3Client = new S3Client({
        region: 'auto',
        endpoint,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
      this.logger.log(`Cloudflare R2 storage enabled (bucket="${bucketName}")`);
    } else {
      this.logger.log('Cloudflare R2 env not configured — using local disk storage fallback');
    }
  }

  private cleanEnv(key: string): string {
    const raw = (this.configService.get<string>(key, '') || '').trim();
    if (!raw || raw.startsWith('your_')) {
      return '';
    }
    return raw;
  }

  isR2Enabled(): boolean {
    return this.s3Client !== null;
  }

  detectImageSignature(buffer: Buffer): DetectedImageSignature | null {
    if (!buffer || buffer.length < 3) {
      return null;
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { mime: 'image/jpeg', ext: '.jpg' };
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return { mime: 'image/png', ext: '.png' };
    }

    // WEBP: "RIFF" + 4 bytes size + "WEBP"
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { mime: 'image/webp', ext: '.webp' };
    }

    return null;
  }

  private resolveLocalDiskPath(publicUrl: string): string | null {
    const uploadsRoot = path.resolve(process.cwd(), 'public', 'uploads');
    const relativePath = publicUrl.replace(/^\/+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', relativePath);

    if (!fullPath.startsWith(uploadsRoot + path.sep)) {
      return null;
    }
    return fullPath;
  }

  async uploadImage(
    folder: StorageFolder,
    file: Express.Multer.File,
  ): Promise<UploadedObjectResult> {
    const buffer =
      file.buffer ?? (file.path ? await fs.promises.readFile(file.path) : Buffer.alloc(0));

    const detected = this.detectImageSignature(buffer);
    if (!detected) {
      throw new BadRequestException({
        errorCode: 'INVALID_UPLOAD_FILE',
        message: 'Invalid image file signature. Only genuine JPG, PNG, WEBP images are allowed',
      });
    }

    const filename = `${uuidv4()}${detected.ext}`;
    const key = `${folder}/${filename}`;

    if (this.s3Client) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: key,
          Body: buffer,
          ContentType: detected.mime,
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );

      return {
        url: `${this.publicUrl}/${key}`,
        key,
        provider: 'r2',
      };
    }

    const uploadDir = path.join(process.cwd(), 'public', 'uploads', folder);
    await fs.promises.mkdir(uploadDir, { recursive: true });
    await fs.promises.writeFile(path.join(uploadDir, filename), buffer);

    return {
      url: `/uploads/${key}`,
      key,
      provider: 'local',
    };
  }

  async deleteByUrl(url: string): Promise<void> {
    if (!url) return;

    if (this.s3Client && this.publicUrl && url.startsWith(`${this.publicUrl}/`)) {
      const key = url.slice(this.publicUrl.length + 1);
      if (!key) return;
      try {
        await this.s3Client.send(
          new DeleteObjectCommand({
            Bucket: this.bucketName,
            Key: key,
          }),
        );
      } catch (error) {
        this.logger.warn(`Failed to delete R2 object "${key}": ${(error as Error).message}`);
      }
      return;
    }

    if (url.startsWith('/uploads/')) {
      const diskPath = this.resolveLocalDiskPath(url);
      if (diskPath) {
        try {
          if (fs.existsSync(diskPath)) {
            fs.unlinkSync(diskPath);
          }
        } catch (error) {
          this.logger.warn(
            `Failed to delete local file "${diskPath}": ${(error as Error).message}`,
          );
        }
      }
    }
  }
}
