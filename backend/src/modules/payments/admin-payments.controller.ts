import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole } from '../../common/constants/enums';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { AdminQueryPaymentDto, ConfirmRefundDto, RejectPaymentDto } from './dto/payments.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Admin - Payments')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Chưa đăng nhập hoặc JWT không hợp lệ',
  type: ErrorResponseDto,
})
@ApiForbiddenResponse({
  description: 'Chỉ Quản trị viên (ADMIN) được phép truy cập',
  type: ErrorResponseDto,
})
@Roles(UserRole.ADMIN)
@Controller('admin/payments')
export class AdminPaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách giao dịch thanh toán & hoàn tiền có phân trang/lọc/tìm kiếm (Admin)',
  })
  @ApiOkResponse({
    description:
      'Danh sách giao dịch kèm thông tin đơn, khách hàng, meta phân trang và summary chờ duyệt',
  })
  findAll(@Query() query: AdminQueryPaymentDto) {
    return this.paymentsService.findAllForAdmin(query);
  }

  @Patch(':id/verify')
  @ApiOperation({ summary: 'A08 — Xác nhận giao dịch đặt cọc / thanh toán (Admin)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID giao dịch thanh toán' })
  @ApiOkResponse({ description: 'Duyệt thành công, cộng paidAmount và chuyển trạng thái đơn' })
  @ApiBadRequestResponse({
    description: 'Giao dịch không ở trạng thái PENDING hoặc vượt tổng tiền',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy giao dịch', type: ErrorResponseDto })
  verify(@CurrentUser('id') adminId: number, @Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.verifyPayment(adminId, id);
  }

  @Patch(':id/reject')
  @ApiOperation({ summary: 'A09 — Từ chối giao dịch thanh toán không hợp lệ (Admin)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID giao dịch thanh toán' })
  @ApiOkResponse({ description: 'Chuyển trạng thái giao dịch sang FAILED kèm lý do từ chối' })
  @ApiBadRequestResponse({
    description: 'Giao dịch không ở trạng thái PENDING',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy giao dịch', type: ErrorResponseDto })
  reject(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectPaymentDto,
  ) {
    return this.paymentsService.rejectPayment(adminId, id, dto);
  }

  @Patch(':id/refund')
  @ApiOperation({ summary: 'A10 — Xác nhận đã hoàn tiền cho giao dịch REFUND (Admin)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID giao dịch hoàn tiền (REFUND)' })
  @ApiOkResponse({ description: 'Chuyển giao dịch hoàn tiền sang REFUNDED và gửi email thông báo' })
  @ApiBadRequestResponse({
    description: 'Giao dịch không phải REFUND hoặc không ở trạng thái PENDING',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy giao dịch', type: ErrorResponseDto })
  refund(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ConfirmRefundDto,
  ) {
    return this.paymentsService.confirmRefund(adminId, id, dto);
  }
}
