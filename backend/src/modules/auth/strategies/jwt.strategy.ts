import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { User } from '../../../database/entities';

export interface JwtPayload {
  sub: number;
  email: string;
  role: string;
  jti: string;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {
    const nodeEnv = configService.get<string>('NODE_ENV', 'development');
    const accessSecret = configService.get<string>(
      'JWT_ACCESS_SECRET',
      'change_me_access_secret_key',
    );
    if (
      nodeEnv === 'production' &&
      (!accessSecret.trim() || accessSecret.toLowerCase().startsWith('change_me'))
    ) {
      throw new Error(
        '[SECURITY] JWT_ACCESS_SECRET must not use default change_me_* value in production',
      );
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: accessSecret,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.userRepository.findOne({ where: { id: payload.sub } });
    if (!user) {
      throw new UnauthorizedException({
        errorCode: 'INVALID_CREDENTIALS',
        message: 'User no longer exists',
      });
    }

    return {
      id: Number(user.id),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      status: user.status,
      jti: payload.jti,
      exp: payload.exp,
    };
  }
}
