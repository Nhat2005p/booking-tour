import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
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
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('mock-jwt-token'),
      verifyAsync: jest.fn().mockResolvedValue({ sub: 1 }),
    };
    redisService = {
      setWithTtl: jest.fn().mockResolvedValue(undefined),
      exists: jest.fn().mockResolvedValue(false),
    };
    mailService = {
      sendActivationEmail: jest.fn().mockResolvedValue(undefined),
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
      expect(res.activationToken.length).toBe(64);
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

      const res = await service.activate({ token: 'valid-token' });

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
});
