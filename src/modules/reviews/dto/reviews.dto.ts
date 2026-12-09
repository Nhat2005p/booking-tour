import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ReviewStatus } from '../../../common/constants/enums';
import { PaginationQueryDto } from '../../../common/dto';

export const REVIEW_COMMENT_MAX_LENGTH = 2000;

export class CreateReviewDto {
  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiProperty({ example: 'Chuyến đi rất tuyệt vời, hướng dẫn viên nhiệt tình!' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(REVIEW_COMMENT_MAX_LENGTH)
  comment: string;

  @ApiPropertyOptional({
    description: 'Optional specific COMPLETED booking ID; auto-selected if omitted',
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookingId?: number;
}

export class ModerateReviewDto {
  @ApiProperty({ enum: [ReviewStatus.APPROVED, ReviewStatus.HIDDEN] })
  @IsIn([ReviewStatus.APPROVED, ReviewStatus.HIDDEN])
  status: ReviewStatus.APPROVED | ReviewStatus.HIDDEN;
}

export class AdminReviewsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ReviewStatus })
  @IsOptional()
  @IsEnum(ReviewStatus)
  status?: ReviewStatus;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourId?: number;
}
