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
  Category,
  Payment,
  RefreshToken,
  Review,
  Tour,
  TourSchedule,
  User,
  UserFavorite,
  Voucher,
} from './database/entities';
import { AuthModule } from './modules/auth/auth.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { FavoritesModule } from './modules/favorites/favorites.module';
import { HealthModule } from './modules/health/health.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { ScheduleCompletionModule } from './modules/schedule-completion/schedule-completion.module';
import { SchedulesModule } from './modules/schedules/schedules.module';
import { ToursModule } from './modules/tours/tours.module';
import { UsersModule } from './modules/users/users.module';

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
          Tour,
          TourSchedule,
          Voucher,
          Booking,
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
    SchedulesModule,
    ScheduleCompletionModule,
    FavoritesModule,
    ReviewsModule,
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
