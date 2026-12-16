import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RedisService } from '../../common/redis/redis.service';
import { Category, Tour } from '../../database/entities';
import { TOUR_LIST_CACHE_PATTERN } from '../tours/tour-cache.constants';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

export interface CategoryWithCount {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  tourCount: number;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    @InjectRepository(Tour)
    private readonly tourRepo: Repository<Tour>,
    private readonly redisService: RedisService,
  ) {}

  private async invalidateTourListCache(): Promise<void> {
    try {
      await this.redisService.delByPattern(TOUR_LIST_CACHE_PATTERN);
    } catch (error) {
      this.logger.warn(`Failed to invalidate tour list cache: ${(error as Error).message}`);
    }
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

  private async ensureUniqueNameAndSlug(
    name: string,
    slug: string,
    excludeId?: number,
  ): Promise<void> {
    const byName = await this.categoryRepo.findOne({ where: { name } });
    if (byName && Number(byName.id) !== Number(excludeId)) {
      throw new ConflictException({
        errorCode: 'CATEGORY_NAME_EXISTS',
        message: 'Category name already exists',
      });
    }

    const bySlug = await this.categoryRepo.findOne({ where: { slug } });
    if (bySlug && Number(bySlug.id) !== Number(excludeId)) {
      throw new ConflictException({
        errorCode: 'CATEGORY_SLUG_EXISTS',
        message: 'Category slug already exists',
      });
    }
  }

  async findAllWithTourCount(): Promise<CategoryWithCount[]> {
    const { entities, raw } = await this.categoryRepo
      .createQueryBuilder('category')
      .leftJoin('category.tours', 'tour')
      .addSelect('COUNT(tour.id)', 'tourCount')
      .groupBy('category.id')
      .orderBy('category.name', 'ASC')
      .getRawAndEntities();

    return entities.map((category, index) => ({
      id: Number(category.id),
      name: category.name,
      slug: category.slug,
      description: category.description,
      tourCount: Number(raw[index]?.tourCount ?? 0),
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    }));
  }

  async findOne(id: number): Promise<Category> {
    const category = await this.categoryRepo.findOne({ where: { id } });
    if (!category) {
      throw new NotFoundException({
        errorCode: 'CATEGORY_NOT_FOUND',
        message: 'Category not found',
      });
    }
    return category;
  }

  async create(dto: CreateCategoryDto): Promise<Category> {
    const name = dto.name.trim();
    const slug = this.toSlug(dto.slug?.trim() || name);

    if (!slug) {
      throw new BadRequestException({
        errorCode: 'INVALID_CATEGORY_SLUG',
        message: 'Unable to generate a valid slug from the provided input',
      });
    }

    await this.ensureUniqueNameAndSlug(name, slug);

    const category = this.categoryRepo.create({
      name,
      slug,
      description: dto.description ?? null,
    });
    const saved = await this.categoryRepo.save(category);
    await this.invalidateTourListCache();
    return saved;
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<Category> {
    const category = await this.findOne(id);

    const nextName = dto.name !== undefined ? dto.name.trim() : category.name;
    const nextSlug =
      dto.slug !== undefined
        ? this.toSlug(dto.slug.trim())
        : dto.name !== undefined
          ? this.toSlug(nextName)
          : category.slug;

    if (!nextSlug) {
      throw new BadRequestException({
        errorCode: 'INVALID_CATEGORY_SLUG',
        message: 'Unable to generate a valid slug from the provided input',
      });
    }

    await this.ensureUniqueNameAndSlug(nextName, nextSlug, id);

    category.name = nextName;
    category.slug = nextSlug;
    if (dto.description !== undefined) {
      category.description = dto.description;
    }

    const saved = await this.categoryRepo.save(category);
    await this.invalidateTourListCache();
    return saved;
  }

  /**
   * QT7: Block category deletion while any tour still references it.
   */
  async remove(id: number): Promise<{ deleted: true; id: number }> {
    await this.findOne(id);

    const tourCount = await this.tourRepo.count({ where: { categoryId: id } });
    if (tourCount > 0) {
      throw new ConflictException({
        errorCode: 'CATEGORY_HAS_TOURS',
        message: 'Cannot delete category that still has tours',
      });
    }

    await this.categoryRepo.delete(id);
    await this.invalidateTourListCache();
    return { deleted: true, id };
  }
}
