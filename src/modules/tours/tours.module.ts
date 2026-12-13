import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Attachment, Booking, Category, Review, Tour, TourSchedule } from '../../database/entities';
import { AdminToursController } from './admin-tours.controller';
import { ToursController } from './tours.controller';
import { ToursService } from './tours.service';

@Module({
  imports: [TypeOrmModule.forFeature([Tour, Category, Booking, TourSchedule, Attachment, Review])],
  controllers: [ToursController, AdminToursController],
  providers: [ToursService],
  exports: [ToursService],
})
export class ToursModule {}
