import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { randomUUID } from 'crypto';
import { Server, Socket } from 'socket.io';
import { UserRole } from '../../common/constants/enums';
import { buildCorsOriginMatcher } from '../../common/utils/security.util';
import { NotificationsService } from './notifications.service';

export type NotificationType =
  | 'BOOKING_CREATED'
  | 'BOOKING_CANCELLED'
  | 'PAYMENT_CREATED'
  | 'PAYMENT_VERIFIED'
  | 'PAYMENT_REJECTED'
  | 'PAYMENT_REFUNDED'
  | 'SCHEDULE_COMPLETED'
  | 'REVIEW_CREATED';

export interface RealtimeNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  bookingId?: number;
  bookingCode?: string;
  scheduleId?: number;
  createdAt: string;
}

@Injectable()
@WebSocketGateway({
  namespace: '/notifications',
  cors: {
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) =>
      buildCorsOriginMatcher(process.env.CORS_ORIGIN)(origin, callback),
    credentials: true,
  },
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server?: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const authToken = client.handshake.auth?.token as string | undefined;
      const headerAuth = client.handshake.headers?.authorization;
      const rawToken =
        authToken ||
        (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')
          ? headerAuth.slice(7)
          : undefined);

      if (!rawToken) {
        this.logger.warn(`WS client ${client.id} rejected: missing JWT token`);
        client.disconnect(true);
        return;
      }

      const secret = this.configService.get<string>(
        'JWT_ACCESS_SECRET',
        'change_me_access_secret_key',
      );
      const payload = await this.jwtService.verifyAsync<{
        sub: number;
        email: string;
        role: UserRole;
      }>(rawToken, { secret });

      const userId = Number(payload.sub);
      client.data.userId = userId;
      client.data.role = payload.role;

      await client.join(`user:${userId}`);
      if (payload.role === UserRole.ADMIN) {
        await client.join('admins');
      }

      client.emit('connected', { userId, role: payload.role });
      this.logger.log(`WS client ${client.id} connected (user=${userId}, role=${payload.role})`);
    } catch {
      this.logger.warn(`WS client ${client.id} rejected: invalid JWT token`);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    if (client.data?.userId) {
      this.logger.log(`WS client ${client.id} disconnected (user=${client.data.userId})`);
    }
  }

  notifyUser(
    userId: number,
    payload: Omit<RealtimeNotification, 'id' | 'createdAt'>,
  ): RealtimeNotification {
    const event: RealtimeNotification = {
      id: randomUUID(),
      ...payload,
      createdAt: new Date().toISOString(),
    };
    this.server?.to(`user:${userId}`).emit('notification', event);
    if (this.notificationsService) {
      void this.notificationsService.createForUser(userId, event).catch((err: Error) => {
        this.logger.warn(`Failed to persist user notification: ${err.message}`);
      });
    }
    return event;
  }

  notifyAdmins(payload: Omit<RealtimeNotification, 'id' | 'createdAt'>): RealtimeNotification {
    const event: RealtimeNotification = {
      id: randomUUID(),
      ...payload,
      createdAt: new Date().toISOString(),
    };
    this.server?.to('admins').emit('notification', event);
    if (this.notificationsService) {
      void this.notificationsService.createForAdmins(event).catch((err: Error) => {
        this.logger.warn(`Failed to persist admin notification: ${err.message}`);
      });
    }
    return event;
  }
}
