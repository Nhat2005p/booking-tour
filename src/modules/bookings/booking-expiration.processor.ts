import { InjectQueue, Process, Processor } from '@nestjs/bull';
import { Logger, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bull';
import { BookingsService } from './bookings.service';

@Processor('booking-expiration')
export class BookingExpirationProcessor implements OnModuleInit {
  private readonly logger = new Logger(BookingExpirationProcessor.name);

  constructor(
    @InjectQueue('booking-expiration') private readonly expirationQueue: Queue,
    private readonly bookingsService: BookingsService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.expirationQueue.add(
      'expire-overdue',
      {},
      {
        repeat: { every: 60_000 },
        removeOnComplete: true,
      },
    );
  }

  @Process('expire-overdue')
  async handleExpireOverdue(): Promise<void> {
    const count = await this.bookingsService.expireOverdueBookings();
    if (count > 0) {
      this.logger.log(`Expired ${count} overdue PENDING_PAYMENT bookings`);
    }
  }
}
