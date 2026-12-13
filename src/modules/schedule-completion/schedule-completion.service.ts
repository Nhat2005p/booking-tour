import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { BookingStatus, TourScheduleStatus } from '../../common/constants/enums';
import { Booking, TourSchedule } from '../../database/entities';

export interface CompleteScheduleResult {
  scheduleId: number;
  tourId: number;
  status: TourScheduleStatus;
  completedBookingsCount: number;
}

@Injectable()
export class ScheduleCompletionService {
  private readonly logger = new Logger(ScheduleCompletionService.name);

  constructor(private readonly dataSource: DataSource) {}

  async completeSchedule(scheduleId: number): Promise<CompleteScheduleResult> {
    return this.dataSource.transaction(async (manager) => {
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
        scheduleId: Number(schedule.id),
        tourId: Number(schedule.tourId),
        status: TourScheduleStatus.COMPLETED,
        completedBookingsCount: updateResult.affected ?? 0,
      };
    });
  }
}
