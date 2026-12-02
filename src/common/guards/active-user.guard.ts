import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserStatus } from '../constants/enums';
import { IS_PUBLIC_KEY } from '../decorators/auth.decorators';

@Injectable()
export class ActiveUserGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user) {
      return true;
    }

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

    return true;
  }
}
