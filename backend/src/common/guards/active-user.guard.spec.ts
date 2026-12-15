import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserStatus } from '../constants/enums';
import { ActiveUserGuard } from './active-user.guard';

describe('ActiveUserGuard (QT8)', () => {
  let guard: ActiveUserGuard;
  let reflector: { getAllAndOverride: jest.Mock };

  const createContext = (user?: { status?: UserStatus }): ExecutionContext =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    guard = new ActiveUserGuard(reflector as unknown as Reflector);
  });

  it('should allow public routes', () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('should allow when no user is attached to request', () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    expect(guard.canActivate(createContext(undefined))).toBe(true);
  });

  it('should allow ACTIVE user', () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    expect(guard.canActivate(createContext({ status: UserStatus.ACTIVE }))).toBe(true);
  });

  it('should throw ForbiddenException for INACTIVE user', () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    expect(() => guard.canActivate(createContext({ status: UserStatus.INACTIVE }))).toThrow(
      ForbiddenException,
    );
  });

  it('should throw ForbiddenException for LOCKED user', () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    expect(() => guard.canActivate(createContext({ status: UserStatus.LOCKED }))).toThrow(
      ForbiddenException,
    );
  });
});
