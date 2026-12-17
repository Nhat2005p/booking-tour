import { apiClient, cleanParams } from '../lib/api';
import type {
  AdminOverviewKpis,
  Booking,
  BookingStatus,
  CreateBookingPassengerInput,
  DepositReceivablesResponse,
  FavoriteItem,
  OccupancyAnalyticsResponse,
  PaginatedResponse,
  Payment,
  PaymentMethod,
  PaymentOption,
  PaymentStatus,
  PaymentType,
  RevenueAnalyticsResponse,
  Review,
  ReviewStatus,
  TourScheduleStatus,
  Voucher,
  VoucherDiscountType,
  VoucherStatus,
} from '../types';

export const vouchersService = {
  async validate(payload: {
    code: string;
    orderAmount: number;
  }): Promise<{ valid: true; code: string; discountAmount: number; finalAmount: number }> {
    const { data } = await apiClient.post('/vouchers/validate', {
      code: payload.code.trim().toUpperCase(),
      orderAmount: payload.orderAmount,
    });
    return data;
  },

  async listAdmin(params: {
    status?: VoucherStatus | '';
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<Voucher>> {
    const { data } = await apiClient.get<{
      items: Voucher[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }>('/admin/vouchers', { params: cleanParams(params) });

    return {
      data: data.items,
      meta: {
        page: data.meta.page,
        limit: data.meta.limit,
        totalItems: data.meta.total,
        totalPages: data.meta.totalPages,
      },
    };
  },

  async create(payload: {
    code: string;
    discountType: VoucherDiscountType;
    discountValue: number;
    maxDiscountAmount?: number | null;
    minOrderAmount?: number;
    usageLimit: number;
    startAt: string;
    endAt: string;
    status?: VoucherStatus;
  }): Promise<Voucher> {
    const { data } = await apiClient.post<Voucher>('/admin/vouchers', payload);
    return data;
  },

  async update(id: number, payload: Partial<Record<string, unknown>>): Promise<Voucher> {
    const body: Record<string, unknown> = cleanParams(payload);
    if (payload.maxDiscountAmount === null) {
      body.maxDiscountAmount = null;
    }
    const { data } = await apiClient.patch<Voucher>(`/admin/vouchers/${id}`, body);
    return data;
  },

  async deactivate(id: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete(`/admin/vouchers/${id}`);
    return data;
  },
};

export const bookingsService = {
  async create(payload: {
    tourScheduleId: number;
    numPeople: number;
    paymentOption: PaymentOption;
    voucherCode?: string;
    note?: string;
    passengers?: CreateBookingPassengerInput[];
  }): Promise<Booking> {
    const body: Record<string, unknown> = cleanParams(payload);
    if (payload.passengers && payload.passengers.length > 0) {
      body.passengers = payload.passengers.map((p) => cleanParams(p as unknown as Record<string, unknown>));
    }
    const { data } = await apiClient.post<Booking>('/bookings', body);
    return data;
  },

  async listMe(params: {
    status?: BookingStatus | '';
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<Booking>> {
    const { data } = await apiClient.get<{
      items: Booking[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }>('/bookings/me', { params: cleanParams(params) });

    return {
      data: data.items,
      meta: {
        page: data.meta.page,
        limit: data.meta.limit,
        totalItems: data.meta.total,
        totalPages: data.meta.totalPages,
      },
    };
  },

  async getMyDetail(id: number): Promise<Booking> {
    const { data } = await apiClient.get<Booking>(`/bookings/${id}`);
    return data;
  },

  async cancel(
    id: number,
    cancelReason?: string,
  ): Promise<{ booking: Booking; refundAmount: number; refundPayment: Payment | null }> {
    const { data } = await apiClient.patch(
      `/bookings/${id}/cancel`,
      cancelReason?.trim() ? { cancelReason: cancelReason.trim() } : {},
    );
    return data;
  },

  async listAdmin(params: {
    status?: BookingStatus | '';
    page?: number;
    limit?: number;
    tourId?: number;
    tourScheduleId?: number;
    search?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<PaginatedResponse<Booking>> {
    const { data } = await apiClient.get<{
      items: Booking[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }>('/admin/bookings', { params: cleanParams(params) });

    return {
      data: data.items,
      meta: {
        page: data.meta.page,
        limit: data.meta.limit,
        totalItems: data.meta.total,
        totalPages: data.meta.totalPages,
      },
    };
  },

  async getAdminDetail(id: number): Promise<Booking> {
    const { data } = await apiClient.get<Booking>(`/admin/bookings/${id}`);
    return data;
  },

  async processFinalPayments(): Promise<{ remindedCount: number; cancelledCount: number }> {
    const { data } = await apiClient.post('/admin/bookings/process-final-payments');
    return data;
  },

  async downloadInvoicePdf(id: number, bookingCode: string, isAdmin = false): Promise<void> {
    const endpoint = isAdmin ? `/admin/bookings/${id}/invoice/pdf` : `/bookings/${id}/invoice/pdf`;
    const res = await apiClient.get<Blob>(endpoint, { responseType: 'blob' });
    const url = window.URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hoa-don-${bookingCode}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const paymentsService = {
  async createForBooking(
    bookingId: number,
    payload: {
      paymentType: Exclude<PaymentType, 'REFUND'>;
      paymentMethod: PaymentMethod;
      amount: number;
      transactionRef?: string;
      note?: string;
    },
  ): Promise<Payment> {
    const { data } = await apiClient.post<Payment>(
      `/bookings/${bookingId}/payments`,
      cleanParams(payload),
    );
    return data;
  },

  async payViaMockGateway(
    bookingId: number,
    payload: {
      paymentType: Exclude<PaymentType, 'REFUND'>;
      amount: number;
      provider?: 'VNPAY' | 'MOMO';
    },
  ): Promise<{ payment: Payment; booking: Booking }> {
    const { data } = await apiClient.post<{ payment: Payment; booking: Booking }>(
      `/bookings/${bookingId}/payments/mock-gateway`,
      payload,
    );
    return data;
  },

  async createVnpayUrl(
    bookingId: number,
    payload: {
      paymentType: Exclude<PaymentType, 'REFUND'>;
      amount: number;
      bankCode?: string;
    },
  ): Promise<{ paymentUrl: string; paymentCode: string }> {
    const { data } = await apiClient.post<{ paymentUrl: string; paymentCode: string }>(
      `/bookings/${bookingId}/payments/vnpay`,
      cleanParams(payload),
    );
    return data;
  },

  async verifyVnpayReturn(queryString: string): Promise<{
    success: boolean;
    message: string;
    paymentCode?: string;
    transactionRef?: string;
    bookingCode?: string;
    bookingStatus?: string;
  }> {
    const { data } = await apiClient.get(`/payments/vnpay-return${queryString}`);
    return data;
  },

  async listForBooking(bookingId: number): Promise<Payment[]> {
    const { data } = await apiClient.get<Payment[]>(`/bookings/${bookingId}/payments`);
    return data;
  },

  async listAdmin(params: {
    page?: number;
    limit?: number;
    status?: PaymentStatus | '';
    paymentType?: PaymentType | '';
    paymentMethod?: PaymentMethod | '';
    search?: string;
  }): Promise<
    PaginatedResponse<Payment> & {
      summary: { pendingPaymentsCount: number; pendingRefundsCount: number };
    }
  > {
    const { data } = await apiClient.get<{
      items: Payment[];
      meta: { total: number; page: number; limit: number; totalPages: number };
      summary: { pendingPaymentsCount: number; pendingRefundsCount: number };
    }>('/admin/payments', { params: cleanParams(params) });

    return {
      data: data.items,
      meta: {
        page: data.meta.page,
        limit: data.meta.limit,
        totalItems: data.meta.total,
        totalPages: data.meta.totalPages,
      },
      summary: data.summary,
    };
  },

  async adminVerify(paymentId: number): Promise<{ payment: Payment; booking: Booking }> {
    const { data } = await apiClient.patch(`/admin/payments/${paymentId}/verify`);
    return data;
  },

  async adminReject(paymentId: number, note: string): Promise<Payment> {
    const { data } = await apiClient.patch<Payment>(`/admin/payments/${paymentId}/reject`, {
      note,
    });
    return data;
  },

  async adminConfirmRefund(
    paymentId: number,
    payload: { transactionRef: string; note?: string },
  ): Promise<Payment> {
    const { data } = await apiClient.patch<Payment>(
      `/admin/payments/${paymentId}/refund`,
      cleanParams(payload),
    );
    return data;
  },
};

export const favoritesService = {
  async toggle(tourId: number): Promise<{ tourId: number; favorited: boolean; favoritesCount: number }> {
    const { data } = await apiClient.post(`/tours/${tourId}/favorite`);
    return data;
  },

  async listMe(params: { page?: number; limit?: number } = {}): Promise<PaginatedResponse<FavoriteItem>> {
    const { data } = await apiClient.get<PaginatedResponse<FavoriteItem>>('/users/me/favorites', {
      params: cleanParams(params),
    });
    return data;
  },
};

export const reviewsService = {
  async listByTour(
    tourId: number,
    params: { page?: number; limit?: number } = {},
  ): Promise<
    PaginatedResponse<Review> & { summary: { tourId: number; averageRating: number; approvedCount: number } }
  > {
    const { data } = await apiClient.get(`/tours/${tourId}/reviews`, {
      params: cleanParams(params),
    });
    return data;
  },

  async create(
    tourId: number,
    payload: { rating: number; comment: string; bookingId?: number },
  ): Promise<Review> {
    const { data } = await apiClient.post<Review>(
      `/tours/${tourId}/reviews`,
      cleanParams(payload),
    );
    return data;
  },

  async listAdmin(params: {
    status?: ReviewStatus | '';
    tourId?: number;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<Review>> {
    const { data } = await apiClient.get<PaginatedResponse<Review>>('/admin/reviews', {
      params: cleanParams(params),
    });
    return data;
  },

  async adminModerate(id: number, status: 'APPROVED' | 'HIDDEN'): Promise<Review> {
    const { data } = await apiClient.patch<Review>(`/admin/reviews/${id}/status`, { status });
    return data;
  },
};

export const analyticsService = {
  async getOverview(): Promise<AdminOverviewKpis> {
    const { data } = await apiClient.get<AdminOverviewKpis>('/admin/analytics/overview');
    return data;
  },

  async getRevenue(params: { fromDate?: string; toDate?: string } = {}): Promise<RevenueAnalyticsResponse> {
    const { data } = await apiClient.get<RevenueAnalyticsResponse>('/admin/analytics/revenue', {
      params: cleanParams(params),
    });
    return data;
  },

  async exportRevenueExcel(params: { fromDate?: string; toDate?: string } = {}): Promise<void> {
    const res = await apiClient.get<Blob>('/admin/analytics/revenue/export', {
      params: cleanParams(params),
      responseType: 'blob',
    });
    const suffix =
      params.fromDate || params.toDate
        ? `${params.fromDate || 'tu-dau'}_den_${params.toDate || 'hien-tai'}`
        : 'tat-ca';
    const url = window.URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bao-cao-doanh-thu-${suffix}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async getDepositReceivables(): Promise<DepositReceivablesResponse> {
    const { data } = await apiClient.get<DepositReceivablesResponse>(
      '/admin/analytics/deposit-receivables',
    );
    return data;
  },

  async getOccupancy(
    params: { tourId?: number; status?: TourScheduleStatus | '' } = {},
  ): Promise<OccupancyAnalyticsResponse> {
    const { data } = await apiClient.get<OccupancyAnalyticsResponse>('/admin/analytics/occupancy', {
      params: cleanParams(params),
    });
    return data;
  },
};

