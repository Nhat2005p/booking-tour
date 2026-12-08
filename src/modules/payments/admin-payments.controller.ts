import { Body, Controller, Param, ParseIntPipe, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../../common/constants/enums';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ConfirmRefundDto, RejectPaymentDto } from './dto/payments.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Admin - Payments')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/payments')
export class AdminPaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Patch(':id/verify')
  @ApiOperation({ summary: 'Xác nhận giao dịch đặt cọc / thanh toán (Admin)' })
  verify(@CurrentUser('id') adminId: number, @Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.verifyPayment(adminId, id);
  }

  @Patch(':id/reject')
  @ApiOperation({ summary: 'Từ chối giao dịch thanh toán không hợp lệ (Admin)' })
  reject(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectPaymentDto,
  ) {
    return this.paymentsService.rejectPayment(adminId, id, dto);
  }

  @Patch(':id/refund')
  @ApiOperation({ summary: 'Xác nhận đã hoàn tiền cho giao dịch REFUND (Admin)' })
  refund(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ConfirmRefundDto,
  ) {
    return this.paymentsService.confirmRefund(adminId, id, dto);
  }
}
