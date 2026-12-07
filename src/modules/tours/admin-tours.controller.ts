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
import { AdminToursQueryDto, CreateTourDto, UpdateTourDto } from './dto/tour.dto';
import { ToursService } from './tours.service';

@ApiTags('Admin - Tours')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/tours')
export class AdminToursController {
  constructor(private readonly toursService: ToursService) {}

  @Get()
  @ApiOperation({ summary: 'A04 — Danh sách Tour cho Admin (tìm kiếm, lọc, phân trang)' })
  findAll(@Query() query: AdminToursQueryDto) {
    return this.toursService.findAllForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'A04 — Chi tiết Tour theo ID (Admin)' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.toursService.findOneForAdmin(id);
  }

  @Post()
  @ApiOperation({ summary: 'A04 — Tạo mới Tour du lịch (tự sinh slug duy nhất)' })
  create(@Body() dto: CreateTourDto) {
    return this.toursService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'A04 — Cập nhật thông tin Tour du lịch' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTourDto) {
    return this.toursService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'A04 — Xóa Tour (QT7: chặn xóa khi còn đơn đặt tour hiệu lực)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.toursService.remove(id);
  }
}

