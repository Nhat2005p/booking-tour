import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../../common/constants/enums';
import { Roles } from '../../common/decorators/auth.decorators';
import { BookingsService } from './bookings.service';
import { AdminQueryBookingDto } from './dto/bookings.dto';

@ApiTags('Admin - Bookings')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/bookings')
export class AdminBookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  @ApiOperation({ summary: 'Lọc toàn bộ đơn đặt tour (Admin)' })
  findAll(@Query() query: AdminQueryBookingDto) {
    return this.bookingsService.findAllForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Xem chi tiết đơn đặt tour (Admin)' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.bookingsService.findOneForAdmin(id);
  }
}
