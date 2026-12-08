import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/auth.decorators';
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
  search(@Query() query: PublicToursQueryDto) {
    return this.toursService.searchPublicTours(query);
  }
}

