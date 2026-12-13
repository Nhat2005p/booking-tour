import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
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
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { AdminUsersQueryDto, UpdateUserStatusDto } from './dto/users.dto';
import { UsersService } from './users.service';

@ApiTags('Admin - Users')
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
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'A01 — Danh sách người dùng (tìm kiếm, lọc, phân trang)' })
  @ApiOkResponse({ description: 'Danh sách người dùng kèm phân trang' })
  findAll(@Query() query: AdminUsersQueryDto) {
    return this.usersService.findAllForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'A01 — Xem chi tiết người dùng theo ID' })
  @ApiParam({ name: 'id', example: 2, description: 'ID người dùng' })
  @ApiOkResponse({ description: 'Chi tiết hồ sơ người dùng (không lộ passwordHash)' })
  @ApiNotFoundResponse({ description: 'Không tìm thấy người dùng', type: ErrorResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOneForAdmin(id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'A02 — Khóa / Mở khóa tài khoản người dùng (QT8)' })
  @ApiParam({ name: 'id', example: 2, description: 'ID người dùng' })
  @ApiOkResponse({
    description: 'Cập nhật trạng thái tài khoản & thu hồi Refresh Token nếu LOCKED',
  })
  @ApiBadRequestResponse({
    description: 'Không thể tự khóa tài khoản đang đăng nhập',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy người dùng', type: ErrorResponseDto })
  updateStatus(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.usersService.updateUserStatus(adminId, id, dto);
  }
}
