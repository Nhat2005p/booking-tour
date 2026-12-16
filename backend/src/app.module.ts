import { BullModule } from '@nestjs/bull';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as path from 'path';
import { AppController } from './app.controller';
import { ActiveUserGuard } from './common/guards/active-user.guard';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { RedisModule } from './common/redis/redis.module';
import {
  Attachment,
  Booking,
  BookingPassenger,
  Category,
  Notification,
  Payment,
  RefreshToken,
  Review,
  Tour,
  TourSchedule,
  User,
  UserFavorite,
  Voucher,
} from './database/entities';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { AuthModule } from './modules/auth/auth.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { ExportsModule } from './modules/exports/exports.module';
import { FavoritesModule } from './modules/favorites/favorites.module';
import { HealthModule } from './modules/health/health.module';
import { MailModule } from './modules/mail/mail.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { ScheduleCompletionModule } from './modules/schedule-completion/schedule-completion.module';
import { SchedulesModule } from './modules/schedules/schedules.module';
import { ToursModule } from './modules/tours/tours.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { UsersModule } from './modules/users/users.module';
import { VouchersModule } from './modules/vouchers/vouchers.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: process.env.NODE_ENV === 'test' ? ['.env.test'] : ['.env', '.env.example'],
    }),
    ServeStaticModule.forRoot({
      rootPath: path.join(process.cwd(), 'public', 'uploads'),
      serveRoot: '/uploads',
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
    RedisModule,
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        redis: {
          host: config.get<string>('REDIS_HOST', 'localhost'),
          port: Number(config.get<number>('REDIS_PORT', 6379)),
          password: config.get<string>('REDIS_PASSWORD') || undefined,
          db: Number(config.get<number>('REDIS_DB', 0)),
        },
      }),
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql',
        host: config.get<string>('DB_HOST', 'localhost'),
        port: config.get<number>('DB_PORT', 3306),
        username: config.get<string>('DB_USERNAME', 'root'),
        password: config.get<string>('DB_PASSWORD', 'rootpassword'),
        database: config.get<string>('DB_DATABASE', 'tour_booking'),
        entities: [
          User,
          RefreshToken,
          Category,
          Notification,
          Tour,
          TourSchedule,
          Voucher,
          Booking,
          BookingPassenger,
          Payment,
          Review,
          UserFavorite,
          Attachment,
        ],
        synchronize: false,
        extra: {
          allowPublicKeyRetrieval: true,
        },
      }),
    }),
    AuthModule,
    UsersModule,
    CategoriesModule,
    ToursModule,
    UploadsModule,
    SchedulesModule,
    ScheduleCompletionModule,
    FavoritesModule,
    ReviewsModule,
    MailModule,
    VouchersModule,
    BookingsModule,
    PaymentsModule,
    AnalyticsModule,
    ExportsModule,
    NotificationsModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: ActiveUserGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
  ],
})
export class AppModule {}
