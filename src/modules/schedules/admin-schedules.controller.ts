import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../../common/constants/enums';
import { Roles } from '../../common/decorators/auth.decorators';
import { AdminSchedulesQueryDto, CreateScheduleDto, UpdateScheduleDto } from './dto/schedule.dto';
import { SchedulesService } from './schedules.service';

@ApiTags('Admin - Schedules')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/schedules')
export class AdminSchedulesController {
  constructor(private readonly schedulesService: SchedulesService) {}

  @Get()
  @ApiOperation({ summary: 'A05 — Danh sách đợt khởi hành (lọc theo tourId, status, phân trang)' })
  findAll(@Query() query: AdminSchedulesQueryDto) {
    return this.schedulesService.findAllForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'A05 — Chi tiết đợt khởi hành theo ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.schedulesService.findOneForAdmin(id);
  }

  @Post()
  @ApiOperation({ summary: 'A05 — Tạo mới đợt khởi hành cho Tour' })
  create(@Body() dto: CreateScheduleDto) {
    return this.schedulesService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'A05 — Cập nhật đợt khởi hành' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateScheduleDto) {
    return this.schedulesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'A05 — Xóa đợt khởi hành (QT7: chặn xóa khi còn đơn hiệu lực)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.schedulesService.remove(id);
  }
}

