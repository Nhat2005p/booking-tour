import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { TourScheduleStatus } from '../../../common/constants/enums';

export class RevenueAnalyticsQueryDto {
  @ApiPropertyOptional({
    description: 'Filter revenue by calendar year (e.g. 2026)',
    example: 2026,
    minimum: 2000,
    maximum: 2100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;

  @ApiPropertyOptional({
    description: 'Start date (ISO 8601, e.g. 2026-01-01)',
    example: '2026-01-01',
  })
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional({
    description: 'End date (ISO 8601, e.g. 2026-12-31)',
    example: '2026-12-31',
  })
  @IsOptional()
  @IsDateString()
  toDate?: string;
}

export class OccupancyAnalyticsQueryDto {
  @ApiPropertyOptional({
    description: 'Filter occupancy by specific tour ID',
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourId?: number;

  @ApiPropertyOptional({
    description: 'Filter by schedule status',
    enum: TourScheduleStatus,
  })
  @IsOptional()
  @IsEnum(TourScheduleStatus)
  status?: TourScheduleStatus;
}

