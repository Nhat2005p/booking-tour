import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { UserRole, UserStatus } from '../../common/constants/enums';
import { Notification, User } from '../../database/entities';
import { RealtimeNotification } from './notifications.gateway';

export interface NotificationItemDto {
  id: string;
  type: string;
  title: string;
  message: string;
  bookingId?: number;
  bookingCode?: string;
  scheduleId?: number;
  createdAt: string;
  read: boolean;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepo: Repository<Notification>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  private toDto(entity: Notification): NotificationItemDto {
    return {
      id: entity.id,
      type: entity.type,
      title: entity.title,
      message: entity.message,
      bookingId: entity.bookingId ? Number(entity.bookingId) : undefined,
      bookingCode: entity.bookingCode ?? undefined,
      scheduleId: entity.scheduleId ? Number(entity.scheduleId) : undefined,
      createdAt:
        entity.createdAt instanceof Date
          ? entity.createdAt.toISOString()
          : new Date(entity.createdAt).toISOString(),
      read: Boolean(entity.isRead),
    };
  }

  async createForUser(userId: number, event: RealtimeNotification): Promise<void> {
    const entity = this.notificationRepo.create({
      id: event.id,
      userId,
      type: event.type,
      title: event.title,
      message: event.message,
      bookingId: event.bookingId ?? null,
      bookingCode: event.bookingCode ?? null,
      scheduleId: event.scheduleId ?? null,
      isRead: false,
      createdAt: new Date(event.createdAt),
    });
    await this.notificationRepo.save(entity);
  }

  async createForAdmins(event: RealtimeNotification): Promise<void> {
    const admins = await this.userRepo.find({
      where: { role: UserRole.ADMIN, status: UserStatus.ACTIVE },
      select: ['id'],
    });
    if (admins.length === 0) return;

    const entities = admins.map((admin, idx) =>
      this.notificationRepo.create({
        id: idx === 0 ? event.id : randomUUID(),
        userId: Number(admin.id),
        type: event.type,
        title: event.title,
        message: event.message,
        bookingId: event.bookingId ?? null,
        bookingCode: event.bookingCode ?? null,
        scheduleId: event.scheduleId ?? null,
        isRead: false,
        createdAt: new Date(event.createdAt),
      }),
    );
    await this.notificationRepo.save(entities);
  }

  async findForUser(
    userId: number,
    limit = 30,
  ): Promise<{ data: NotificationItemDto[]; unreadCount: number }> {
    const safeLimit = Math.min(Math.max(1, Number(limit) || 30), 50);
    const [items, unreadCount] = await Promise.all([
      this.notificationRepo.find({
        where: { userId },
        order: { createdAt: 'DESC' },
        take: safeLimit,
      }),
      this.notificationRepo.count({
        where: { userId, isRead: false },
      }),
    ]);

    return {
      data: items.map((item) => this.toDto(item)),
      unreadCount,
    };
  }

  async markRead(userId: number, id: string): Promise<{ updated: boolean }> {
    const result = await this.notificationRepo.update({ id, userId }, { isRead: true });
    return { updated: (result.affected ?? 0) > 0 };
  }

  async markAllRead(userId: number): Promise<{ updatedCount: number }> {
    const result = await this.notificationRepo.update({ userId, isRead: false }, { isRead: true });
    return { updatedCount: result.affected ?? 0 };
  }

  async clearAll(userId: number): Promise<{ deletedCount: number }> {
    const result = await this.notificationRepo.delete({ userId });
    return { deletedCount: result.affected ?? 0 };
  }
}

