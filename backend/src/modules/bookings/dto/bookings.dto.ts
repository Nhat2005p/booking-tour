import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { BookingStatus, PassengerType, PaymentOption } from '../../../common/constants/enums';

export class CreateBookingPassengerDto {
  @ApiProperty({ example: 'Nguyễn Văn A', maxLength: 150 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  fullName: string;

  @ApiPropertyOptional({ example: '1995-05-20', description: 'Date of birth (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional({ example: '079095001234', description: 'CCCD / Passport number' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  idNumber?: string;

  @ApiProperty({ enum: PassengerType, example: PassengerType.ADULT })
  @IsEnum(PassengerType)
  passengerType: PassengerType;

  @ApiPropertyOptional({ example: 'Ăn chay, dị ứng hải sản', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  specialNote?: string;
}

export class CreateBookingDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourScheduleId: number;

  @ApiProperty({ example: 2, minimum: 1, maximum: 10 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  numPeople: number;

  @ApiProperty({ enum: PaymentOption, example: PaymentOption.DEPOSIT })
  @IsEnum(PaymentOption)
  paymentOption: PaymentOption;

  @ApiPropertyOptional({ example: 'SUMMER2026' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  voucherCode?: string;

  @ApiPropertyOptional({ example: 'Yêu cầu phòng tầng cao' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @ApiPropertyOptional({
    type: [CreateBookingPassengerDto],
    description:
      'Detailed list of accompanying passengers (fullName, DOB, CCCD/Passport, passengerType, specialNote). When provided, length must equal numPeople and include at least 1 ADULT.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CreateBookingPassengerDto)
  passengers?: CreateBookingPassengerDto[];
}

export class CancelBookingDto {
  @ApiPropertyOptional({ example: 'Thay đổi lịch trình cá nhân' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  cancelReason?: string;
}

export class QueryBookingDto {
  @ApiPropertyOptional({ enum: BookingStatus })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  toDate?: string;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ example: 10, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;
}

export class AdminQueryBookingDto extends QueryBookingDto {
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourId?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourScheduleId?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;

  @ApiPropertyOptional({
    example: 'BK-2026',
    description: 'Tìm kiếm theo mã đơn, tên/email khách hàng hoặc tên tour',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
