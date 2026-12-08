import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking, Tour, TourSchedule } from '../../database/entities';
import { AdminSchedulesController } from './admin-schedules.controller';
import { SchedulesService } from './schedules.service';

@Module({
  imports: [TypeOrmModule.forFeature([TourSchedule, Tour, Booking])],
  controllers: [AdminSchedulesController],
  providers: [SchedulesService],
  exports: [SchedulesService],
})
export class SchedulesModule {}

