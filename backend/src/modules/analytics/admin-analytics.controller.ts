import { Controller, Get, Optional, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { UserRole } from '../../common/constants/enums';
import { Roles } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto';
import { ExportsService } from '../exports/exports.service';
import { AnalyticsService } from './analytics.service';
import { OccupancyAnalyticsQueryDto, RevenueAnalyticsQueryDto } from './dto/analytics.dto';

@ApiTags('Admin - Analytics')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/analytics')
export class AdminAnalyticsController {
  constructor(
    private readonly analyticsService: AnalyticsService,
    @Optional() private readonly exportsService?: ExportsService,
  ) {}

  @Get('overview')
  @ApiOperation({
    summary:
      'N06 — KPI tổng hợp Dashboard (đếm SQL giao dịch chờ duyệt, hoàn tiền chờ, review chờ & khách hoạt động)',
  })
  @ApiResponse({
    status: 200,
    description: 'Số liệu KPI tổng hợp thời gian thực cho Admin Dashboard',
  })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Chỉ Admin mới có quyền xem', type: ErrorResponseDto })
  getOverview() {
    return this.analyticsService.getOverviewKpis();
  }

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

  @Get('revenue/export')
  @ApiOperation({
    summary: 'N06 — Xuất báo cáo doanh thu thực thu (theo tháng & danh mục) ra file Excel (.xlsx)',
  })
  @ApiResponse({ status: 200, description: 'File nhị phân Excel (.xlsx) báo cáo doanh thu' })
  @ApiResponse({ status: 400, description: 'Khoảng ngày không hợp lệ', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Chỉ Admin mới có quyền xuất', type: ErrorResponseDto })
  async exportRevenueExcel(@Query() query: RevenueAnalyticsQueryDto, @Res() res: Response) {
    const report = await this.analyticsService.getRevenueAnalytics(query);
    const exporter = this.exportsService ?? new ExportsService();
    const xlsxBuffer = await exporter.generateRevenueReportExcel(report, query);
    const suffix = query.year
      ? `${query.year}`
      : query.fromDate || query.toDate
        ? `${query.fromDate || 'start'}_to_${query.toDate || 'now'}`
        : 'all';
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="bao-cao-doanh-thu-${suffix}.xlsx"`);
    res.send(xlsxBuffer);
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
