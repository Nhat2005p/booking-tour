import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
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
import { UserRole } from '../../common/constants/enums';
import { Roles } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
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
  constructor(private readonly bookingsService: BookingsService) {}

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
}
