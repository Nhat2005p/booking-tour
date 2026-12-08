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
import { CreateVoucherDto, QueryVoucherDto, UpdateVoucherDto } from './dto/vouchers.dto';
import { VouchersService } from './vouchers.service';

@ApiTags('Admin - Vouchers')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/vouchers')
export class AdminVouchersController {
  constructor(private readonly vouchersService: VouchersService) {}

  @Post()
  @ApiOperation({ summary: 'Tạo mã giảm giá mới (Admin)' })
  create(@Body() dto: CreateVoucherDto) {
    return this.vouchersService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Danh sách mã giảm giá (Admin)' })
  findAll(@Query() query: QueryVoucherDto) {
    return this.vouchersService.findAll(query);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cập nhật mã giảm giá (Admin)' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateVoucherDto) {
    return this.vouchersService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Vô hiệu hóa mã giảm giá (Admin)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.vouchersService.remove(id);
  }
}
