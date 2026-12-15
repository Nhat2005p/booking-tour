import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Optional,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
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
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Response } from 'express';
import { UserRole } from '../../common/constants/enums';
import { Roles } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { ExportsService } from '../exports/exports.service';
import { AdminSchedulesQueryDto, CreateScheduleDto, UpdateScheduleDto } from './dto/schedule.dto';
import { SchedulesService } from './schedules.service';

@ApiTags('Admin - Schedules')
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
@Controller('admin/schedules')
export class AdminSchedulesController {
  constructor(
    private readonly schedulesService: SchedulesService,
    @Optional() private readonly exportsService?: ExportsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'A05 — Danh sách đợt khởi hành (lọc theo tourId, status, phân trang)' })
  @ApiOkResponse({ description: 'Danh sách đợt khởi hành kèm availableSlots và phân trang' })
  findAll(@Query() query: AdminSchedulesQueryDto) {
    return this.schedulesService.findAllForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'A05 — Chi tiết đợt khởi hành theo ID' })
  @ApiParam({ name: 'id', example: 1, description: 'ID đợt khởi hành' })
  @ApiOkResponse({ description: 'Chi tiết đợt khởi hành kèm availableSlots' })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đợt khởi hành', type: ErrorResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.schedulesService.findOneForAdmin(id);
  }

  @Post()
  @ApiOperation({ summary: 'A05 — Tạo mới đợt khởi hành cho Tour' })
  @ApiCreatedResponse({ description: 'Tạo đợt khởi hành thành công' })
  @ApiBadRequestResponse({
    description: 'Ngày kết thúc phải sau ngày khởi hành',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy Tour', type: ErrorResponseDto })
  create(@Body() dto: CreateScheduleDto) {
    return this.schedulesService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'A05 — Cập nhật đợt khởi hành' })
  @ApiParam({ name: 'id', example: 1, description: 'ID đợt khởi hành' })
  @ApiOkResponse({ description: 'Cập nhật đợt khởi hành thành công' })
  @ApiBadRequestResponse({
    description: 'Ngày không hợp lệ hoặc maxParticipants < bookedCount',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đợt khởi hành', type: ErrorResponseDto })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateScheduleDto) {
    return this.schedulesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'A05 — Xóa đợt khởi hành (QT7: chặn xóa khi còn đơn hiệu lực)' })
  @ApiParam({ name: 'id', example: 1, description: 'ID đợt khởi hành cần xóa' })
  @ApiOkResponse({
    description: 'Xóa đợt khởi hành thành công',
    schema: { example: { deleted: true, id: 1 } },
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đợt khởi hành', type: ErrorResponseDto })
  @ApiConflictResponse({
    description: 'QT7 — Không thể xóa đợt khởi hành vì còn đơn đang hiệu lực',
    type: ErrorResponseDto,
  })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.schedulesService.remove(id);
  }

  @Get(':id/passengers')
  @ApiOperation({
    summary: 'Xuất danh sách hành khách (đoàn & bảo hiểm du lịch) theo đợt khởi hành',
  })
  @ApiParam({ name: 'id', example: 1, description: 'ID đợt khởi hành' })
  @ApiOkResponse({ description: 'Danh sách hành khách kèm thông tin booking của đợt khởi hành' })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đợt khởi hành', type: ErrorResponseDto })
  getPassengersManifest(@Param('id', ParseIntPipe) id: number) {
    return this.schedulesService.getPassengersManifest(id);
  }

  @Get(':id/passengers/export')
  @ApiOperation({
    summary: 'Xuất file Excel (.xlsx) hoặc PDF danh sách đoàn hành khách theo đợt khởi hành',
  })
  @ApiParam({ name: 'id', example: 1, description: 'ID đợt khởi hành' })
  @ApiQuery({
    name: 'format',
    required: false,
    enum: ['xlsx', 'pdf'],
    description: 'Định dạng file xuất (mặc định: xlsx)',
  })
  @ApiOkResponse({ description: 'File nhị phân Excel (.xlsx) hoặc PDF danh sách đoàn' })
  async exportPassengersManifest(
    @Param('id', ParseIntPipe) id: number,
    @Query('format') format: string = 'xlsx',
    @Res() res: Response,
  ) {
    const normalizedFormat = (format || 'xlsx').toLowerCase();
    if (normalizedFormat !== 'xlsx' && normalizedFormat !== 'pdf') {
      throw new BadRequestException({
        errorCode: 'INVALID_EXPORT_FORMAT',
        message: 'format must be either xlsx or pdf',
      });
    }

    const manifest = await this.schedulesService.getPassengersManifest(id);
    const exporter = this.exportsService ?? new ExportsService();

    if (normalizedFormat === 'pdf') {
      const pdfBuffer = await exporter.generatePassengerManifestPdf(manifest);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="danh-sach-doan-dot-${id}.pdf"`);
      res.send(pdfBuffer);
      return;
    }

    const xlsxBuffer = await exporter.generatePassengerManifestExcel(manifest);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="danh-sach-doan-dot-${id}.xlsx"`);
    res.send(xlsxBuffer);
  }
}
