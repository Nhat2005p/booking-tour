import { Controller, Delete, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách thông báo gần nhất của người dùng hiện tại' })
  @ApiQuery({ name: 'limit', required: false, example: 30 })
  @ApiOkResponse({ description: 'Danh sách thông báo và số lượng chưa đọc' })
  findMyNotifications(@CurrentUser('id') userId: number, @Query('limit') limit?: string) {
    return this.notificationsService.findForUser(userId, limit ? Number(limit) : 30);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Đánh dấu tất cả thông báo là đã đọc' })
  @ApiOkResponse({ description: 'Đã đánh dấu đọc toàn bộ thông báo' })
  markAllRead(@CurrentUser('id') userId: number) {
    return this.notificationsService.markAllRead(userId);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Đánh dấu một thông báo cụ thể là đã đọc' })
  @ApiOkResponse({ description: 'Đã đánh dấu đọc thông báo' })
  markRead(@CurrentUser('id') userId: number, @Param('id') id: string) {
    return this.notificationsService.markRead(userId, id);
  }

  @Delete()
  @ApiOperation({ summary: 'Xóa toàn bộ thông báo của người dùng hiện tại' })
  @ApiOkResponse({ description: 'Đã xóa toàn bộ thông báo' })
  clearAll(@CurrentUser('id') userId: number) {
    return this.notificationsService.clearAll(userId);
  }
}

