import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable, Logger } from '@nestjs/common';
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

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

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

  private resolveExtension(file: Express.Multer.File): string {
    if (file.mimetype && MIME_TO_EXT[file.mimetype]) {
      return MIME_TO_EXT[file.mimetype];
    }
    const ext = path.extname(file.originalname || '').toLowerCase();
    return ext || '.jpg';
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
    const ext = this.resolveExtension(file);
    const filename = `${uuidv4()}${ext}`;
    const key = `${folder}/${filename}`;

    const buffer =
      file.buffer ?? (file.path ? await fs.promises.readFile(file.path) : Buffer.alloc(0));

    if (this.s3Client) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: key,
          Body: buffer,
          ContentType: file.mimetype || 'application/octet-stream',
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
