import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { BookingStatus, TourScheduleStatus } from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import { Booking, TourSchedule } from '../../database/entities';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { TOUR_LIST_CACHE_PATTERN } from '../tours/tour-cache.constants';

export interface CompleteScheduleResult {
  scheduleId: number;
  tourId: number;
  status: TourScheduleStatus;
  completedBookingsCount: number;
}

@Injectable()
export class ScheduleCompletionService {
  private readonly logger = new Logger(ScheduleCompletionService.name);

  constructor(
    private readonly dataSource: DataSource,
    @Optional() private readonly notificationsGateway?: NotificationsGateway,
    @Optional() private readonly redisService?: RedisService,
  ) {}

  private async invalidateTourListCache(): Promise<void> {
    if (!this.redisService) return;
    try {
      await this.redisService.delByPattern(TOUR_LIST_CACHE_PATTERN);
    } catch (err) {
      this.logger.warn(`Failed to invalidate tour list cache: ${(err as Error).message}`);
    }
  }

  async completeSchedule(scheduleId: number): Promise<CompleteScheduleResult> {
    const { result, paidBookings } = await this.dataSource.transaction(async (manager) => {
      const scheduleRepo = manager.getRepository(TourSchedule);
      const bookingRepo = manager.getRepository(Booking);

      const schedule = await scheduleRepo.findOne({
        where: { id: scheduleId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!schedule) {
        throw new NotFoundException({
          errorCode: 'SCHEDULE_NOT_FOUND',
          message: 'Tour schedule not found',
        });
      }

      if (schedule.status === TourScheduleStatus.COMPLETED) {
        throw new ConflictException({
          errorCode: 'SCHEDULE_ALREADY_COMPLETED',
          message: 'Tour schedule is already completed',
        });
      }

      if (new Date(schedule.endDate).getTime() > Date.now()) {
        throw new BadRequestException({
          errorCode: 'SCHEDULE_NOT_ENDED_YET',
          message: 'Cannot complete tour schedule before its end date',
        });
      }

      const unpaidBookingsCount = await bookingRepo.count({
        where: {
          tourScheduleId: schedule.id,
          status: In([BookingStatus.PENDING_PAYMENT, BookingStatus.DEPOSITED]),
        },
      });
      if (unpaidBookingsCount > 0) {
        this.logger.warn(
          `Completing schedule #${schedule.id} while ${unpaidBookingsCount} booking(s) remain in PENDING_PAYMENT or DEPOSITED status`,
        );
      }

      schedule.status = TourScheduleStatus.COMPLETED;
      await scheduleRepo.save(schedule);

      const paidBookings = this.notificationsGateway
        ? await bookingRepo.find({
            where: { tourScheduleId: schedule.id, status: BookingStatus.PAID },
            select: ['id', 'userId', 'bookingCode'],
          })
        : [];

      const updateResult = await bookingRepo.update(
        {
          tourScheduleId: schedule.id,
          status: BookingStatus.PAID,
        },
        {
          status: BookingStatus.COMPLETED,
        },
      );

      return {
        result: {
          scheduleId: Number(schedule.id),
          tourId: Number(schedule.tourId),
          status: TourScheduleStatus.COMPLETED,
          completedBookingsCount: updateResult.affected ?? 0,
        },
        paidBookings,
      };
    });

    for (const b of paidBookings) {
      this.notificationsGateway?.notifyUser(Number(b.userId), {
        type: 'SCHEDULE_COMPLETED',
        title: 'Chuyến đi đã hoàn thành',
        message: `Đơn ${b.bookingCode} đã hoàn tất! Hãy để lại đánh giá trải nghiệm Tour của bạn nhé.`,
        bookingId: Number(b.id),
        bookingCode: b.bookingCode,
        scheduleId: result.scheduleId,
      });
    }

    await this.invalidateTourListCache();

    return result;
  }
}
