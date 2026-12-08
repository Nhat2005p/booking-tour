import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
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
