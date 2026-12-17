import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import {
  CreatePaymentDto,
  CreateVnpayPaymentDto,
  MockWebhookDto,
  SimulateGatewayPaymentDto,
} from './dto/payments.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('bookings/:id/payments')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'U09 — Tạo yêu cầu đặt cọc 30% / thanh toán 100% / thanh toán 70% còn lại (QT3)',
  })
  @ApiParam({ name: 'id', example: 1, description: 'ID đơn đặt tour' })
  @ApiCreatedResponse({ description: 'Tạo yêu cầu giao dịch PENDING thành công' })
  @ApiBadRequestResponse({
    description: 'Số tiền không khớp cọc 30%/phần còn lại hoặc quá hạn đóng 70% (< 3 ngày)',
    type: ErrorResponseDto,
  })
  @ApiUnauthorizedResponse({ description: 'Chưa đăng nhập', type: ErrorResponseDto })
  @ApiForbiddenResponse({
    description: 'Không phải chủ sở hữu đơn đặt tour',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đơn đặt tour', type: ErrorResponseDto })
  createPayment(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) bookingId: number,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.paymentsService.createPayment(userId, bookingId, dto);
  }

  @Get('bookings/:id/payments')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'U10 — Xem lịch sử giao dịch thanh toán của đơn đặt tour' })
  @ApiParam({ name: 'id', example: 1, description: 'ID đơn đặt tour' })
  @ApiOkResponse({ description: 'Danh sách giao dịch thanh toán sắp xếp mới nhất trước' })
  @ApiUnauthorizedResponse({ description: 'Chưa đăng nhập', type: ErrorResponseDto })
  @ApiForbiddenResponse({
    description: 'Không phải chủ sở hữu đơn đặt tour',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đơn đặt tour', type: ErrorResponseDto })
  findByBooking(@CurrentUser('id') userId: number, @Param('id', ParseIntPipe) bookingId: number) {
    return this.paymentsService.findByBookingForUser(userId, bookingId);
  }

  @Post('bookings/:id/payments/mock-gateway')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Thanh toán tức thì qua Cổng thanh toán giả lập (VNPay/MoMo) — tự ký & xác thực Webhook HMAC-SHA256',
  })
  @ApiParam({ name: 'id', example: 1, description: 'ID đơn đặt tour' })
  @ApiOkResponse({
    description: 'Thanh toán thành công, tự động cập nhật trạng thái đơn DEPOSITED / PAID',
  })
  @ApiForbiddenResponse({
    description: 'Không phải chủ sở hữu đơn đặt tour',
    type: ErrorResponseDto,
  })
  simulateGatewayPayment(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) bookingId: number,
    @Body() dto: SimulateGatewayPaymentDto,
  ) {
    return this.paymentsService.simulateGatewayPayment(userId, bookingId, dto);
  }

  @Post('bookings/:id/payments/vnpay')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Tạo URL thanh toán VNPay Sandbox (HMAC-SHA512)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID đơn đặt tour' })
  createVnpayUrl(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) bookingId: number,
    @Ip() ip: string,
    @Body() dto: CreateVnpayPaymentDto,
  ) {
    return this.paymentsService.createVnpayUrl(userId, bookingId, ip, dto);
  }

  @Public()
  @Get('payments/vnpay-return')
  @ApiOperation({ summary: 'Xác thực & xử lý kết quả VNPay Sandbox Return URL' })
  handleVnpayReturn(@Query() query: Record<string, string | undefined>) {
    return this.paymentsService.handleVnpayReturn(query);
  }

  @Public()
  @Get('payments/vnpay-ipn')
  @ApiOperation({ summary: 'VNPay Sandbox IPN Callback' })
  handleVnpayIpn(@Query() query: Record<string, string | undefined>) {
    return this.paymentsService.handleVnpayIpn(query);
  }

  @Public()
  @Post('payments/webhook/mock')
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'x-webhook-signature', required: true, description: 'HMAC-SHA256 signature' })
  @ApiOperation({ summary: 'N04 — Mock Payment Webhook (HMAC Signature + Idempotency Key)' })
  @ApiOkResponse({
    description: 'Xử lý webhook thành công (hoặc trả lại kết quả cũ nếu trùng Idempotency Key)',
  })
  @ApiUnauthorizedResponse({
    description: 'Chữ ký HMAC-SHA256 không hợp lệ',
    type: ErrorResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Payload hoặc trạng thái đơn không hợp lệ',
    type: ErrorResponseDto,
  })
  handleMockWebhook(
    @Headers('x-webhook-signature') signature: string | undefined,
    @Body() dto: MockWebhookDto,
  ) {
    return this.paymentsService.handleMockWebhook(signature, dto);
  }
}
