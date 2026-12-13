import { PublicToursQueryDto } from './dto/tour.dto';

export const TOUR_LIST_CACHE_PREFIX = 'tours:list:';
export const TOUR_LIST_CACHE_PATTERN = `${TOUR_LIST_CACHE_PREFIX}*`;
export const TOUR_LIST_CACHE_TTL_SECONDS = 600; // 10 minutes

/**
 * Build a deterministic Redis cache key for public GET /tours queries.
 */
export function buildTourListCacheKey(query: Partial<PublicToursQueryDto>): string {
  const normalized: Record<string, string | number> = {
    page: query.page ?? 1,
    limit: query.limit ?? 10,
    sortBy: query.sortBy ?? 'createdAt',
    sortOrder: query.sortOrder ?? 'DESC',
  };

  if (query.search?.trim()) normalized.search = query.search.trim().toLowerCase();
  if (query.categoryId !== undefined) normalized.categoryId = Number(query.categoryId);
  if (query.categorySlug?.trim()) normalized.categorySlug = query.categorySlug.trim().toLowerCase();
  if (query.departureLocation?.trim()) {
    normalized.departureLocation = query.departureLocation.trim().toLowerCase();
  }
  if (query.destination?.trim()) normalized.destination = query.destination.trim().toLowerCase();
  if (query.minPrice !== undefined) normalized.minPrice = Number(query.minPrice);
  if (query.maxPrice !== undefined) normalized.maxPrice = Number(query.maxPrice);
  if (query.departureDateFrom) normalized.departureDateFrom = query.departureDateFrom;
  if (query.departureDateTo) normalized.departureDateTo = query.departureDateTo;

  const sortedEntries = Object.keys(normalized)
    .sort()
    .map((key) => [key, normalized[key]]);

  return `${TOUR_LIST_CACHE_PREFIX}${JSON.stringify(Object.fromEntries(sortedEntries))}`;
}

