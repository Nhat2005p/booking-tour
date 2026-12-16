import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { TourScheduleStatus } from '../../../common/constants/enums';

export class CreateScheduleDto {
  @ApiProperty({ description: 'Tour ID', example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourId: number;

  @ApiProperty({
    description: 'Departure date/time (ISO 8601)',
    example: '2026-12-20T07:00:00.000Z',
  })
  @IsDateString()
  startDate: string;

  @ApiProperty({
    description: 'Return date/time (ISO 8601, must be after startDate)',
    example: '2026-12-22T18:00:00.000Z',
  })
  @IsDateString()
  endDate: string;

  @ApiProperty({ description: 'Schedule adult price in VND', example: 4500000 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price: number;

  @ApiPropertyOptional({
    description: 'Child price in VND (defaults to 70% of adult price if omitted/null)',
    example: 3150000,
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === null || value === undefined || value === '' ? null : Number(value),
  )
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  childPrice?: number | null;

  @ApiPropertyOptional({
    description: 'Infant price/surcharge in VND (defaults to 0 / free if omitted/null)',
    example: 0,
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === null || value === undefined || value === '' ? null : Number(value),
  )
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  infantPrice?: number | null;

  @ApiProperty({ description: 'Maximum participants for this departure', example: 20, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxParticipants: number;

  @ApiPropertyOptional({
    description: 'Schedule status',
    enum: TourScheduleStatus,
    default: TourScheduleStatus.OPEN,
  })
  @IsOptional()
  @IsEnum(TourScheduleStatus)
  status?: TourScheduleStatus;
}

export class UpdateScheduleDto extends PartialType(
  OmitType(CreateScheduleDto, ['tourId'] as const),
) {}

export class AdminSchedulesQueryDto {
  @ApiPropertyOptional({ description: 'Page number', example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ description: 'Items per page', example: 10, default: 10, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;

  @ApiPropertyOptional({ description: 'Filter by Tour ID', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourId?: number;

  @ApiPropertyOptional({ description: 'Filter by schedule status', enum: TourScheduleStatus })
  @IsOptional()
  @IsEnum(TourScheduleStatus)
  status?: TourScheduleStatus;

  @ApiPropertyOptional({ description: 'Search by tour title or destination', example: 'Phú Quốc' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter schedules departing on or after this date (ISO 8601)',
    example: '2026-12-01',
  })
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional({
    description: 'Filter schedules departing on or before this date (ISO 8601)',
    example: '2026-12-31',
  })
  @IsOptional()
  @IsDateString()
  toDate?: string;
}
