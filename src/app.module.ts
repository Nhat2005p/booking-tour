import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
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

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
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
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
