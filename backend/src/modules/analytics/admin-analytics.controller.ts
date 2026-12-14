import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../../common/constants/enums';
import { Roles } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto';
import { AnalyticsService } from './analytics.service';
import { OccupancyAnalyticsQueryDto, RevenueAnalyticsQueryDto } from './dto/analytics.dto';

@ApiTags('Admin - Analytics')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/analytics')
export class AdminAnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('revenue')
  @ApiOperation({
    summary: 'N06 (API-042) — Thống kê doanh thu thực thu (PAID - REFUNDED) theo tháng & danh mục',
  })
  @ApiResponse({ status: 200, description: 'Báo cáo doanh thu thực thu' })
  @ApiResponse({ status: 400, description: 'Khoảng ngày không hợp lệ', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Chỉ Admin mới có quyền xem', type: ErrorResponseDto })
  getRevenue(@Query() query: RevenueAnalyticsQueryDto) {
    return this.analyticsService.getRevenueAnalytics(query);
  }

  @Get('deposit-receivables')
  @ApiOperation({
    summary: 'N06 (API-043) — Thống kê công nợ đặt cọc đang chờ đóng nốt 70%',
  })
  @ApiResponse({ status: 200, description: 'Báo cáo công nợ cọc từ các đơn DEPOSITED' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Chỉ Admin mới có quyền xem', type: ErrorResponseDto })
  getDepositReceivables() {
    return this.analyticsService.getDepositReceivables();
  }

  @Get('occupancy')
  @ApiOperation({
    summary:
      'N06 (API-044) — Thống kê tỷ lệ lấp đầy (bookedCount / maxParticipants) các đợt khởi hành',
  })
  @ApiResponse({ status: 200, description: 'Báo cáo tỷ lệ lấp đầy các đợt khởi hành' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Chỉ Admin mới có quyền xem', type: ErrorResponseDto })
  getOccupancy(@Query() query: OccupancyAnalyticsQueryDto) {
    return this.analyticsService.getOccupancyAnalytics(query);
  }
}
