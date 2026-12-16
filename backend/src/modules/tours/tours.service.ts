import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  AttachableType,
  BookingStatus,
  ReviewStatus,
  TourScheduleStatus,
  TourStatus,
} from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import { Attachment, Booking, Category, Review, Tour, TourSchedule } from '../../database/entities';
import {
  AdminToursQueryDto,
  CreateTourDto,
  PublicToursQueryDto,
  UpdateTourDto,
} from './dto/tour.dto';
import {
  buildTourListCacheKey,
  TOUR_LIST_CACHE_PATTERN,
  TOUR_LIST_CACHE_TTL_SECONDS,
} from './tour-cache.constants';

const PUBLIC_SORT_COLUMN_MAP: Record<'createdAt' | 'basePrice' | 'durationDays', string> = {
  createdAt: 'tour.createdAt',
  basePrice: 'tour.basePrice',
  durationDays: 'tour.durationDays',
};

const ACTIVE_BOOKING_STATUSES: BookingStatus[] = [
  BookingStatus.PENDING_PAYMENT,
  BookingStatus.DEPOSITED,
  BookingStatus.PAID,
];

@Injectable()
export class ToursService {
  private readonly logger = new Logger(ToursService.name);

  constructor(
    @InjectRepository(Tour)
    private readonly tourRepo: Repository<Tour>,
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    @InjectRepository(Booking)
    private readonly bookingRepo: Repository<Booking>,
    @InjectRepository(TourSchedule)
    private readonly scheduleRepo: Repository<TourSchedule>,
    @InjectRepository(Attachment)
    private readonly attachmentRepo: Repository<Attachment>,
    @InjectRepository(Review)
    private readonly reviewRepo: Repository<Review>,
    private readonly redisService: RedisService,
  ) {}

  async invalidateTourListCache(): Promise<void> {
    try {
      await this.redisService.delByPattern(TOUR_LIST_CACHE_PATTERN);
    } catch (error) {
      this.logger.warn(`Failed to invalidate tour list cache: ${(error as Error).message}`);
    }
  }

  /**
   * Batch-load tour album attachments with a single In(...) query and Map O(1) lookup (anti N+1).
   */
  private async loadTourImagesMap(tourIds: number[]): Promise<Map<number, Attachment[]>> {
    const map = new Map<number, Attachment[]>();
    if (tourIds.length === 0) {
      return map;
    }

    const attachments = await this.attachmentRepo.find({
      where: {
        attachableType: AttachableType.TOUR,
        attachableId: In(tourIds),
      },
      order: { createdAt: 'ASC' },
    });

    for (const attachment of attachments) {
      const key = Number(attachment.attachableId);
      const list = map.get(key) ?? [];
      list.push(attachment);
      map.set(key, list);
    }

    return map;
  }

  /**
   * Batch-aggregate approved review counts & averages for a page of tours (anti N+1).
   */
  private async loadTourReviewSummaryMap(
    tourIds: number[],
  ): Promise<Map<number, { totalReviews: number; averageRating: number }>> {
    const map = new Map<number, { totalReviews: number; averageRating: number }>();
    if (tourIds.length === 0) {
      return map;
    }

    const rows = await this.reviewRepo
      .createQueryBuilder('review')
      .select('review.tourId', 'tourId')
      .addSelect('COUNT(review.id)', 'totalReviews')
      .addSelect('AVG(review.rating)', 'averageRating')
      .where('review.tourId IN (:...tourIds)', { tourIds })
      .andWhere('review.status = :status', { status: ReviewStatus.APPROVED })
      .groupBy('review.tourId')
      .getRawMany<{ tourId: string; totalReviews: string; averageRating: string | null }>();

    for (const row of rows) {
      const totalReviews = Number(row.totalReviews ?? 0);
      const averageRating =
        totalReviews > 0 && row.averageRating !== null
          ? Number(Number(row.averageRating).toFixed(1))
          : 0;
      map.set(Number(row.tourId), { totalReviews, averageRating });
    }

    return map;
  }

