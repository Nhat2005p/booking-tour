import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ValidateVoucherDto } from './dto/vouchers.dto';
import { VouchersService } from './vouchers.service';

@ApiTags('Vouchers')
@ApiBearerAuth()
@Controller('vouchers')
export class VouchersController {
  constructor(private readonly vouchersService: VouchersService) {}

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Kiểm tra hợp lệ & tính số tiền giảm của mã Voucher (QT5)' })
  @ApiResponse({ status: 200, description: 'Mã giảm giá hợp lệ' })
  @ApiResponse({ status: 400, description: 'Mã giảm giá không hợp lệ hoặc hết lượt' })
  validate(@Body() dto: ValidateVoucherDto) {
    return this.vouchersService.validateVoucher(dto);
  }
}
