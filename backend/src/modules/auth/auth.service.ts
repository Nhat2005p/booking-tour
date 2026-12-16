import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomInt } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { UserRole, UserStatus } from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import { RefreshToken, User } from '../../database/entities';
import { MailService } from '../mail/mail.service';
import {
  ActivateAccountDto,
  ForgotPasswordDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
  ResendActivationDto,
  ResetPasswordDto,
} from './dto/auth.dto';

const BCRYPT_SALT_ROUNDS = 10;
const ACTIVATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const RESET_PASSWORD_TTL_SECONDS = 15 * 60; // 15 minutes
const RESET_OTP_MAX_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly mailService: MailService,
  ) {}

  private sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  private assertUserActive(user: User): void {
    if (user.status === UserStatus.INACTIVE) {
      throw new ForbiddenException({
        errorCode: 'ACCOUNT_NOT_ACTIVATED',
        message: 'Account has not been activated yet',
      });
    }
    if (user.status === UserStatus.LOCKED) {
      throw new ForbiddenException({
        errorCode: 'ACCOUNT_LOCKED',
        message: 'Account has been locked by administrator',
      });
    }
  }

  private async issueTokens(user: User) {
    const jti = uuidv4();
    const accessSecret = this.configService.get<string>(
      'JWT_ACCESS_SECRET',
      'change_me_access_secret_key',
    );
    const accessExpiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN', '15m');
    const refreshSecret = this.configService.get<string>(
      'JWT_REFRESH_SECRET',
      'change_me_refresh_secret_key',
    );
    const refreshExpiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d');

    const payload = {
      sub: Number(user.id),
      email: user.email,
      role: user.role,
      jti,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: accessSecret,
      expiresIn: accessExpiresIn,
    });

    const refreshToken = await this.jwtService.signAsync(
      { sub: Number(user.id), jti: uuidv4() },
      { secret: refreshSecret, expiresIn: refreshExpiresIn },
    );

    const tokenEntity = this.refreshTokenRepository.create({
      userId: Number(user.id),
      tokenHash: this.sha256(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      revokedAt: null,
    });
    await this.refreshTokenRepository.save(tokenEntity);

    return {
      accessToken,
      refreshToken,
      expiresIn: accessExpiresIn,
    };
  }

  async register(dto: RegisterDto) {
    const emailNormalized = dto.email.trim().toLowerCase();
    const existing = await this.userRepository.findOne({ where: { email: emailNormalized } });
    if (existing) {
      throw new ConflictException({
        errorCode: 'EMAIL_ALREADY_EXISTS',
        message: 'Email is already registered',
      });
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);
    const activationToken = randomInt(100000, 1000000).toString();
    const activationTokenHash = this.sha256(activationToken);
    const activationTokenExpiresAt = new Date(Date.now() + ACTIVATION_TTL_MS);

    const user = this.userRepository.create({
      email: emailNormalized,
      passwordHash,
      fullName: dto.fullName.trim(),
      phone: dto.phone?.trim() || null,
      role: UserRole.USER,
      status: UserStatus.INACTIVE,
      activationTokenHash,
      activationTokenExpiresAt,
    });
    const saved = await this.userRepository.save(user);
    await this.mailService.sendActivationEmail(saved.email, saved.fullName, activationToken);

    return {
      id: Number(saved.id),
      email: saved.email,
      fullName: saved.fullName,
      phone: saved.phone,
      role: saved.role,
      status: saved.status,
      ...(process.env.NODE_ENV === 'test' ? { activationToken } : {}),
      activationTokenExpiresAt,
      createdAt: saved.createdAt,
    };
  }

  async activate(dto: ActivateAccountDto) {
    const tokenHash = this.sha256(dto.token.trim());
    const emailNormalized = dto.email?.trim().toLowerCase();
    const user = await this.userRepository.findOne({
      where: emailNormalized
        ? { email: emailNormalized, activationTokenHash: tokenHash }
        : { activationTokenHash: tokenHash },
    });

    if (!user) {
      throw new BadRequestException({
        errorCode: 'INVALID_ACTIVATION_TOKEN',
        message: 'Activation token is invalid',
      });
    }

    if (!user.activationTokenExpiresAt || user.activationTokenExpiresAt.getTime() < Date.now()) {
      throw new BadRequestException({
        errorCode: 'ACTIVATION_TOKEN_EXPIRED',
        message: 'Activation token has expired',
      });
    }

    user.status = UserStatus.ACTIVE;
    user.activationTokenHash = null;
    user.activationTokenExpiresAt = null;
    await this.userRepository.save(user);

    return {
      message: 'Account activated successfully',
      email: user.email,
      status: user.status,
    };
  }

  async login(dto: LoginDto) {
    const emailNormalized = dto.email.trim().toLowerCase();
    const user = await this.userRepository.findOne({ where: { email: emailNormalized } });
    if (!user) {
      throw new UnauthorizedException({
        errorCode: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException({
        errorCode: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    this.assertUserActive(user);

    const tokens = await this.issueTokens(user);
    return {
      ...tokens,
      user: {
        id: Number(user.id),
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        status: user.status,
      },
    };
  }

  async refresh(dto: RefreshTokenDto) {
    const refreshSecret = this.configService.get<string>(
      'JWT_REFRESH_SECRET',
      'change_me_refresh_secret_key',
    );

    try {
      await this.jwtService.verifyAsync(dto.refreshToken, { secret: refreshSecret });
    } catch {
      throw new UnauthorizedException({
        errorCode: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token is invalid or expired',
      });
    }

    const tokenHash = this.sha256(dto.refreshToken);
    const storedToken = await this.refreshTokenRepository.findOne({
      where: { tokenHash },
      relations: ['user'],
    });

    if (
      !storedToken ||
      storedToken.revokedAt !== null ||
      storedToken.expiresAt.getTime() < Date.now()
    ) {
      throw new UnauthorizedException({
        errorCode: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token has been revoked or expired',
      });
    }

    this.assertUserActive(storedToken.user);

    storedToken.revokedAt = new Date();
    await this.refreshTokenRepository.save(storedToken);

    return this.issueTokens(storedToken.user);
  }

  async logout(currentUser: { id: number; jti?: string; exp?: number }, dto: LogoutDto) {
    if (currentUser.jti && currentUser.exp) {
      const remainingSeconds = currentUser.exp - Math.floor(Date.now() / 1000);
      if (remainingSeconds > 0) {
        await this.redisService.setWithTtl(`bl:${currentUser.jti}`, '1', remainingSeconds);
      }
    }

    if (dto.refreshToken) {
      const tokenHash = this.sha256(dto.refreshToken);
      const storedToken = await this.refreshTokenRepository.findOne({
        where: { tokenHash, userId: currentUser.id },
      });
      if (storedToken && storedToken.revokedAt === null) {
        storedToken.revokedAt = new Date();
        await this.refreshTokenRepository.save(storedToken);
      }
    }

    return { message: 'Logged out successfully' };
  }

  async resendActivation(dto: ResendActivationDto) {
    const emailNormalized = dto.email.trim().toLowerCase();
    const user = await this.userRepository.findOne({ where: { email: emailNormalized } });

    if (!user) {
      throw new NotFoundException({
        errorCode: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    if (user.status === UserStatus.ACTIVE) {
      throw new BadRequestException({
        errorCode: 'ACCOUNT_ALREADY_ACTIVATED',
        message: 'Account is already activated',
      });
    }

    if (user.status === UserStatus.LOCKED) {
      throw new ForbiddenException({
        errorCode: 'ACCOUNT_LOCKED',
        message: 'Account has been locked by administrator',
      });
    }

    let activationToken = randomInt(100000, 1000000).toString();
    let activationTokenHash = this.sha256(activationToken);
    while (activationTokenHash === user.activationTokenHash) {
      activationToken = randomInt(100000, 1000000).toString();
      activationTokenHash = this.sha256(activationToken);
    }
    const activationTokenExpiresAt = new Date(Date.now() + ACTIVATION_TTL_MS);

    user.activationTokenHash = activationTokenHash;
    user.activationTokenExpiresAt = activationTokenExpiresAt;
    await this.userRepository.save(user);
    await this.mailService.sendActivationEmail(user.email, user.fullName, activationToken);

    return {
      message: 'Activation email resent successfully',
      email: user.email,
      ...(process.env.NODE_ENV === 'test' ? { activationToken } : {}),
      activationTokenExpiresAt,
    };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const emailNormalized = dto.email.trim().toLowerCase();
    const user = await this.userRepository.findOne({ where: { email: emailNormalized } });
    const genericMessage =
      'Nếu email tồn tại trong hệ thống, mã xác thực 6 chữ số đã được gửi tới hộp thư của bạn.';

    if (!user || user.status !== UserStatus.ACTIVE) {
      return {
        message: genericMessage,
        expiresInSeconds: RESET_PASSWORD_TTL_SECONDS,
      };
    }

    const otp = randomInt(100000, 1000000).toString();
    const otpHash = this.sha256(`${emailNormalized}:${otp}`);
    const redisKey = `pwd_reset_otp:${emailNormalized}`;

    await this.redisService.setWithTtl(
      redisKey,
      JSON.stringify({ otpHash, userId: Number(user.id), attempts: 0 }),
      RESET_PASSWORD_TTL_SECONDS,
    );
    await this.mailService.sendResetPasswordEmail(user.email, user.fullName, otp);

    const isTestEnv = this.configService.get<string>('NODE_ENV') === 'test';
    return {
      message: genericMessage,
      expiresInSeconds: RESET_PASSWORD_TTL_SECONDS,
      ...(isTestEnv ? { otp } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const emailNormalized = dto.email.trim().toLowerCase();
    const redisKey = `pwd_reset_otp:${emailNormalized}`;
    const rawPayload = await this.redisService.get(redisKey);

    if (!rawPayload) {
      throw new BadRequestException({
        errorCode: 'INVALID_OR_EXPIRED_OTP',
        message: 'OTP code is invalid or has expired',
      });
    }

    const stored = JSON.parse(rawPayload) as {
      otpHash: string;
      userId: number;
      attempts: number;
    };

    const incomingHash = this.sha256(`${emailNormalized}:${dto.otp}`);
    if (incomingHash !== stored.otpHash) {
      const nextAttempts = (stored.attempts ?? 0) + 1;
      if (nextAttempts >= RESET_OTP_MAX_ATTEMPTS) {
        await this.redisService.del(redisKey);
        throw new BadRequestException({
          errorCode: 'OTP_MAX_ATTEMPTS_EXCEEDED',
          message: 'Maximum OTP attempts exceeded. Please request a new OTP',
        });
      }
      await this.redisService.setWithTtl(
        redisKey,
        JSON.stringify({ ...stored, attempts: nextAttempts }),
        RESET_PASSWORD_TTL_SECONDS,
      );
      throw new BadRequestException({
        errorCode: 'INVALID_OTP',
        message: 'OTP code is incorrect',
      });
    }

    const user = await this.userRepository.findOne({ where: { id: Number(stored.userId) } });
    if (!user) {
      throw new BadRequestException({
        errorCode: 'INVALID_OR_EXPIRED_OTP',
        message: 'OTP code is invalid or has expired',
      });
    }

    this.assertUserActive(user);

    user.passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_SALT_ROUNDS);
    await this.userRepository.save(user);
    await this.redisService.del(redisKey);
    await this.refreshTokenRepository.update(
      { userId: Number(user.id), revokedAt: IsNull() },
      { revokedAt: new Date() },
    );

    return {
      message: 'Password reset successfully',
    };
  }
}
