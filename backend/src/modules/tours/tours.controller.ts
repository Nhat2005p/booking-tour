import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { PublicToursQueryDto } from './dto/tour.dto';
import { ToursService } from './tours.service';

@ApiTags('Tours')
@Controller('tours')
export class ToursController {
  constructor(private readonly toursService: ToursService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'G04 — Tìm kiếm & lọc Tour đa tiêu chí (danh mục, địa điểm, giá, ngày đi, sắp xếp)',
  })
  @ApiOkResponse({
    description: 'Danh sách Tour đang mở bán (có phân trang & Redis Cache 10 phút)',
  })
  @ApiBadRequestResponse({
    description: 'Khoảng giá (minPrice > maxPrice) hoặc khoảng ngày không hợp lệ',
    type: ErrorResponseDto,
  })
  search(@Query() query: PublicToursQueryDto) {
    return this.toursService.searchPublicTours(query);
  }

  @Public()
  @Get('filters')
  @ApiOperation({
    summary: 'Lấy danh sách điểm khởi hành và điểm đến đang có tour mở bán',
  })
  @ApiOkResponse({
    description: 'Danh sách điểm khởi hành và điểm đến duy nhất từ các tour đang mở bán',
  })
  getFilters() {
    return this.toursService.getPublicFilterOptions();
  }

  @Public()
  @Get(':slug')
  @ApiOperation({
    summary: 'G05 — Chi tiết Tour theo slug (lịch trình, album ảnh, lịch còn chỗ & review)',
  })
  @ApiParam({
    name: 'slug',
    example: 'kham-pha-phu-quoc-3n2d',
    description: 'Slug duy nhất của Tour',
  })
  @ApiOkResponse({
    description: 'Chi tiết Tour kèm ảnh, đợt khởi hành còn chỗ và đánh giá đã duyệt',
  })
  @ApiNotFoundResponse({
    description: 'Không tìm thấy Tour hoặc Tour chưa mở bán',
    type: ErrorResponseDto,
  })
  findBySlug(@Param('slug') slug: string) {
    return this.toursService.findPublicTourBySlug(slug);
  }
}
