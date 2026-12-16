import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { StorageService } from './storage.service';

const mockS3Send = jest.fn();

jest.mock('@aws-sdk/client-s3', () => {
  return {
    S3Client: jest.fn().mockImplementation(() => ({
      send: mockS3Send,
    })),
    PutObjectCommand: jest.fn().mockImplementation((input) => ({ __cmd: 'PutObject', input })),
    DeleteObjectCommand: jest
      .fn()
      .mockImplementation((input) => ({ __cmd: 'DeleteObject', input })),
  };
});

// Valid magic-byte headers for real image formats
const VALID_PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const VALID_JPEG_BUFFER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const VALID_WEBP_BUFFER = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

describe('StorageService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Cloudflare R2 mode', () => {
    const createR2Config = () =>
      ({
        get: (key: string, defaultValue = '') => {
          const map: Record<string, string> = {
            R2_ACCOUNT_ID: 'acc-123456',
            R2_ACCESS_KEY_ID: 'r2-access-key',
            R2_SECRET_ACCESS_KEY: 'r2-secret-key',
            R2_BUCKET_NAME: 'tournow-media',
            R2_PUBLIC_URL: 'https://pub-demo.r2.dev/',
          };
          return map[key] ?? defaultValue;
        },
      }) as unknown as ConfigService;

    it('should upload valid PNG image to R2 and return public CDN URL', async () => {
      mockS3Send.mockResolvedValue({});
      const service = new StorageService(createR2Config());

      expect(service.isR2Enabled()).toBe(true);

      const file = {
        originalname: 'phu-quoc.png',
        mimetype: 'image/png',
        size: VALID_PNG_BUFFER.length,
        buffer: VALID_PNG_BUFFER,
      } as Express.Multer.File;

      const res = await service.uploadImage('tours', file);

      expect(res.provider).toBe('r2');
      expect(res.key).toMatch(/^tours\/[a-f0-9-]+\.png$/);
      expect(res.url).toBe(`https://pub-demo.r2.dev/${res.key}`);
      expect(mockS3Send).toHaveBeenCalledWith(
        expect.objectContaining({
          __cmd: 'PutObject',
          input: expect.objectContaining({
            Bucket: 'tournow-media',
            Key: res.key,
            ContentType: 'image/png',
          }),
        }),
      );
    });

    it('should reject spoofed non-image buffer disguised with image/jpeg MIME type', async () => {
      const service = new StorageService(createR2Config());
      const spoofedFile = {
        originalname: 'malware.jpg',
        mimetype: 'image/jpeg',
        size: 32,
        buffer: Buffer.from('<script>alert(1)</script>'),
      } as Express.Multer.File;

      await expect(service.uploadImage('tours', spoofedFile)).rejects.toThrow(BadRequestException);
      expect(mockS3Send).not.toHaveBeenCalled();
    });

    it('should detect valid JPEG magic bytes even when client extension differs', async () => {
      mockS3Send.mockResolvedValue({});
      const service = new StorageService(createR2Config());

      const file = {
        originalname: 'photo.unknown',
        mimetype: 'image/jpeg',
        size: VALID_JPEG_BUFFER.length,
        buffer: VALID_JPEG_BUFFER,
      } as Express.Multer.File;

      const res = await service.uploadImage('avatars', file);
      expect(res.key).toMatch(/^avatars\/[a-f0-9-]+\.jpg$/);
    });

    it('should delete R2 object when URL matches R2_PUBLIC_URL', async () => {
      mockS3Send.mockResolvedValue({});
      const service = new StorageService(createR2Config());

      await service.deleteByUrl('https://pub-demo.r2.dev/tours/sample-uuid.jpg');

      expect(mockS3Send).toHaveBeenCalledWith(
        expect.objectContaining({
          __cmd: 'DeleteObject',
          input: {
            Bucket: 'tournow-media',
            Key: 'tours/sample-uuid.jpg',
          },
        }),
      );
    });
  });

  describe('Local disk fallback mode', () => {
    const createEmptyConfig = () =>
      ({
        get: (_key: string, defaultValue = '') => defaultValue,
      }) as unknown as ConfigService;

    it('should fall back to local disk for valid WEBP when R2 env vars are missing', async () => {
      const mkdirSpy = jest.spyOn(fs.promises, 'mkdir').mockResolvedValue(undefined);
      const writeSpy = jest.spyOn(fs.promises, 'writeFile').mockResolvedValue(undefined);
      const service = new StorageService(createEmptyConfig());

      expect(service.isR2Enabled()).toBe(false);

      const file = {
        originalname: 'avatar.webp',
        mimetype: 'image/webp',
        size: VALID_WEBP_BUFFER.length,
        buffer: VALID_WEBP_BUFFER,
      } as Express.Multer.File;

      const res = await service.uploadImage('avatars', file);

      expect(res.provider).toBe('local');
      expect(res.url).toMatch(/^\/uploads\/avatars\/[a-f0-9-]+\.webp$/);
      expect(mkdirSpy).toHaveBeenCalled();
      expect(writeSpy).toHaveBeenCalled();
    });

    it('should delete local disk file and reject path traversal attempts', async () => {
      const existsSpy = jest.spyOn(fs, 'existsSync').mockReturnValue(true);
      const unlinkSpy = jest.spyOn(fs, 'unlinkSync').mockImplementation(() => undefined);
      const service = new StorageService(createEmptyConfig());

      await service.deleteByUrl('/uploads/tours/img1.jpg');
      expect(existsSpy).toHaveBeenCalled();
      expect(unlinkSpy).toHaveBeenCalledWith(
        path.resolve(process.cwd(), 'public', 'uploads', 'tours', 'img1.jpg'),
      );

      unlinkSpy.mockClear();
      await service.deleteByUrl('/uploads/../../secret.env');
      expect(unlinkSpy).not.toHaveBeenCalled();
    });
  });
});