  /**
   * Batch-load user avatar URLs from polymorphic attachments using In(...) + Map O(1) (anti N+1).
   */
  private async loadUserAvatarsMap(userIds: number[]): Promise<Map<number, string>> {
    const map = new Map<number, string>();
    const uniqueIds = Array.from(new Set(userIds.filter((id) => Number.isFinite(id) && id > 0)));
    if (uniqueIds.length === 0) {
      return map;
    }

    const attachments = await this.attachmentRepo.find({
      where: {
        attachableType: AttachableType.USER,
        attachableId: In(uniqueIds),
      },
      order: { createdAt: 'DESC' },
    });

    for (const attachment of attachments) {
      const key = Number(attachment.attachableId);
      if (!map.has(key)) {
        map.set(key, attachment.url);
      }
    }

    return map;
  }

  private toSlug(input: string): string {
    return input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private async ensureCategoryExists(categoryId: number): Promise<void> {
    const category = await this.categoryRepo.findOne({ where: { id: categoryId } });
    if (!category) {
      throw new NotFoundException({
        errorCode: 'CATEGORY_NOT_FOUND',
        message: 'Category not found',
      });
    }
  }

  private async generateUniqueSlug(title: string, excludeId?: number): Promise<string> {
    const baseSlug = this.toSlug(title);
    if (!baseSlug) {
      throw new BadRequestException({
        errorCode: 'INVALID_TOUR_SLUG',
        message: 'Unable to generate a valid slug from the provided title',
      });
    }

    let candidate = baseSlug;
    let suffix = 2;

    while (true) {
      const existing = await this.tourRepo.findOne({ where: { slug: candidate } });
      if (!existing || Number(existing.id) === Number(excludeId)) {
        return candidate;
      }
      candidate = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
  }

  private async ensureSlugAvailable(rawSlug: string, excludeId?: number): Promise<string> {
    const slug = this.toSlug(rawSlug);
    if (!slug) {
      throw new BadRequestException({
        errorCode: 'INVALID_TOUR_SLUG',
        message: 'Provided slug is invalid',
      });
    }

    const existing = await this.tourRepo.findOne({ where: { slug } });
    if (existing && Number(existing.id) !== Number(excludeId)) {
      throw new ConflictException({
        errorCode: 'TOUR_SLUG_EXISTS',
        message: 'Tour slug already exists',
      });
    }

    return slug;
  }

  async findAllForAdmin(query: AdminToursQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const qb = this.tourRepo
      .createQueryBuilder('tour')
      .leftJoinAndSelect('tour.category', 'category')
      .orderBy('tour.createdAt', 'DESC');

    if (query.search?.trim()) {
      const keyword = `%${query.search.trim()}%`;
      qb.andWhere(
        '(tour.title LIKE :keyword OR tour.destination LIKE :keyword OR tour.departureLocation LIKE :keyword)',
        { keyword },
      );
    }

    if (query.categoryId !== undefined) {
      qb.andWhere('tour.categoryId = :categoryId', { categoryId: query.categoryId });
    }

    if (query.status !== undefined) {
      qb.andWhere('tour.status = :status', { status: query.status });
    }

    const [tours, totalItems] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const tourIds = tours.map((tour) => Number(tour.id));
    const imagesMap = await this.loadTourImagesMap(tourIds);
    const data = tours.map((tour) => {
      const images = imagesMap.get(Number(tour.id)) ?? [];
      return {
        ...tour,
        coverImage: images[0]?.url ?? null,
        images,
      };
    });

    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

    return {
      data,
      meta: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1 && totalPages > 0,
      },
    };
  }

  async searchPublicTours(query: PublicToursQueryDto) {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestException({
        errorCode: 'INVALID_PRICE_RANGE',
        message: 'minPrice cannot be greater than maxPrice',
      });
    }

    if (
      query.departureDateFrom !== undefined &&
      query.departureDateTo !== undefined &&
      new Date(query.departureDateFrom) > new Date(query.departureDateTo)
    ) {
      throw new BadRequestException({
        errorCode: 'INVALID_DATE_RANGE',
        message: 'departureDateFrom cannot be after departureDateTo',
      });
    }

    const cacheKey = buildTourListCacheKey(query);
    try {
      const cached = await this.redisService.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (error) {
      this.logger.warn(`Redis cache read failed for ${cacheKey}: ${(error as Error).message}`);
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortColumn = PUBLIC_SORT_COLUMN_MAP[query.sortBy ?? 'createdAt'];
    const sortOrder = query.sortOrder ?? 'DESC';

    const qb = this.tourRepo
      .createQueryBuilder('tour')
      .leftJoinAndSelect('tour.category', 'category')
      .where('tour.status = :publishedStatus', { publishedStatus: TourStatus.PUBLISHED })
      .orderBy(sortColumn, sortOrder);

    if (query.search?.trim()) {
      const keyword = `%${query.search.trim()}%`;
      qb.andWhere(
        '(tour.title LIKE :keyword OR tour.destination LIKE :keyword OR tour.departureLocation LIKE :keyword)',
        { keyword },
      );
    }

    if (query.categoryId !== undefined) {
      qb.andWhere('tour.categoryId = :categoryId', { categoryId: query.categoryId });
    }

    if (query.categorySlug?.trim()) {
      qb.andWhere('category.slug = :categorySlug', { categorySlug: query.categorySlug.trim() });
    }

    if (query.departureLocation?.trim()) {
      qb.andWhere('tour.departureLocation LIKE :departureLocation', {
        departureLocation: `%${query.departureLocation.trim()}%`,
      });
    }

    if (query.destination?.trim()) {
      qb.andWhere('tour.destination LIKE :destination', {
        destination: `%${query.destination.trim()}%`,
      });
    }

    if (query.minPrice !== undefined) {
      qb.andWhere('tour.basePrice >= :minPrice', { minPrice: query.minPrice });
    }

    if (query.maxPrice !== undefined) {
      qb.andWhere('tour.basePrice <= :maxPrice', { maxPrice: query.maxPrice });
    }

    if (query.departureDateFrom !== undefined || query.departureDateTo !== undefined) {
      qb.andWhere((subQb) => {
        const sub = subQb
          .subQuery()
          .select('1')
          .from(TourSchedule, 'schedule')
          .where('schedule.tourId = tour.id')
          .andWhere('schedule.status = :openScheduleStatus')
          .andWhere('schedule.bookedCount < schedule.maxParticipants');

        if (query.departureDateFrom !== undefined) {
          sub.andWhere('schedule.startDate >= :departureDateFrom');
        }
        if (query.departureDateTo !== undefined) {
          sub.andWhere('schedule.startDate <= :departureDateTo');
        }

        return `EXISTS ${sub.getQuery()}`;
      });

      qb.setParameter('openScheduleStatus', TourScheduleStatus.OPEN);
      if (query.departureDateFrom !== undefined) {
        qb.setParameter('departureDateFrom', new Date(query.departureDateFrom));
      }
      if (query.departureDateTo !== undefined) {
        const endDate =
          query.departureDateTo.length === 10
            ? new Date(`${query.departureDateTo}T23:59:59.999Z`)
            : new Date(query.departureDateTo);
        qb.setParameter('departureDateTo', endDate);
      }
    }

    const [tours, totalItems] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const tourIds = tours.map((tour) => Number(tour.id));
    const [imagesMap, reviewSummaryMap] = await Promise.all([
      this.loadTourImagesMap(tourIds),
      this.loadTourReviewSummaryMap(tourIds),
    ]);

    const data = tours.map((tour) => {
      const key = Number(tour.id);
      const images = imagesMap.get(key) ?? [];
      const reviewSummary = reviewSummaryMap.get(key) ?? { totalReviews: 0, averageRating: 0 };
      return {
        ...tour,
        coverImage: images[0]?.url ?? null,
        images,
        reviewSummary,
      };
    });

    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

    const result = {
      data,
      meta: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1 && totalPages > 0,
      },
    };

    try {
      await this.redisService.setWithTtl(
        cacheKey,
        JSON.stringify(result),
        TOUR_LIST_CACHE_TTL_SECONDS,
      );
    } catch (error) {
      this.logger.warn(`Redis cache write failed for ${cacheKey}: ${(error as Error).message}`);
    }

    return result;
  }

  async findPublicTourBySlug(slug: string) {
    const tour = await this.tourRepo.findOne({
      where: { slug, status: TourStatus.PUBLISHED },
      relations: ['category'],
    });

    if (!tour) {
      throw new NotFoundException({
        errorCode: 'TOUR_NOT_FOUND',
        message: 'Tour not found',
      });
    }

    const [images, openSchedules, approvedReviews] = await Promise.all([
      this.attachmentRepo.find({
        where: {
          attachableType: AttachableType.TOUR,
          attachableId: tour.id,
        },
        order: { createdAt: 'ASC' },
      }),
      this.scheduleRepo
        .createQueryBuilder('schedule')
        .where('schedule.tourId = :tourId', { tourId: tour.id })
        .andWhere('schedule.status = :status', { status: TourScheduleStatus.OPEN })
        .andWhere('schedule.bookedCount < schedule.maxParticipants')
        .orderBy('schedule.startDate', 'ASC')
        .getMany(),
      this.reviewRepo
        .createQueryBuilder('review')
        .leftJoin('review.user', 'user')
        .addSelect(['user.id', 'user.fullName'])
        .where('review.tourId = :tourId', { tourId: tour.id })
        .andWhere('review.status = :status', { status: ReviewStatus.APPROVED })
        .orderBy('review.createdAt', 'DESC')
        .getMany(),
    ]);

    const reviewerIds = approvedReviews
      .map((review) => Number(review.user?.id ?? review.userId))
      .filter((id) => Number.isFinite(id) && id > 0);
    const avatarMap = await this.loadUserAvatarsMap(reviewerIds);

    const reviewsWithAvatars = approvedReviews.map((review) => ({
      ...review,
      user: review.user
        ? {
            ...review.user,
            avatarUrl: avatarMap.get(Number(review.user.id)) ?? null,
          }
        : review.user,
    }));

    const totalReviews = approvedReviews.length;
    const averageRating =
      totalReviews === 0
        ? 0
        : Number(
            (
              approvedReviews.reduce((sum, review) => sum + review.rating, 0) / totalReviews
            ).toFixed(1),
          );

    return {
      ...tour,
      coverImage: images[0]?.url ?? null,
      images,
      schedules: openSchedules.map((schedule) => ({
        ...schedule,
        availableSlots: Math.max(0, schedule.maxParticipants - schedule.bookedCount),
      })),
      reviews: reviewsWithAvatars,
      reviewSummary: {
        totalReviews,
        averageRating,
      },
    };
  }

  async getPublicFilterOptions(): Promise<{
    departureLocations: string[];
    destinations: string[];
  }> {
    const cacheKey = 'tours:list:filters';
    try {
      const cached = await this.redisService.get(cacheKey);
      if (cached) {
        return JSON.parse(cached) as {
          departureLocations: string[];
          destinations: string[];
        };
      }
    } catch (error) {
      this.logger.warn(`Redis GET failed for ${cacheKey}: ${(error as Error).message}`);
    }

    const rows = await this.tourRepo
      .createQueryBuilder('tour')
      .select('tour.departureLocation', 'departureLocation')
      .addSelect('tour.destination', 'destination')
      .where('tour.status = :status', { status: TourStatus.PUBLISHED })
      .getRawMany<{ departureLocation: string; destination: string }>();

    const departureLocations = Array.from(
      new Set(rows.map((r) => (r.departureLocation || '').trim()).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, 'vi'));

    const destinations = Array.from(
      new Set(rows.map((r) => (r.destination || '').trim()).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, 'vi'));

    const result = { departureLocations, destinations };

    try {
      await this.redisService.setWithTtl(
        cacheKey,
        JSON.stringify(result),
        TOUR_LIST_CACHE_TTL_SECONDS,
      );
    } catch (error) {
      this.logger.warn(`Redis SET failed for ${cacheKey}: ${(error as Error).message}`);
    }

    return result;
  }

  async findOneForAdmin(id: number): Promise<Tour> {
    const tour = await this.tourRepo.findOne({
      where: { id },
      relations: ['category', 'schedules'],
    });
    if (!tour) {
      throw new NotFoundException({
        errorCode: 'TOUR_NOT_FOUND',
        message: 'Tour not found',
      });
    }
    return tour;
  }

  async create(dto: CreateTourDto): Promise<Tour> {
    await this.ensureCategoryExists(dto.categoryId);

    const slug = dto.slug?.trim()
      ? await this.ensureSlugAvailable(dto.slug)
      : await this.generateUniqueSlug(dto.title);

    const tour = this.tourRepo.create({
      categoryId: dto.categoryId,
      title: dto.title.trim(),
      slug,
      description: dto.description.trim(),
      itinerary: dto.itinerary.trim(),
      includedServices: dto.includedServices?.trim() || null,
      excludedServices: dto.excludedServices?.trim() || null,
      basePrice: dto.basePrice.toFixed(2),
      durationDays: dto.durationDays,
      maxAdvanceBookingDays: dto.maxAdvanceBookingDays ?? null,
      departureLocation: dto.departureLocation.trim(),
      destination: dto.destination.trim(),
      status: dto.status ?? TourStatus.DRAFT,
    });

    const saved = await this.tourRepo.save(tour);
    await this.invalidateTourListCache();
    return saved;
  }

  async update(id: number, dto: UpdateTourDto): Promise<Tour> {
    const tour = await this.tourRepo.findOne({ where: { id } });
    if (!tour) {
      throw new NotFoundException({
        errorCode: 'TOUR_NOT_FOUND',
        message: 'Tour not found',
      });
    }

    if (dto.categoryId !== undefined && Number(dto.categoryId) !== Number(tour.categoryId)) {
      await this.ensureCategoryExists(dto.categoryId);
      tour.categoryId = dto.categoryId;
    }

    if (dto.slug !== undefined) {
      tour.slug = await this.ensureSlugAvailable(dto.slug, id);
    }

    if (dto.title !== undefined) {
      tour.title = dto.title.trim();
    }
    if (dto.description !== undefined) {
      tour.description = dto.description.trim();
    }
    if (dto.itinerary !== undefined) {
      tour.itinerary = dto.itinerary.trim();
    }
    if (dto.includedServices !== undefined) {
      tour.includedServices = dto.includedServices ? dto.includedServices.trim() : null;
    }
    if (dto.excludedServices !== undefined) {
      tour.excludedServices = dto.excludedServices ? dto.excludedServices.trim() : null;
    }
    if (dto.basePrice !== undefined) {
      tour.basePrice = dto.basePrice.toFixed(2);
    }
    if (dto.durationDays !== undefined) {
      tour.durationDays = dto.durationDays;
    }
    if (dto.maxAdvanceBookingDays !== undefined) {
      tour.maxAdvanceBookingDays = dto.maxAdvanceBookingDays;
    }
    if (dto.departureLocation !== undefined) {
      tour.departureLocation = dto.departureLocation.trim();
    }
    if (dto.destination !== undefined) {
      tour.destination = dto.destination.trim();
    }
    if (dto.status !== undefined) {
      tour.status = dto.status;
    }

    const saved = await this.tourRepo.save(tour);
    await this.invalidateTourListCache();
    return saved;
  }

  /**
   * QT7: Block tour deletion while any schedule has active bookings
   * (PENDING_PAYMENT, DEPOSITED, PAID).
   */
  async remove(id: number): Promise<{ deleted: true; id: number }> {
    const tour = await this.tourRepo.findOne({ where: { id } });
    if (!tour) {
      throw new NotFoundException({
        errorCode: 'TOUR_NOT_FOUND',
        message: 'Tour not found',
      });
    }

    const activeBookingCount = await this.bookingRepo
      .createQueryBuilder('booking')
      .innerJoin('booking.tourSchedule', 'schedule')
      .where('schedule.tourId = :tourId', { tourId: id })
      .andWhere('booking.status IN (:...activeStatuses)', {
        activeStatuses: ACTIVE_BOOKING_STATUSES,
      })
      .getCount();

    if (activeBookingCount > 0) {
      throw new ConflictException({
        errorCode: 'TOUR_HAS_ACTIVE_BOOKINGS',
        message: 'Cannot delete tour that still has active bookings',
      });
    }

    await this.tourRepo.delete(id);
    await this.invalidateTourListCache();
    return { deleted: true, id };
  }
}
