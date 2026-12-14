import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { UserRole, UserStatus } from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import { RefreshToken, User } from '../../database/entities';
import { MailService } from '../mail/mail.service';
import {
  ActivateAccountDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
} from './dto/auth.dto';

const BCRYPT_SALT_ROUNDS = 10;
const ACTIVATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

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
    const activationToken = randomBytes(32).toString('hex');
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
      activationToken,
      activationTokenExpiresAt,
      createdAt: saved.createdAt,
    };
  }

  async activate(dto: ActivateAccountDto) {
    const tokenHash = this.sha256(dto.token);
    const user = await this.userRepository.findOne({
      where: { activationTokenHash: tokenHash },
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
}
