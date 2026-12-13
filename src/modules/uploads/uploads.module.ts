import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Attachment, Tour } from '../../database/entities';
import { AdminTourImagesController } from './admin-tour-images.controller';
import { UploadsService } from './uploads.service';

@Module({
  imports: [TypeOrmModule.forFeature([Attachment, Tour])],
  controllers: [AdminTourImagesController],
  providers: [UploadsService],
  exports: [UploadsService],
})
export class UploadsModule {}

