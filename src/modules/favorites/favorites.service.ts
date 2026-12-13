import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TourStatus } from '../../common/constants/enums';
import { Tour, UserFavorite } from '../../database/entities';
import { FavoritesQueryDto } from './dto/favorites.dto';

export interface ToggleFavoriteResult {
  tourId: number;
  favorited: boolean;
  favoritesCount: number;
}

@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(UserFavorite)
    private readonly favoriteRepo: Repository<UserFavorite>,
    @InjectRepository(Tour)
    private readonly tourRepo: Repository<Tour>,
  ) {}

  async toggleFavorite(userId: number, tourId: number): Promise<ToggleFavoriteResult> {
    const tour = await this.tourRepo.findOne({ where: { id: tourId } });
    if (!tour) {
      throw new NotFoundException({
        errorCode: 'TOUR_NOT_FOUND',
        message: 'Tour not found',
      });
    }

    const existing = await this.favoriteRepo.findOne({
      where: { userId, tourId },
    });

    let favorited: boolean;
    if (existing) {
      await this.favoriteRepo.delete({ userId, tourId });
      favorited = false;
    } else {
      if (tour.status !== TourStatus.PUBLISHED) {
        throw new BadRequestException({
          errorCode: 'TOUR_NOT_PUBLISHED',
          message: 'Cannot favorite a tour that is not published',
        });
      }

      await this.favoriteRepo
        .createQueryBuilder()
        .insert()
        .into(UserFavorite)
        .values({ userId, tourId })
        .orIgnore()
        .execute();
      favorited = true;
    }

    const favoritesCount = await this.favoriteRepo.count({ where: { tourId } });

    return {
      tourId: Number(tourId),
      favorited,
      favoritesCount,
    };
  }

  async getMyFavorites(userId: number, query: FavoritesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const [favorites, totalItems] = await this.favoriteRepo
      .createQueryBuilder('favorite')
      .innerJoinAndSelect('favorite.tour', 'tour')
      .leftJoinAndSelect('tour.category', 'category')
      .where('favorite.userId = :userId', { userId })
      .orderBy('favorite.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

    return {
      data: favorites.map((fav) => ({
        tourId: Number(fav.tourId),
        favoritedAt: fav.createdAt,
        tour: fav.tour,
      })),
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
}
