import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Optional,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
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
import { Roles } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { ExportsService } from '../exports/exports.service';
import { BookingsService } from './bookings.service';
import { AdminQueryBookingDto } from './dto/bookings.dto';

@ApiTags('Admin - Bookings')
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
@Controller('admin/bookings')
export class AdminBookingsController {
  constructor(
    private readonly bookingsService: BookingsService,
    @Optional() private readonly exportsService?: ExportsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'A07 — Lọc toàn bộ đơn đặt tour (Admin)' })
  @ApiOkResponse({
    description: 'Danh sách toàn bộ đơn đặt tour kèm user, tourSchedule và payments',
  })
  findAll(@Query() query: AdminQueryBookingDto) {
    return this.bookingsService.findAllForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'A07 — Xem chi tiết đơn đặt tour (Admin)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID đơn đặt tour' })
  @ApiOkResponse({ description: 'Chi tiết đầy đủ đơn đặt tour' })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đơn đặt tour', type: ErrorResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.bookingsService.findOneForAdmin(id);
  }

  @Get(':id/invoice/pdf')
  @ApiOperation({ summary: 'Xuất hóa đơn PDF đơn đặt tour & thanh toán (Admin)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID đơn đặt tour' })
  @ApiOkResponse({ description: 'File PDF hóa đơn đặt tour' })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đơn đặt tour', type: ErrorResponseDto })
  async downloadInvoicePdf(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const booking = await this.bookingsService.findOneForAdmin(id);
    const exporter = this.exportsService ?? new ExportsService();
    const pdfBuffer = await exporter.generateBookingInvoicePdf(booking);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="hoa-don-${booking.bookingCode}.pdf"`,
    );
    res.send(pdfBuffer);
  }

  @Post('process-final-payments')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Quét ngay hạn đóng nốt 70%: gửi email nhắc hạn (3–5 ngày trước đi) & tự động hủy đơn quá hạn (< 3 ngày)',
  })
  @ApiOkResponse({
    description: 'Kết quả số đơn đã gửi nhắc hạn và số đơn đã tự động hủy quá hạn cọc 70%',
    schema: { example: { remindedCount: 2, cancelledCount: 1 } },
  })
  processFinalPayments() {
    return this.bookingsService.processFinalPaymentDeadlines();
  }
}
