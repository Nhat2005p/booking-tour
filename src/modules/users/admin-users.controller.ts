import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../../common/constants/enums';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { AdminUsersQueryDto, UpdateUserStatusDto } from './dto/users.dto';
import { UsersService } from './users.service';

@ApiTags('Admin - Users')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'A01 — Danh sách người dùng (tìm kiếm, lọc, phân trang)' })
  findAll(@Query() query: AdminUsersQueryDto) {
    return this.usersService.findAllForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'A01 — Xem chi tiết người dùng theo ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOneForAdmin(id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'A02 — Khóa / Mở khóa tài khoản người dùng (QT8)' })
  updateStatus(
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.usersService.updateUserStatus(adminId, id, dto);
  }
}
