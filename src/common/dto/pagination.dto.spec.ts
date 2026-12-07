import { ApiResponseDto } from './api-response.dto';
import { PaginatedResponseDto } from './paginated-response.dto';
import { PaginationQueryDto } from './pagination-query.dto';

describe('Common Pagination & Response DTOs', () => {
  describe('PaginationQueryDto', () => {
    it('should provide default pagination values and compute skip', () => {
      const query = new PaginationQueryDto();
      expect(query.page).toBe(1);
      expect(query.limit).toBe(10);
      expect(query.sortOrder).toBe('DESC');
      expect(query.skip).toBe(0);
    });

    it('should compute skip correctly for subsequent pages', () => {
      const query = new PaginationQueryDto();
      query.page = 3;
      query.limit = 15;
      expect(query.skip).toBe(30);
    });
  });

  describe('PaginatedResponseDto.create', () => {
    it('should handle empty results', () => {
      const result = PaginatedResponseDto.create([], 0, { page: 1, limit: 10 });
      expect(result.data).toEqual([]);
      expect(result.meta).toEqual({
        page: 1,
        limit: 10,
        totalItems: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('should compute metadata for middle page with remainder', () => {
      const result = PaginatedResponseDto.create(['a', 'b'], 25, { page: 2, limit: 10 });
      expect(result.meta).toEqual({
        page: 2,
        limit: 10,
        totalItems: 25,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it('should mark last page with no next page', () => {
      const result = PaginatedResponseDto.create(['x'], 20, { page: 2, limit: 10 });
      expect(result.meta).toEqual({
        page: 2,
        limit: 10,
        totalItems: 20,
        totalPages: 2,
        hasNextPage: false,
        hasPreviousPage: true,
      });
    });
  });

  describe('ApiResponseDto.ok', () => {
    it('should wrap data with default statusCode and message', () => {
      const res = ApiResponseDto.ok({ id: 1 });
      expect(res.statusCode).toBe(200);
      expect(res.message).toBe('Success');
      expect(res.data).toEqual({ id: 1 });
      expect(typeof res.timestamp).toBe('string');
    });
  });
});

