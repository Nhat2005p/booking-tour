import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { UserRole, UserStatus } from '../../common/constants/enums';
import { StorageService } from '../../common/storage/storage.service';
import { Attachment, RefreshToken, User } from '../../database/entities';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let userRepo: Record<string, jest.Mock>;
  let refreshRepo: Record<string, jest.Mock>;
  let attachmentRepo: Record<string, jest.Mock>;
  let storageService: Record<string, jest.Mock>;

  beforeEach(async () => {
    userRepo = {
      findOne: jest.fn(),
      save: jest.fn(async (v) => v),
      createQueryBuilder: jest.fn(),
    };
    refreshRepo = {
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    attachmentRepo = {
      findOne: jest.fn().mockResolvedValue(null),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((v) => ({ id: 'uuid-1', ...v })),
      save: jest.fn(async (v) => v),
      remove: jest.fn().mockResolvedValue([]),
    };
    storageService = {
      uploadImage: jest.fn().mockResolvedValue({
        url: 'https://cdn.tournow.vn/avatars/new-av.png',
        key: 'avatars/new-av.png',
        provider: 'r2',
      }),
      deleteByUrl: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: userRepo },
        { provide: getRepositoryToken(RefreshToken), useValue: refreshRepo },
        { provide: getRepositoryToken(Attachment), useValue: attachmentRepo },
        { provide: StorageService, useValue: storageService },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  describe('profile (U03)', () => {
    it('should return sanitized user profile with avatarUrl', async () => {
      userRepo.findOne.mockResolvedValue({
        id: 1,
        email: 'user@example.com',
        passwordHash: 'secret-hash',
        fullName: 'Nguyen Van A',
        phone: '0987654321',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      });
      attachmentRepo.findOne.mockResolvedValue({ url: '/uploads/avatars/a.jpg' });

      const profile = await service.getMyProfile(1);

      expect(profile.email).toBe('user@example.com');
      expect(profile.avatarUrl).toBe('/uploads/avatars/a.jpg');
      expect((profile as Record<string, unknown>).passwordHash).toBeUndefined();
    });

    it('should update own fullName and phone', async () => {
      const user = {
        id: 1,
        email: 'user@example.com',
        fullName: 'Old Name',
        phone: '0900000000',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      };
      userRepo.findOne.mockResolvedValue(user);

      const updated = await service.updateMyProfile(1, {
        fullName: 'New Name',
        phone: '0911111111',
      });

      expect(updated.fullName).toBe('New Name');
      expect(updated.phone).toBe('0911111111');
      expect(userRepo.save).toHaveBeenCalledTimes(1);
    });
  });

  describe('changeMyPassword (U04)', () => {
    it('should update password and revoke active refresh tokens when current password matches', async () => {
      const hash = await bcrypt.hash('OldPassword123!', 10);
      const user = { id: 1, passwordHash: hash };
      userRepo.findOne.mockResolvedValue(user);

      const res = await service.changeMyPassword(1, {
        currentPassword: 'OldPassword123!',
        newPassword: 'NewPassword123!',
      });

      expect(res.message).toBe('Password updated successfully');
      expect(await bcrypt.compare('NewPassword123!', user.passwordHash)).toBe(true);
      expect(refreshRepo.update).toHaveBeenCalledTimes(1);
    });

    it('should throw 400 INVALID_CURRENT_PASSWORD when current password is wrong', async () => {
      const hash = await bcrypt.hash('OldPassword123!', 10);
      userRepo.findOne.mockResolvedValue({ id: 1, passwordHash: hash });

      await expect(
        service.changeMyPassword(1, {
          currentPassword: 'WrongPassword!',
          newPassword: 'NewPassword123!',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('admin user management (A01 & A02)', () => {
    it('should lock target user and revoke all refresh tokens (QT8)', async () => {
      const target = {
        id: 2,
        email: 'target@example.com',
        fullName: 'Target',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      };
      userRepo.findOne.mockResolvedValue(target);

      const res = await service.updateUserStatus(1, 2, { status: UserStatus.LOCKED });

      expect(res.status).toBe(UserStatus.LOCKED);
      expect(refreshRepo.update).toHaveBeenCalledTimes(1);
    });

    it('should prevent admin from locking own account', async () => {
      await expect(service.updateUserStatus(1, 1, { status: UserStatus.LOCKED })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw 404 when target user does not exist', async () => {
      userRepo.findOne.mockResolvedValue(null);
      await expect(service.findOneForAdmin(999)).rejects.toThrow(NotFoundException);
    });

    it('should return sanitized user for admin findOneForAdmin', async () => {
      userRepo.findOne.mockResolvedValue({
        id: 2,
        email: 'target@example.com',
        passwordHash: 'secret',
        fullName: 'Target',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      });
      attachmentRepo.findOne.mockResolvedValue({ url: '/uploads/avatars/target.png' });

      const res = await service.findOneForAdmin(2);
      expect(res.avatarUrl).toBe('/uploads/avatars/target.png');
    });

    it('should throw 404 on updateUserStatus when target user does not exist', async () => {
      userRepo.findOne.mockResolvedValue(null);
      await expect(service.updateUserStatus(1, 999, { status: UserStatus.LOCKED })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should list and filter users with batch avatars for admin', async () => {
      const mockQb = {
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([
          [
            {
              id: 2,
              email: 'a@example.com',
              fullName: 'User A',
              role: UserRole.USER,
              status: UserStatus.ACTIVE,
            },
          ],
          1,
        ]),
      };
      userRepo.createQueryBuilder.mockReturnValue(mockQb);
      attachmentRepo.find.mockResolvedValue([
        { attachableId: 2, url: '/uploads/avatars/u2.png' },
        { attachableId: 2, url: '/uploads/avatars/u2-old.png' },
      ]);

      const res = await service.findAllForAdmin({
        page: 1,
        size: 10,
        keyword: 'user',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      });

      expect(res.data).toHaveLength(1);
      expect(res.data[0].avatarUrl).toBe('/uploads/avatars/u2.png');
      expect(res.meta.total).toBe(1);
    });
  });

  describe('uploadAvatar (U13)', () => {
    it('should throw BadRequestException if file is missing', async () => {
      await expect(
        service.uploadAvatar(1, undefined as unknown as Express.Multer.File),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if user does not exist', async () => {
      userRepo.findOne.mockResolvedValue(null);
      const fakeFile = {
        filename: 'av.png',
        originalname: 'av.png',
        mimetype: 'image/png',
        size: 1024,
      } as Express.Multer.File;

      await expect(service.uploadAvatar(999, fakeFile)).rejects.toThrow(NotFoundException);
    });

    it('should replace old avatar attachment and save new avatar', async () => {
      userRepo.findOne.mockResolvedValue({ id: 1 });
      attachmentRepo.find.mockResolvedValue([
        { id: 'old-1', url: '/uploads/avatars/non-existent-old.png' },
      ]);
      const fakeFile = {
        filename: 'new-av.png',
        originalname: 'new-av.png',
        mimetype: 'image/png',
        size: 2048,
      } as Express.Multer.File;

      const res = await service.uploadAvatar(1, fakeFile);

      expect(storageService.uploadImage).toHaveBeenCalledWith('avatars', fakeFile);
      expect(attachmentRepo.remove).toHaveBeenCalledTimes(1);
      expect(storageService.deleteByUrl).toHaveBeenCalledWith(
        '/uploads/avatars/non-existent-old.png',
      );
      expect(res.avatarUrl).toBe('https://cdn.tournow.vn/avatars/new-av.png');
      expect(res.fileSize).toBe(2048);
    });
  });
});
