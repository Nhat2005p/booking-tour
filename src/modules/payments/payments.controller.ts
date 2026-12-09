import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { CreatePaymentDto, MockWebhookDto } from './dto/payments.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('bookings/:id/payments')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo yêu cầu đặt cọc 30% / thanh toán 100% / thanh toán 70% còn lại (QT3)',
  })
  createPayment(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) bookingId: number,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.paymentsService.createPayment(userId, bookingId, dto);
  }

  @Get('bookings/:id/payments')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xem lịch sử giao dịch thanh toán của đơn đặt tour' })
  findByBooking(@CurrentUser('id') userId: number, @Param('id', ParseIntPipe) bookingId: number) {
    return this.paymentsService.findByBookingForUser(userId, bookingId);
  }

  @Public()
  @Post('payments/webhook/mock')
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'x-webhook-signature', required: true, description: 'HMAC-SHA256 signature' })
  @ApiOperation({ summary: 'Mock Payment Webhook (HMAC Signature + Idempotency Key)' })
  handleMockWebhook(
    @Headers('x-webhook-signature') signature: string | undefined,
    @Body() dto: MockWebhookDto,
  ) {
    return this.paymentsService.handleMockWebhook(signature, dto);
  }
}
