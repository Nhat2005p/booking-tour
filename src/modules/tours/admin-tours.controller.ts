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
import { UserRole } from '../../common/constants/enums';
import { Roles } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { AdminToursQueryDto, CreateTourDto, UpdateTourDto } from './dto/tour.dto';
import { ToursService } from './tours.service';

@ApiTags('Admin - Tours')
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
@Controller('admin/tours')
export class AdminToursController {
  constructor(private readonly toursService: ToursService) {}

  @Get()
  @ApiOperation({ summary: 'A04 — Danh sách Tour cho Admin (tìm kiếm, lọc, phân trang)' })
  @ApiOkResponse({ description: 'Danh sách Tour kèm phân trang và danh mục' })
  findAll(@Query() query: AdminToursQueryDto) {
    return this.toursService.findAllForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'A04 — Chi tiết Tour theo ID (Admin)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID Tour' })
  @ApiOkResponse({ description: 'Chi tiết Tour kèm danh mục và lịch khởi hành' })
  @ApiNotFoundResponse({ description: 'Không tìm thấy Tour', type: ErrorResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.toursService.findOneForAdmin(id);
  }

  @Post()
  @ApiOperation({ summary: 'A04 — Tạo mới Tour du lịch (tự sinh slug duy nhất)' })
  @ApiCreatedResponse({ description: 'Tạo Tour thành công' })
  @ApiBadRequestResponse({ description: 'Dữ liệu đầu vào không hợp lệ', type: ErrorResponseDto })
  @ApiNotFoundResponse({ description: 'Danh mục không tồn tại', type: ErrorResponseDto })
  @ApiConflictResponse({ description: 'Slug đã tồn tại', type: ErrorResponseDto })
  create(@Body() dto: CreateTourDto) {
    return this.toursService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'A04 — Cập nhật thông tin Tour du lịch' })
  @ApiParam({ name: 'id', example: 1, description: 'ID Tour' })
  @ApiOkResponse({ description: 'Cập nhật Tour thành công' })
  @ApiNotFoundResponse({ description: 'Không tìm thấy Tour hoặc danh mục', type: ErrorResponseDto })
  @ApiConflictResponse({ description: 'Slug đã tồn tại', type: ErrorResponseDto })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTourDto) {
    return this.toursService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'A04 — Xóa Tour (QT7: chặn xóa khi còn đơn đặt tour hiệu lực)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID Tour cần xóa' })
  @ApiOkResponse({
    description: 'Xóa Tour thành công',
    schema: { example: { deleted: true, id: 1 } },
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy Tour', type: ErrorResponseDto })
  @ApiConflictResponse({
    description: 'QT7 — Không thể xóa Tour khi vẫn còn đơn PENDING_PAYMENT / DEPOSITED / PAID',
    type: ErrorResponseDto,
  })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.toursService.remove(id);
  }
}
