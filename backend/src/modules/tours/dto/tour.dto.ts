import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { TourStatus } from '../../../common/constants/enums';

export class CreateTourDto {
  @ApiProperty({ description: 'Category ID', example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId: number;

  @ApiProperty({
    description: 'Tour title',
    example: 'Tour Phú Quốc 3N2Đ — Khám phá Nam Đảo',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional({
    description: 'URL-friendly slug (auto-generated uniquely from title if omitted)',
    example: 'tour-phu-quoc-3n2d-kham-pha-nam-dao',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @ApiProperty({
    description: 'Detailed tour description',
    example: 'Hành trình nghỉ dưỡng và lặn ngắm san hô tại Phú Quốc.',
  })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({
    description: 'Day-by-day tour itinerary',
    example: 'Ngày 1: Đón sân bay - Sunset Sanato. Ngày 2: Cano 4 đảo. Ngày 3: Mua sắm - Tiễn bay.',
  })
  @IsString()
  @IsNotEmpty()
  itinerary: string;

  @ApiPropertyOptional({
    description: 'Included services in tour (one item per line)',
    example:
      'Xe du lịch đưa đón theo lịch trình\nKhách sạn 4 sao tiêu chuẩn\nHướng dẫn viên suốt tuyến',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === null || value === undefined ? value : String(value).trim() || null,
  )
  @IsString()
  includedServices?: string | null;

  @ApiPropertyOptional({
    description: 'Excluded services in tour (one item per line)',
    example: 'Vé máy bay khứ hồi\nChi phí cá nhân ngoài chương trình\nThuế VAT',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === null || value === undefined ? value : String(value).trim() || null,
  )
  @IsString()
  excludedServices?: string | null;

  @ApiProperty({ description: 'Base price in VND', example: 4500000 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  basePrice: number;

  @ApiProperty({ description: 'Duration in days', example: 3, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  durationDays: number;

  @ApiPropertyOptional({
    description:
      'Maximum days in advance a user can book before departure (e.g., 30, 60; null = unlimited)',
    example: 60,
    minimum: 1,
    maximum: 365,
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === null || value === undefined || value === '' ? null : Number(value),
  )
  @IsInt()
  @Min(1)
  @Max(365)
  maxAdvanceBookingDays?: number | null;

  @ApiProperty({ description: 'Departure location', example: 'TP. Hồ Chí Minh', maxLength: 150 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  departureLocation: string;

  @ApiProperty({ description: 'Destination', example: 'Phú Quốc', maxLength: 150 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  destination: string;

  @ApiPropertyOptional({
    description: 'Tour publication status',
    enum: TourStatus,
    default: TourStatus.DRAFT,
  })
  @IsOptional()
  @IsEnum(TourStatus)
  status?: TourStatus;
}

export class UpdateTourDto extends PartialType(CreateTourDto) {}

export class AdminToursQueryDto {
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

  @ApiPropertyOptional({ description: 'Search by title, destination or departure location' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Filter by category ID', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number;

  @ApiPropertyOptional({ description: 'Filter by tour status', enum: TourStatus })
  @IsOptional()
  @IsEnum(TourStatus)
  status?: TourStatus;
}

export class PublicToursQueryDto {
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

  @ApiPropertyOptional({ description: 'Search keyword (title, destination, departure location)' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Filter by category ID', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number;

  @ApiPropertyOptional({ description: 'Filter by category slug', example: 'tour-bien-dao' })
  @IsOptional()
  @IsString()
  categorySlug?: string;

  @ApiPropertyOptional({ description: 'Filter by departure location', example: 'TP. Hồ Chí Minh' })
  @IsOptional()
  @IsString()
  departureLocation?: string;

  @ApiPropertyOptional({ description: 'Filter by destination', example: 'Phú Quốc' })
  @IsOptional()
  @IsString()
  destination?: string;

  @ApiPropertyOptional({ description: 'Minimum base price in VND', example: 1000000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({ description: 'Maximum base price in VND', example: 6000000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({
    description: 'Filter tours with open schedules departing from this date (ISO 8601)',
    example: '2026-12-01',
  })
  @IsOptional()
  @IsDateString()
  departureDateFrom?: string;

  @ApiPropertyOptional({
    description: 'Filter tours with open schedules departing up to this date (ISO 8601)',
    example: '2026-12-31',
  })
  @IsOptional()
  @IsDateString()
  departureDateTo?: string;

  @ApiPropertyOptional({
    description: 'Sort field',
    enum: ['createdAt', 'basePrice', 'durationDays'],
    default: 'createdAt',
  })
  @IsOptional()
  @IsIn(['createdAt', 'basePrice', 'durationDays'])
  sortBy: 'createdAt' | 'basePrice' | 'durationDays' = 'createdAt';

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: ['ASC', 'DESC'],
    default: 'DESC',
  })
  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  sortOrder: 'ASC' | 'DESC' = 'DESC';
}
