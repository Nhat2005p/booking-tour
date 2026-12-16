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
    if (process.env.NODE_ENV === 'test') {
      return;
    }

    await this.expirationQueue.add(
      'expire-overdue',
      {},
      {
        repeat: { every: 60_000 },
        removeOnComplete: true,
      },
    );

    await this.expirationQueue.add(
      'process-final-payments',
      {},
      {
        repeat: { every: 5 * 60_000 },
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

  @Process('process-final-payments')
  async handleFinalPayments(): Promise<void> {
    const result = await this.bookingsService.processFinalPaymentDeadlines();
    if (result.remindedCount > 0 || result.cancelledCount > 0) {
      this.logger.log(
        `Processed 70% final payments: reminded=${result.remindedCount}, autoCancelled=${result.cancelledCount}`,
      );
    }
  }
}
