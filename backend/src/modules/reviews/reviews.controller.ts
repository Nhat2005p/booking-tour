import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { PaginationQueryDto } from '../../common/dto';
import { CreateReviewDto } from './dto/reviews.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Reviews')
@Controller('tours/:tourId/reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'U12 — Khách hàng viết đánh giá cho Tour đã hoàn thành (QT6)' })
  @ApiResponse({ status: 201, description: 'Tạo đánh giá thành công (mặc định PENDING chờ duyệt)' })
  @ApiResponse({ status: 403, description: 'Chưa có đơn COMPLETED cho tour này' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy Tour' })
  @ApiResponse({ status: 409, description: 'Bạn đã đánh giá Tour này trước đó' })
  createReview(
    @CurrentUser('id') userId: number,
    @Param('tourId', ParseIntPipe) tourId: number,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewsService.createReview(userId, tourId, dto);
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Danh sách đánh giá đã duyệt (APPROVED) & điểm trung bình của Tour' })
  @ApiResponse({ status: 200, description: 'Danh sách đánh giá kèm điểm trung bình' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy Tour' })
  getApprovedReviews(
    @Param('tourId', ParseIntPipe) tourId: number,
    @Query() query: PaginationQueryDto,
  ) {
    return this.reviewsService.getApprovedReviewsByTour(tourId, query);
  }
}
