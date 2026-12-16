import {
  Body,
  Controller,
  Get,
  Optional,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Response } from 'express';
import { UserRole } from '../../common/constants/enums';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { ExportsService } from '../exports/exports.service';
import { BookingsService } from './bookings.service';
import { CancelBookingDto, CreateBookingDto, QueryBookingDto } from './dto/bookings.dto';

@ApiTags('Bookings')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Chưa đăng nhập hoặc JWT không hợp lệ',
  type: ErrorResponseDto,
})
@ApiForbiddenResponse({
  description: 'Không có quyền thực hiện thao tác trên đơn đặt tour này',
  type: ErrorResponseDto,
})
@Roles(UserRole.USER, UserRole.ADMIN)
@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly bookingsService: BookingsService,
    @Optional() private readonly exportsService?: ExportsService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'U07 — Tạo đơn đặt tour mới (khóa dòng FOR UPDATE — QT1, QT2, QT3, QT5)',
  })
  @ApiCreatedResponse({ description: 'Tạo đơn thành công, tính cọc 30% và giữ chỗ 24 giờ' })
  @ApiBadRequestResponse({
    description:
      'Vi phạm điều kiện đặt tour (số người, hạn 24h trước ngày đi, voucher không hợp lệ)',
    type: ErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'Đợt khởi hành đã hết chỗ (chống overbooking QT1)',
    type: ErrorResponseDto,
  })
  create(@CurrentUser('id') userId: number, @Body() dto: CreateBookingDto) {
    return this.bookingsService.createBooking(userId, dto);
  }

  @Get('me')
  @ApiOperation({ summary: 'U08 — Xem danh sách đơn đặt tour của chính mình' })
  @ApiOkResponse({ description: 'Danh sách đơn đặt tour cá nhân kèm phân trang' })
  findMyBookings(@CurrentUser('id') userId: number, @Query() query: QueryBookingDto) {
    return this.bookingsService.findMyBookings(userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'U08 — Xem chi tiết đơn đặt tour của chính mình' })
  @ApiParam({ name: 'id', example: 1, description: 'ID đơn đặt tour' })
  @ApiOkResponse({ description: 'Chi tiết đơn đặt tour kèm lịch sử giao dịch và voucher' })
  @ApiForbiddenResponse({
    description: 'Không được phép xem đơn của người dùng khác',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đơn đặt tour', type: ErrorResponseDto })
  findOne(@CurrentUser('id') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.bookingsService.findOneForUser(userId, id);
  }

  @Get(':id/invoice/pdf')
  @ApiOperation({ summary: 'Xuất hóa đơn PDF đơn đặt tour & lịch sử thanh toán của chính mình' })
  @ApiParam({ name: 'id', example: 1, description: 'ID đơn đặt tour' })
  @ApiOkResponse({ description: 'File PDF hóa đơn đặt tour' })
  @ApiForbiddenResponse({
    description: 'Không được phép xuất hóa đơn của người dùng khác',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đơn đặt tour', type: ErrorResponseDto })
  async downloadInvoicePdf(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const booking = await this.bookingsService.findOneForUser(userId, id);
    const exporter = this.exportsService ?? new ExportsService();
    const pdfBuffer = await exporter.generateBookingInvoicePdf(booking);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="hoa-don-${booking.bookingCode}.pdf"`,
    );
    res.send(pdfBuffer);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'U11 — Hủy đơn đặt tour, nhả chỗ & tự động tính hoàn tiền (QT4)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID đơn đặt tour cần hủy' })
  @ApiOkResponse({
    description: 'Hủy đơn thành công, trả về booking, refundAmount và refundPayment (nếu có)',
  })
  @ApiBadRequestResponse({
    description: 'Không thể hủy đơn đã hoàn thành, đã hủy hoặc đã quá ngày khởi hành',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đơn đặt tour', type: ErrorResponseDto })
  cancel(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelBookingDto,
  ) {
    return this.bookingsService.cancelBooking(userId, id, dto);
  }
}
