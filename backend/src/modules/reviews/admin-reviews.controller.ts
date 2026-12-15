import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../../common/constants/enums';
import { Roles } from '../../common/decorators/auth.decorators';
import { AdminReviewsQueryDto, ModerateReviewDto } from './dto/reviews.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Admin - Reviews')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  @ApiOperation({ summary: 'A12 — Danh sách đánh giá (lọc theo trạng thái/tour, phân trang)' })
  @ApiResponse({ status: 200, description: 'Danh sách đánh giá cho Admin kiểm duyệt' })
  findAll(@Query() query: AdminReviewsQueryDto) {
    return this.reviewsService.findAllForAdmin(query);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'A12 — Admin kiểm duyệt đánh giá (APPROVED / HIDDEN)' })
  @ApiResponse({ status: 200, description: 'Cập nhật trạng thái đánh giá thành công' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy đánh giá' })
  moderateReview(@Param('id', ParseIntPipe) id: number, @Body() dto: ModerateReviewDto) {
    return this.reviewsService.moderateReview(id, dto);
  }
}
