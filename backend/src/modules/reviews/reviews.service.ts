import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BookingStatus, ReviewStatus } from '../../common/constants/enums';
import { PaginatedResponseDto, PaginationQueryDto } from '../../common/dto';
import { RedisService } from '../../common/redis/redis.service';
import { Booking, Review, Tour } from '../../database/entities';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { TOUR_LIST_CACHE_PATTERN } from '../tours/tour-cache.constants';
import { AdminReviewsQueryDto, CreateReviewDto, ModerateReviewDto } from './dto/reviews.dto';

@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);

  constructor(
    @InjectRepository(Review)
    private readonly reviewRepo: Repository<Review>,
    @InjectRepository(Booking)
    private readonly bookingRepo: Repository<Booking>,
    @InjectRepository(Tour)
    private readonly tourRepo: Repository<Tour>,
    @Optional() private readonly redisService?: RedisService,
    @Optional() private readonly notificationsGateway?: NotificationsGateway,
  ) {}

  private async invalidateTourListCache(): Promise<void> {
    if (!this.redisService) return;
    try {
      await this.redisService.delByPattern(TOUR_LIST_CACHE_PATTERN);
    } catch (err) {
      this.logger.warn(`Failed to invalidate tour list cache: ${(err as Error).message}`);
    }
  }

  /**
   * U12 + QT6: Only users with a COMPLETED booking for the tour can review it,
   * at most once per tour (1-5 stars), defaulting to PENDING moderation.
   */
  async createReview(userId: number, tourId: number, dto: CreateReviewDto): Promise<Review> {
    const tour = await this.tourRepo.findOne({ where: { id: tourId } });
    if (!tour) {
      throw new NotFoundException({
        errorCode: 'TOUR_NOT_FOUND',
        message: 'Tour not found',
      });
    }

    const existing = await this.reviewRepo.findOne({
      where: { userId, tourId },
    });
    if (existing) {
      throw new ConflictException({
        errorCode: 'REVIEW_ALREADY_EXISTS',
        message: 'You have already reviewed this tour',
      });
    }

    const bookingQb = this.bookingRepo
      .createQueryBuilder('booking')
      .innerJoin('booking.tourSchedule', 'schedule')
      .where('booking.userId = :userId', { userId })
      .andWhere('schedule.tourId = :tourId', { tourId })
      .andWhere('booking.status = :completedStatus', {
        completedStatus: BookingStatus.COMPLETED,
      })
      .orderBy('booking.updatedAt', 'DESC');

    if (dto.bookingId !== undefined) {
      bookingQb.andWhere('booking.id = :bookingId', { bookingId: dto.bookingId });
    }

    const completedBooking = await bookingQb.getOne();
    if (!completedBooking) {
      throw new ForbiddenException({
        errorCode: 'REVIEW_REQUIRES_COMPLETED_BOOKING',
        message: 'Only customers with a COMPLETED booking for this tour can submit a review',
      });
    }

    const review = this.reviewRepo.create({
      userId,
      tourId,
      bookingId: completedBooking.id,
      rating: dto.rating,
      comment: dto.comment,
      status: ReviewStatus.PENDING,
    });

    const saved = await this.reviewRepo.save(review);

    this.notificationsGateway?.notifyAdmins({
      type: 'REVIEW_CREATED',
      title: 'Đánh giá mới cần kiểm duyệt',
      message: `Khách hàng vừa gửi đánh giá ${saved.rating}★ cho tour "${tour.title}".`,
      bookingId: Number(completedBooking.id),
    });

    return saved;
  }

  /**
   * Public listing of APPROVED reviews for a tour + average rating (excluding PENDING/HIDDEN).
   */
  async getApprovedReviewsByTour(tourId: number, query: PaginationQueryDto) {
    const tour = await this.tourRepo.findOne({ where: { id: tourId } });
    if (!tour) {
      throw new NotFoundException({
        errorCode: 'TOUR_NOT_FOUND',
        message: 'Tour not found',
      });
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const [reviews, totalItems] = await this.reviewRepo
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.user', 'user')
      .where('review.tourId = :tourId', { tourId })
      .andWhere('review.status = :status', { status: ReviewStatus.APPROVED })
      .orderBy('review.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const stats = await this.reviewRepo
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'avgRating')
      .where('review.tourId = :tourId', { tourId })
      .andWhere('review.status = :status', { status: ReviewStatus.APPROVED })
      .getRawOne<{ avgRating: string | null }>();

    const averageRating = stats?.avgRating ? Number(Number(stats.avgRating).toFixed(2)) : 0;

    const paginated = PaginatedResponseDto.create(reviews, totalItems, { page, limit });
    return {
      ...paginated,
      summary: {
        tourId: Number(tourId),
        averageRating,
        approvedCount: totalItems,
      },
    };
  }

  async findAllForAdmin(query: AdminReviewsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const qb = this.reviewRepo
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.user', 'user')
      .leftJoinAndSelect('review.tour', 'tour')
      .orderBy('review.createdAt', 'DESC');

    if (query.status !== undefined) {
      qb.andWhere('review.status = :status', { status: query.status });
    }

    if (query.tourId !== undefined) {
      qb.andWhere('review.tourId = :tourId', { tourId: query.tourId });
    }

    const [reviews, totalItems] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return PaginatedResponseDto.create(reviews, totalItems, { page, limit });
  }

  /**
   * A12: Admin moderates review to APPROVED or HIDDEN.
   */
  async moderateReview(reviewId: number, dto: ModerateReviewDto): Promise<Review> {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) {
      throw new NotFoundException({
        errorCode: 'REVIEW_NOT_FOUND',
        message: 'Review not found',
      });
    }

    review.status = dto.status;
    const saved = await this.reviewRepo.save(review);
    await this.invalidateTourListCache();
    return saved;
  }
}
