import axios from 'axios';
import { apiClient, cleanParams } from '../lib/api';
import type {
  Attachment,
  PaginatedResponse,
  Review,
  SchedulePassengerManifest,
  Tour,
  TourSchedule,
  TourScheduleStatus,
  TourStatus,
} from '../types';

export interface PublicToursParams {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: number;
  categorySlug?: string;
  departureLocation?: string;
  destination?: string;
  minPrice?: number;
  maxPrice?: number;
  departureDateFrom?: string;
  departureDateTo?: string;
  sortBy?: 'createdAt' | 'basePrice' | 'durationDays';
  sortOrder?: 'ASC' | 'DESC';
}

export const toursService = {
  async searchPublic(params: PublicToursParams = {}): Promise<PaginatedResponse<Tour>> {
    const { data } = await apiClient.get<PaginatedResponse<Tour>>('/tours', {
      params: cleanParams(params as Record<string, unknown>),
    });
    return data;
  },

  async getPublicFilters(): Promise<{ departureLocations: string[]; destinations: string[] }> {
    const { data } = await apiClient.get<{
      departureLocations: string[];
      destinations: string[];
    }>('/tours/filters');
    return data;
  },

  /**
   * Fetch tour detail by slug. Uses GET /tours/:slug (G05) and gracefully falls back
   * to GET /tours + GET /tours/:tourId/reviews when running on a branch before G05 merges.
   */
  async getPublicBySlug(slug: string): Promise<Tour> {
    try {
      const { data } = await apiClient.get<Tour>(`/tours/${encodeURIComponent(slug)}`);
      return data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        const list = await this.searchPublic({ limit: 100 });
        const matched = list.data.find((t) => t.slug === slug);
        if (!matched) throw error;

        let reviews: Review[] = [];
        let reviewSummary = { totalReviews: 0, averageRating: 0 };
        try {
          const revRes = await apiClient.get<
            PaginatedResponse<Review> & {
              summary?: { averageRating: number; approvedCount: number };
            }
          >(`/tours/${matched.id}/reviews`, { params: { page: 1, limit: 20 } });
          reviews = revRes.data.data || [];
          reviewSummary = {
            totalReviews: revRes.data.summary?.approvedCount ?? reviews.length,
            averageRating: revRes.data.summary?.averageRating ?? 0,
          };
        } catch {
          // Reviews endpoint optional fallback
        }

        return {
          ...matched,
          images: matched.images ?? [],
          schedules: matched.schedules ?? [],
          reviews,
          reviewSummary,
        };
      }
      throw error;
    }
  },

  async listAdmin(params: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: number;
    status?: TourStatus | '';
  }): Promise<PaginatedResponse<Tour>> {
    const { data } = await apiClient.get<PaginatedResponse<Tour>>('/admin/tours', {
      params: cleanParams(params),
    });
    return data;
  },

  async getAdminById(id: number): Promise<Tour> {
    const { data } = await apiClient.get<Tour>(`/admin/tours/${id}`);
    return data;
  },

  async create(payload: {
    categoryId: number;
    title: string;
    slug?: string;
    description: string;
    itinerary: string;
    includedServices?: string | null;
    excludedServices?: string | null;
    basePrice: number;
    durationDays: number;
    maxAdvanceBookingDays?: number | null;
    departureLocation: string;
    destination: string;
    status?: TourStatus;
  }): Promise<Tour> {
    const body: Record<string, unknown> = cleanParams(payload);
    if (payload.maxAdvanceBookingDays === null) {
      body.maxAdvanceBookingDays = null;
    }
    if (payload.includedServices === null) {
      body.includedServices = null;
    }
    if (payload.excludedServices === null) {
      body.excludedServices = null;
    }
    const { data } = await apiClient.post<Tour>('/admin/tours', body);
    return data;
  },

  async update(
    id: number,
    payload: Partial<{
      categoryId: number;
      title: string;
      slug: string;
      description: string;
      itinerary: string;
      includedServices: string | null;
      excludedServices: string | null;
      basePrice: number;
      durationDays: number;
      maxAdvanceBookingDays: number | null;
      departureLocation: string;
      destination: string;
      status: TourStatus;
    }>,
  ): Promise<Tour> {
    const body: Record<string, unknown> = cleanParams(payload);
    if (payload.maxAdvanceBookingDays === null) {
      body.maxAdvanceBookingDays = null;
    }
    if (payload.includedServices === null) {
      body.includedServices = null;
    }
    if (payload.excludedServices === null) {
      body.excludedServices = null;
    }
    const { data } = await apiClient.patch<Tour>(`/admin/tours/${id}`, body);
    return data;
  },

  async remove(id: number): Promise<{ deleted: true; id: number }> {
    const { data } = await apiClient.delete(`/admin/tours/${id}`);
    return data;
  },

  async listImages(tourId: number): Promise<Attachment[]> {
    const { data } = await apiClient.get<Attachment[]>(`/admin/tours/${tourId}/images`);
    return data;
  },

  async uploadImages(tourId: number, files: File[]): Promise<Attachment[]> {
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    const { data } = await apiClient.post<Attachment[]>(`/admin/tours/${tourId}/images`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async deleteImage(tourId: number, attachmentId: string): Promise<{ deleted: true; id: string }> {
    const { data } = await apiClient.delete(`/admin/tours/${tourId}/images/${attachmentId}`);
    return data;
  },
};

export const schedulesService = {
  async listAdmin(params: {
    page?: number;
    limit?: number;
    tourId?: number;
    status?: TourScheduleStatus | '';
    search?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<PaginatedResponse<TourSchedule>> {
    const { data } = await apiClient.get<PaginatedResponse<TourSchedule>>('/admin/schedules', {
      params: cleanParams(params),
    });
    return data;
  },

  async getAdminById(id: number): Promise<TourSchedule> {
    const { data } = await apiClient.get<TourSchedule>(`/admin/schedules/${id}`);
    return data;
  },

  async create(payload: {
    tourId: number;
    startDate: string;
    endDate: string;
    price: number;
    childPrice?: number | null;
    infantPrice?: number | null;
    maxParticipants: number;
    status?: TourScheduleStatus;
  }): Promise<TourSchedule> {
    const { data } = await apiClient.post<TourSchedule>('/admin/schedules', payload);
    return data;
  },

  async update(
    id: number,
    payload: Partial<{
      startDate: string;
      endDate: string;
      price: number;
      childPrice: number | null;
      infantPrice: number | null;
      maxParticipants: number;
      status: TourScheduleStatus;
    }>,
  ): Promise<TourSchedule> {
    const body: Record<string, unknown> = cleanParams(payload);
    if (payload.childPrice === null) body.childPrice = null;
    if (payload.infantPrice === null) body.infantPrice = null;
    const { data } = await apiClient.patch<TourSchedule>(`/admin/schedules/${id}`, body);
    return data;
  },

  async remove(id: number): Promise<{ deleted: true; id: number }> {
    const { data } = await apiClient.delete(`/admin/schedules/${id}`);
    return data;
  },

  async complete(
    id: number,
  ): Promise<{ scheduleId: number; tourId: number; status: string; completedBookingsCount: number }> {
    const { data } = await apiClient.patch(`/admin/schedules/${id}/complete`);
    return data;
  },

  async getPassengersManifest(id: number): Promise<SchedulePassengerManifest> {
    const { data } = await apiClient.get<SchedulePassengerManifest>(
      `/admin/schedules/${id}/passengers`,
    );
    return data;
  },

  async exportPassengersManifest(id: number, format: 'xlsx' | 'pdf'): Promise<void> {
    const res = await apiClient.get<Blob>(`/admin/schedules/${id}/passengers/export`, {
      params: { format },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = `danh-sach-doan-dot-${id}.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

