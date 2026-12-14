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
import { CreateVoucherDto, QueryVoucherDto, UpdateVoucherDto } from './dto/vouchers.dto';
import { VouchersService } from './vouchers.service';

@ApiTags('Admin - Vouchers')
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
@Controller('admin/vouchers')
export class AdminVouchersController {
  constructor(private readonly vouchersService: VouchersService) {}

  @Post()
  @ApiOperation({ summary: 'A06 — Tạo mã giảm giá mới (Admin)' })
  @ApiCreatedResponse({ description: 'Tạo mã giảm giá thành công' })
  @ApiBadRequestResponse({
    description: 'Dữ liệu giảm giá hoặc khoảng thời gian không hợp lệ',
    type: ErrorResponseDto,
  })
  @ApiConflictResponse({ description: 'Mã giảm giá đã tồn tại', type: ErrorResponseDto })
  create(@Body() dto: CreateVoucherDto) {
    return this.vouchersService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'A06 — Danh sách mã giảm giá (Admin)' })
  @ApiOkResponse({ description: 'Danh sách mã giảm giá kèm phân trang' })
  findAll(@Query() query: QueryVoucherDto) {
    return this.vouchersService.findAll(query);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'A06 — Cập nhật mã giảm giá (Admin)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID mã giảm giá' })
  @ApiOkResponse({ description: 'Cập nhật mã giảm giá thành công' })
  @ApiNotFoundResponse({ description: 'Không tìm thấy mã giảm giá', type: ErrorResponseDto })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateVoucherDto) {
    return this.vouchersService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'A06 — Vô hiệu hóa mã giảm giá (Admin)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID mã giảm giá' })
  @ApiOkResponse({
    description: 'Chuyển trạng thái mã giảm giá sang INACTIVE thành công',
    schema: { example: { message: 'Đã vô hiệu hóa mã giảm giá' } },
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy mã giảm giá', type: ErrorResponseDto })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.vouchersService.remove(id);
  }
}
