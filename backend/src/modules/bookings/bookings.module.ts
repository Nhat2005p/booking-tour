import { BullModule } from '@nestjs/bull';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking, Payment, TourSchedule, Voucher } from '../../database/entities';
import { MailModule } from '../mail/mail.module';
import { VouchersModule } from '../vouchers/vouchers.module';
import { AdminBookingsController } from './admin-bookings.controller';
import { BookingExpirationProcessor } from './booking-expiration.processor';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Booking, TourSchedule, Voucher, Payment]),
    BullModule.registerQueue({ name: 'booking-expiration' }),
    VouchersModule,
    MailModule,
  ],
  controllers: [BookingsController, AdminBookingsController],
  providers: [BookingsService, BookingExpirationProcessor],
  exports: [BookingsService],
})
export class BookingsModule {}
