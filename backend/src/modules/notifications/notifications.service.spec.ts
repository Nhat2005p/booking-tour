import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Notification, User } from '../../database/entities';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  let service: NotificationsService;

  const mockNotificationRepo = {
    create: jest.fn((data) => data),
    save: jest.fn(),
    find: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  const mockUserRepo = {
    find: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: getRepositoryToken(Notification), useValue: mockNotificationRepo },
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  it('should persist notification for a user', async () => {
    mockNotificationRepo.save.mockResolvedValue({});
    await service.createForUser(2, {
      id: 'uuid-1',
      type: 'BOOKING_CREATED',
      title: 'Đặt tour thành công',
      message: 'Đơn BK-001 đã được tạo.',
      bookingId: 10,
      bookingCode: 'BK-001',
      createdAt: '2026-12-16T10:00:00.000Z',
    });

    expect(mockNotificationRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'uuid-1',
        userId: 2,
        isRead: false,
      }),
    );
    expect(mockNotificationRepo.save).toHaveBeenCalledTimes(1);
  });

  it('should persist notifications for all active admins', async () => {
    mockUserRepo.find.mockResolvedValue([{ id: 1 }, { id: 9 }]);
    mockNotificationRepo.save.mockResolvedValue([]);

    await service.createForAdmins({
      id: 'uuid-admin',
      type: 'PAYMENT_CREATED',
      title: 'Yêu cầu thanh toán mới',
      message: 'Giao dịch PAY-001 đang chờ xác nhận.',
      createdAt: '2026-12-16T10:00:00.000Z',
    });

    expect(mockNotificationRepo.save).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: 'uuid-admin', userId: 1 }),
        expect.objectContaining({ userId: 9 }),
      ]),
    );
  });

  it('should fetch user notifications with unread count', async () => {
    mockNotificationRepo.find.mockResolvedValue([
      {
        id: 'uuid-1',
        userId: 2,
        type: 'PAYMENT_VERIFIED',
        title: 'Thanh toán thành công',
        message: 'Đơn BK-001 đã được xác nhận.',
        bookingId: 10,
        bookingCode: 'BK-001',
        scheduleId: null,
        isRead: false,
        createdAt: new Date('2026-12-16T10:00:00.000Z'),
      },
    ]);
    mockNotificationRepo.count.mockResolvedValue(1);

    const res = await service.findForUser(2);
    expect(res.unreadCount).toBe(1);
    expect(res.data).toHaveLength(1);
    expect(res.data[0]).toMatchObject({
      id: 'uuid-1',
      read: false,
      bookingCode: 'BK-001',
    });
  });

  it('should mark single notification read, mark all read and clear all notifications', async () => {
    mockNotificationRepo.update
      .mockResolvedValueOnce({ affected: 1 })
      .mockResolvedValueOnce({ affected: 3 });
    mockNotificationRepo.delete.mockResolvedValue({ affected: 3 });

    expect(await service.markRead(2, 'uuid-1')).toEqual({ updated: true });
    expect(await service.markAllRead(2)).toEqual({ updatedCount: 3 });
    expect(await service.clearAll(2)).toEqual({ deletedCount: 3 });
  });
});
