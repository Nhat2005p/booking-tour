import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/auth.decorators';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private readonly reflector: Reflector,
    private readonly redisService: RedisService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const valid = (await super.canActivate(context)) as boolean;
    if (!valid) {
      return false;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (user?.jti) {
      const isBlacklisted = await this.redisService.exists(`bl:${user.jti}`);
      if (isBlacklisted) {
        throw new UnauthorizedException({
          errorCode: 'TOKEN_REVOKED',
          message: 'Access token has been revoked',
        });
      }
    }

    return true;
  }
}
