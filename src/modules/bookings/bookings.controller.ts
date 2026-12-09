import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../../common/constants/enums';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { BookingsService } from './bookings.service';
import { CancelBookingDto, CreateBookingDto, QueryBookingDto } from './dto/bookings.dto';

@ApiTags('Bookings')
@ApiBearerAuth()
@Roles(UserRole.USER)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) { }

  @Post()
  @ApiOperation({ summary: 'Tạo đơn đặt tour mới (QT1, QT2, QT3, QT5)' })
  create(@CurrentUser('id') userId: number, @Body() dto: CreateBookingDto) {
    return this.bookingsService.createBooking(userId, dto);
  }

  @Get('me')
  @ApiOperation({ summary: 'Xem danh sách đơn đặt tour của chính mình' })
  findMyBookings(@CurrentUser('id') userId: number, @Query() query: QueryBookingDto) {
    return this.bookingsService.findMyBookings(userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Xem chi tiết đơn đặt tour của chính mình' })
  findOne(@CurrentUser('id') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.bookingsService.findOneForUser(userId, id);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Hủy đơn đặt tour & tính hoàn tiền (QT4)' })
  cancel(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelBookingDto,
  ) {
    return this.bookingsService.cancelBooking(userId, id, dto);
  }
}
