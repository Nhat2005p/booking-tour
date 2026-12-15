import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Socket } from 'socket.io';
import { UserRole } from '../../common/constants/enums';
import { NotificationsGateway } from './notifications.gateway';

describe('NotificationsGateway', () => {
  let gateway: NotificationsGateway;
  let jwtService: { verifyAsync: jest.Mock };
  let configService: { get: jest.Mock };

  beforeEach(() => {
    jwtService = { verifyAsync: jest.fn() };
    configService = { get: jest.fn().mockReturnValue('test_secret') };
    gateway = new NotificationsGateway(
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
    );
  });

  it('should disconnect client if no token is provided', async () => {
    const client = {
      id: 'sock-1',
      handshake: { auth: {}, headers: {} },
      data: {},
      join: jest.fn(),
      emit: jest.fn(),
      disconnect: jest.fn(),
    } as unknown as Socket;

    await gateway.handleConnection(client);
    expect(client.disconnect).toHaveBeenCalledWith(true);
    expect(client.join).not.toHaveBeenCalled();
  });

  it('should join user room and admins room for ADMIN JWT', async () => {
    jwtService.verifyAsync.mockResolvedValue({
      sub: 1,
      email: 'admin@tourbooking.local',
      role: UserRole.ADMIN,
    });
    const client = {
      id: 'sock-2',
      handshake: { auth: { token: 'valid-jwt' }, headers: {} },
      data: {},
      join: jest.fn().mockResolvedValue(undefined),
      emit: jest.fn(),
      disconnect: jest.fn(),
    } as unknown as Socket;

    await gateway.handleConnection(client);
    expect(client.join).toHaveBeenCalledWith('user:1');
    expect(client.join).toHaveBeenCalledWith('admins');
    expect(client.emit).toHaveBeenCalledWith('connected', { userId: 1, role: UserRole.ADMIN });
  });

  it('should emit notification event to user room and admins room', () => {
    const emitMock = jest.fn();
    const toMock = jest.fn().mockReturnValue({ emit: emitMock });
    gateway.server = { to: toMock } as never;

    const userEvent = gateway.notifyUser(5, {
      type: 'PAYMENT_VERIFIED',
      title: 'Thanh toán đã duyệt',
      message: 'Đơn BK-001 đã xác nhận cọc 30%.',
      bookingId: 10,
      bookingCode: 'BK-001',
    });

    expect(toMock).toHaveBeenCalledWith('user:5');
    expect(emitMock).toHaveBeenCalledWith('notification', userEvent);

    const adminEvent = gateway.notifyAdmins({
      type: 'BOOKING_CREATED',
      title: 'Đơn đặt tour mới',
      message: 'Khách vừa tạo đơn BK-001.',
      bookingId: 10,
      bookingCode: 'BK-001',
    });

    expect(toMock).toHaveBeenCalledWith('admins');
    expect(emitMock).toHaveBeenCalledWith('notification', adminEvent);
  });
});
