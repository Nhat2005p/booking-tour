import { Controller, HttpCode, HttpStatus, Param, ParseIntPipe, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../../common/constants/enums';
import { Roles } from '../../common/decorators/auth.decorators';
import { ScheduleCompletionService } from './schedule-completion.service';

@ApiTags('Admin - Schedules')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/schedules')
export class AdminScheduleCompletionController {
  constructor(private readonly scheduleCompletionService: ScheduleCompletionService) {}

  @Patch(':id/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'A11 — Admin xác nhận hoàn thành chuyến đi (chuyển các đơn PAID sang COMPLETED)',
  })
  @ApiResponse({ status: 200, description: 'Xác nhận hoàn thành chuyến đi thành công' })
  @ApiResponse({ status: 400, description: 'Chuyến đi chưa kết thúc (trước end_date)' })
  @ApiResponse({ status: 403, description: 'Chỉ Admin mới có quyền thực hiện' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy đợt khởi hành' })
  @ApiResponse({ status: 409, description: 'Đợt khởi hành đã hoàn thành trước đó' })
  completeSchedule(@Param('id', ParseIntPipe) id: number) {
    return this.scheduleCompletionService.completeSchedule(id);
  }
}
