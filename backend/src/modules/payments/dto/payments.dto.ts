import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PaymentMethod, PaymentStatus, PaymentType } from '../../../common/constants/enums';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class CreatePaymentDto {
  @ApiProperty({ enum: [PaymentType.DEPOSIT, PaymentType.FINAL_PAYMENT, PaymentType.FULL_PAYMENT] })
  @IsEnum(PaymentType)
  paymentType: PaymentType;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.BANK_TRANSFER })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiProperty({ example: 1500000 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiPropertyOptional({ example: 'VCB-123456789' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  transactionRef?: string;

  @ApiPropertyOptional({ example: 'Chuyển khoản đặt cọc tour' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @ApiPropertyOptional({ example: '/uploads/proof-123.png' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  proofUrl?: string;
}

export class RejectPaymentDto {
  @ApiProperty({ example: 'Không tìm thấy giao dịch trong sao kê ngân hàng' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  note: string;
}

export class ConfirmRefundDto {
  @ApiProperty({ example: 'REF-VCB-987654' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  transactionRef: string;

  @ApiPropertyOptional({ example: 'Đã hoàn tiền qua chuyển khoản' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class MockWebhookDto {
  @ApiProperty({ example: 'BK-M1A2B3-XYZ1' })
  @IsString()
  @IsNotEmpty()
  bookingCode: string;

  @ApiProperty({ enum: [PaymentType.DEPOSIT, PaymentType.FINAL_PAYMENT, PaymentType.FULL_PAYMENT] })
  @IsEnum(PaymentType)
  paymentType: PaymentType;

  @ApiProperty({ example: 1500000 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty({ example: 'idem-key-001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  idempotencyKey: string;

  @ApiProperty({ example: 'GW-TXN-999999' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  transactionRef: string;
}

export class SimulateGatewayPaymentDto {
  @ApiProperty({ enum: [PaymentType.DEPOSIT, PaymentType.FINAL_PAYMENT, PaymentType.FULL_PAYMENT] })
  @IsEnum(PaymentType)
  paymentType: PaymentType;

  @ApiProperty({ example: 1500000 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiPropertyOptional({ example: 'VNPAY', enum: ['VNPAY', 'MOMO'] })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  provider?: string;

  @ApiPropertyOptional({ example: 'idem-gw-001' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  idempotencyKey?: string;
}

export class AdminQueryPaymentDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: PaymentStatus })
  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: PaymentStatus;

  @ApiPropertyOptional({ enum: PaymentType })
  @IsOptional()
  @IsEnum(PaymentType)
  paymentType?: PaymentType;

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({
    example: 'BK-2026',
    description:
      'Tìm kiếm theo mã đơn, ID booking, mã giao dịch, mã tham chiếu, tên hoặc email khách hàng',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class CreateVnpayPaymentDto {
  @ApiProperty({ enum: [PaymentType.DEPOSIT, PaymentType.FINAL_PAYMENT, PaymentType.FULL_PAYMENT] })
  @IsEnum(PaymentType)
  paymentType: PaymentType;

  @ApiProperty({ example: 1500000 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiPropertyOptional({ example: 'NCB', description: 'Mã ngân hàng VNPay (tùy chọn)' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  bankCode?: string;
}
