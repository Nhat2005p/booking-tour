import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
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
  status?: TourStatus = TourStatus.DRAFT;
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
