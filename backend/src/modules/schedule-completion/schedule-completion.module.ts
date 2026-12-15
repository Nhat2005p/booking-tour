import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking, TourSchedule } from '../../database/entities';
import { AdminScheduleCompletionController } from './admin-schedule-completion.controller';
import { ScheduleCompletionService } from './schedule-completion.service';

@Module({
  imports: [TypeOrmModule.forFeature([TourSchedule, Booking])],
  controllers: [AdminScheduleCompletionController],
  providers: [ScheduleCompletionService],
  exports: [ScheduleCompletionService],
})
export class ScheduleCompletionModule {}
