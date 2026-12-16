import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { UserRole, UserStatus } from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import { RefreshToken, User } from '../../database/entities';
import { MailService } from '../mail/mail.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let userRepo: Record<string, jest.Mock>;
  let refreshRepo: Record<string, jest.Mock>;
  let jwtService: Record<string, jest.Mock>;
  let redisService: Record<string, jest.Mock>;
  let mailService: Record<string, jest.Mock>;

  beforeEach(async () => {
    userRepo = {
      findOne: jest.fn(),
      create: jest.fn((v) => v),
      save: jest.fn(async (v) => ({ id: 1, createdAt: new Date(), ...v })),
    };
    refreshRepo = {
      findOne: jest.fn(),
      create: jest.fn((v) => v),
      save: jest.fn(async (v) => ({ id: 10, ...v })),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('mock-jwt-token'),
      verifyAsync: jest.fn().mockResolvedValue({ sub: 1 }),
    };
    redisService = {
      setWithTtl: jest.fn().mockResolvedValue(undefined),
      get: jest.fn().mockResolvedValue(null),
      del: jest.fn().mockResolvedValue(undefined),
      exists: jest.fn().mockResolvedValue(false),
    };
    mailService = {
      sendActivationEmail: jest.fn().mockResolvedValue(undefined),
      sendResetPasswordEmail: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: userRepo },
        { provide: getRepositoryToken(RefreshToken), useValue: refreshRepo },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: { get: jest.fn((_k: string, def?: string) => def) },
        },
        { provide: RedisService, useValue: redisService },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('register (G01)', () => {
    it('should create INACTIVE user with hashed password and activationToken', async () => {
      userRepo.findOne.mockResolvedValue(null);

      const res = await service.register({
        email: 'Test@Example.com',
        password: 'Password123!',
        fullName: 'Nguyen Van A',
        phone: '0987654321',
      });

      expect(res.email).toBe('test@example.com');
      expect(res.status).toBe(UserStatus.INACTIVE);
      expect(res.activationToken).toBeDefined();
      expect(res.activationToken).toMatch(/^\d{6}$/);
      expect(userRepo.save).toHaveBeenCalledTimes(1);
      expect(mailService.sendActivationEmail).toHaveBeenCalledWith(
        'test@example.com',
        'Nguyen Van A',
        res.activationToken,
      );
    });

    it('should throw 409 EMAIL_ALREADY_EXISTS when email exists', async () => {
      userRepo.findOne.mockResolvedValue({ id: 1, email: 'test@example.com' });

      await expect(
        service.register({
          email: 'test@example.com',
          password: 'Password123!',
          fullName: 'A',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('activate (G02)', () => {
    it('should activate user when token is valid and not expired', async () => {
      const mockUser = {
        id: 1,
        email: 'a@example.com',
        status: UserStatus.INACTIVE,
        activationTokenHash: 'hash',
        activationTokenExpiresAt: new Date(Date.now() + 3600_000),
      };
      userRepo.findOne.mockResolvedValue(mockUser);

      const res = await service.activate({ token: '482915', email: 'a@example.com' });

      expect(res.status).toBe(UserStatus.ACTIVE);
      expect(mockUser.activationTokenHash).toBeNull();
    });

    it('should throw 400 INVALID_ACTIVATION_TOKEN when token not found', async () => {
      userRepo.findOne.mockResolvedValue(null);
      await expect(service.activate({ token: 'bad' })).rejects.toThrow(BadRequestException);
    });

    it('should throw 400 ACTIVATION_TOKEN_EXPIRED when token expired', async () => {
      userRepo.findOne.mockResolvedValue({
        id: 1,
        status: UserStatus.INACTIVE,
        activationTokenExpiresAt: new Date(Date.now() - 1000),
      });
      await expect(service.activate({ token: 'expired' })).rejects.toThrow(BadRequestException);
    });
  });

  describe('login (U01 & QT8)', () => {
    it('should return tokens for ACTIVE user with valid password', async () => {
      const hash = await bcrypt.hash('Password123!', 10);
      userRepo.findOne.mockResolvedValue({
        id: 1,
        email: 'active@example.com',
        passwordHash: hash,
        fullName: 'Active User',
        phone: null,
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
      });

      const res = await service.login({
        email: 'active@example.com',
        password: 'Password123!',
      });

      expect(res.accessToken).toBe('mock-jwt-token');
      expect(res.refreshToken).toBe('mock-jwt-token');
      expect(refreshRepo.save).toHaveBeenCalledTimes(1);
    });

    it('should throw 401 INVALID_CREDENTIALS for wrong password', async () => {
      const hash = await bcrypt.hash('Password123!', 10);
      userRepo.findOne.mockResolvedValue({
        id: 1,
        email: 'active@example.com',
        passwordHash: hash,
        status: UserStatus.ACTIVE,
      });

      await expect(
        service.login({ email: 'active@example.com', password: 'WrongPassword!' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw 403 ACCOUNT_NOT_ACTIVATED for INACTIVE user (QT8)', async () => {
      const hash = await bcrypt.hash('Password123!', 10);
      userRepo.findOne.mockResolvedValue({
        id: 1,
        email: 'inactive@example.com',
        passwordHash: hash,
        status: UserStatus.INACTIVE,
      });

      await expect(
        service.login({ email: 'inactive@example.com', password: 'Password123!' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw 403 ACCOUNT_LOCKED for LOCKED user (QT8)', async () => {
      const hash = await bcrypt.hash('Password123!', 10);
      userRepo.findOne.mockResolvedValue({
        id: 1,
        email: 'locked@example.com',
        passwordHash: hash,
        status: UserStatus.LOCKED,
      });

      await expect(
        service.login({ email: 'locked@example.com', password: 'Password123!' }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('refresh & logout (U02 & QT8)', () => {
    it('should rotate refresh token and issue new token pair', async () => {
      const stored = {
        id: 10,
        userId: 1,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
        user: {
          id: 1,
          email: 'active@example.com',
          role: UserRole.USER,
          status: UserStatus.ACTIVE,
        },
      };
      refreshRepo.findOne.mockResolvedValue(stored);

      const res = await service.refresh({ refreshToken: 'valid-refresh' });

      expect(stored.revokedAt).not.toBeNull();
      expect(res.accessToken).toBe('mock-jwt-token');
      expect(refreshRepo.save).toHaveBeenCalledTimes(2);
    });

    it('should reject revoked refresh token with 401', async () => {
      refreshRepo.findOne.mockResolvedValue({
        id: 10,
        revokedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      });

      await expect(service.refresh({ refreshToken: 'revoked-token' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should blacklist access token jti in Redis and revoke refresh token on logout', async () => {
      const stored = { id: 10, userId: 1, revokedAt: null };
      refreshRepo.findOne.mockResolvedValue(stored);

      const futureExp = Math.floor(Date.now() / 1000) + 600;
      const res = await service.logout(
        { id: 1, jti: 'test-jti-123', exp: futureExp },
        { refreshToken: 'some-refresh-token' },
      );

      expect(res.message).toBe('Logged out successfully');
      expect(redisService.setWithTtl).toHaveBeenCalledWith(
        'bl:test-jti-123',
        '1',
        expect.any(Number),
      );
      expect(stored.revokedAt).not.toBeNull();
    });
  });

  describe('resendActivation', () => {
    it('should issue new activation token and enqueue email for INACTIVE user', async () => {
      const inactiveUser = {
        id: 5,
        email: 'inactive@example.com',
        fullName: 'Inactive User',
        status: UserStatus.INACTIVE,
        activationTokenHash: 'old-hash',
        activationTokenExpiresAt: new Date(Date.now() - 1000),
      };
      userRepo.findOne.mockResolvedValue(inactiveUser);

      const res = await service.resendActivation({ email: 'INACTIVE@example.com' });

      expect(res.email).toBe('inactive@example.com');
      expect(res.activationToken).toBeDefined();
      expect(userRepo.save).toHaveBeenCalled();
      expect(mailService.sendActivationEmail).toHaveBeenCalledWith(
        'inactive@example.com',
        'Inactive User',
        res.activationToken,
      );
    });

    it('should throw 404 when user does not exist', async () => {
      userRepo.findOne.mockResolvedValue(null);
      await expect(service.resendActivation({ email: 'missing@example.com' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw 400 when account is already ACTIVE', async () => {
      userRepo.findOne.mockResolvedValue({ id: 1, status: UserStatus.ACTIVE });
      await expect(service.resendActivation({ email: 'active@example.com' })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw 403 when account is LOCKED', async () => {
      userRepo.findOne.mockResolvedValue({ id: 1, status: UserStatus.LOCKED });
      await expect(service.resendActivation({ email: 'locked@example.com' })).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('forgotPassword & resetPassword (6-digit OTP)', () => {
    it('should return safe generic message when email does not exist', async () => {
      userRepo.findOne.mockResolvedValue(null);
      const res = await service.forgotPassword({ email: 'unknown@example.com' });
      expect(res.message).toBeDefined();
      expect(mailService.sendResetPasswordEmail).not.toHaveBeenCalled();
    });

    it('should store hashed 6-digit OTP in Redis (15m TTL) and enqueue email for ACTIVE user', async () => {
      userRepo.findOne.mockResolvedValue({
        id: 7,
        email: 'active@example.com',
        fullName: 'Active User',
        status: UserStatus.ACTIVE,
      });

      const res = await service.forgotPassword({ email: 'active@example.com' });

      expect(res).toMatchObject({ expiresInSeconds: 900 });
      expect(redisService.setWithTtl).toHaveBeenCalledWith(
        'pwd_reset_otp:active@example.com',
        expect.any(String),
        900,
      );
      expect(mailService.sendResetPasswordEmail).toHaveBeenCalledWith(
        'active@example.com',
        'Active User',
        expect.stringMatching(/^\d{6}$/),
      );
    });

    it('should reset password with valid 6-digit OTP, delete Redis key, and revoke refresh tokens', async () => {
      const { createHash } = await import('crypto');
      const activeUser = {
        id: 7,
        email: 'active@example.com',
        passwordHash: 'old-hash',
        status: UserStatus.ACTIVE,
      };
      const otpHash = createHash('sha256').update('active@example.com:482915').digest('hex');
      redisService.get.mockResolvedValue(JSON.stringify({ otpHash, userId: 7, attempts: 0 }));
      userRepo.findOne.mockResolvedValue(activeUser);

      const res = await service.resetPassword({
        email: 'active@example.com',
        otp: '482915',
        newPassword: 'NewPassword123!',
      });

      expect(res.message).toBe('Password reset successfully');
      expect(await bcrypt.compare('NewPassword123!', activeUser.passwordHash)).toBe(true);
      expect(userRepo.save).toHaveBeenCalledWith(activeUser);
      expect(redisService.del).toHaveBeenCalledWith('pwd_reset_otp:active@example.com');
      expect(refreshRepo.update).toHaveBeenCalled();
    });

    it('should reject wrong OTP and increment attempts', async () => {
      redisService.get.mockResolvedValue(
        JSON.stringify({ otpHash: 'some-other-hash', userId: 7, attempts: 0 }),
      );
      await expect(
        service.resetPassword({
          email: 'active@example.com',
          otp: '000000',
          newPassword: 'NewPassword123!',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(redisService.setWithTtl).toHaveBeenCalledWith(
        'pwd_reset_otp:active@example.com',
        expect.stringContaining('"attempts":1'),
        900,
      );
    });

    it('should reject missing or expired OTP with 400', async () => {
      redisService.get.mockResolvedValue(null);
      await expect(
        service.resetPassword({
          email: 'active@example.com',
          otp: '123456',
          newPassword: 'NewPassword123!',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
