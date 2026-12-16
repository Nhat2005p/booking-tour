export type UserRole = 'USER' | 'ADMIN';
export type UserStatus = 'INACTIVE' | 'ACTIVE' | 'LOCKED';
export type TourStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
export type TourScheduleStatus = 'OPEN' | 'FULL' | 'CLOSED' | 'COMPLETED';
export type VoucherDiscountType = 'PERCENT' | 'FIXED';
export type VoucherStatus = 'ACTIVE' | 'INACTIVE';
export type PaymentOption = 'DEPOSIT' | 'FULL';
export type BookingStatus =
  | 'PENDING_PAYMENT'
  | 'DEPOSITED'
  | 'PAID'
  | 'COMPLETED'
  | 'EXPIRED'
  | 'CANCELLED';
export type PaymentType = 'DEPOSIT' | 'FINAL_PAYMENT' | 'FULL_PAYMENT' | 'REFUND';
export type PaymentMethod = 'BANK_TRANSFER' | 'CASH' | 'MOCK_GATEWAY';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type ReviewStatus = 'PENDING' | 'APPROVED' | 'HIDDEN';
export type PassengerType = 'ADULT' | 'CHILD' | 'INFANT';

export interface BookingPassenger {
  id?: number;
  bookingId?: number;
  fullName: string;
  dateOfBirth?: string | null;
  idNumber?: string | null;
  passengerType: PassengerType;
  unitPrice?: string | number;
  specialNote?: string | null;
}

export interface CreateBookingPassengerInput {
  fullName: string;
  dateOfBirth?: string;
  idNumber?: string;
  passengerType: PassengerType;
  specialNote?: string;
}

export interface SchedulePassengerManifest {
  schedule: TourSchedule;
  totalPassengers: number;
  passengers: Array<{
    passengerId: number;
    bookingId: number;
    bookingCode: string;
    bookingStatus: BookingStatus;
    bookedBy: { id: number; fullName: string; phone: string | null } | null;
    fullName: string;
    dateOfBirth: string | null;
    idNumber: string | null;
    passengerType: PassengerType;
    unitPrice: number;
    specialNote: string | null;
  }>;
}

export interface AdminOverviewKpis {
  pendingPaymentsCount: number;
  pendingRefundsCount: number;
  pendingReviewsCount: number;
  activeCustomersCount: number;
}

export interface RevenueAnalyticsResponse {
  summary: {
    grossPaid: number;
    totalRefunded: number;
    netRevenue: number;
    paidTransactionsCount: number;
    refundedTransactionsCount: number;
  };
  byMonth: Array<{
    month: string;
    grossPaid: number;
    totalRefunded: number;
    netRevenue: number;
  }>;
  byCategory: Array<{
    categoryId: number;
    categoryName: string;
    grossPaid: number;
    totalRefunded: number;
    netRevenue: number;
  }>;
}

export interface DepositReceivablesResponse {
  summary: {
    depositedBookingsCount: number;
    totalOrderAmount: number;
    totalDepositedAmount: number;
    totalRemainingAmount: number;
  };
  byTour: Array<{
    tourId: number;
    tourTitle: string;
    bookingsCount: number;
    paidAmount: number;
    remainingAmount: number;
  }>;
}

export interface OccupancyAnalyticsResponse {
  summary: {
    totalSchedules: number;
    totalBooked: number;
    totalCapacity: number;
    overallOccupancyRate: number;
  };
  schedules: Array<{
    scheduleId: number;
    tourId: number;
    tourTitle: string;
    startDate: string;
    endDate: string;
    status: TourScheduleStatus;
    bookedCount: number;
    maxParticipants: number;
    availableSlots: number;
    occupancyRate: number;
  }>;
}

export interface User {
  id: number;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  avatarUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  tourCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Attachment {
  id: string;
  attachableType: 'User' | 'Tour' | 'Payment';
  attachableId: number;
  url: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  createdAt: string;
}

export interface TourSchedule {
  id: number;
  tourId: number;
  startDate: string;
  endDate: string;
  price: string;
  childPrice?: string | null;
  infantPrice?: string | null;
  effectiveChildPrice?: number;
  effectiveInfantPrice?: number;
  maxParticipants: number;
  bookedCount: number;
  availableSlots?: number;
  status: TourScheduleStatus;
  tour?: Tour;
  createdAt?: string;
  updatedAt?: string;
}

export interface Review {
  id: number;
  userId: number;
  tourId: number;
  bookingId: number;
  rating: number;
  comment: string;
  status: ReviewStatus;
  createdAt: string;
  updatedAt?: string;
  user?: Pick<User, 'id' | 'fullName' | 'email'> & { avatarUrl?: string | null };
  tour?: Pick<Tour, 'id' | 'title' | 'slug'>;
}

export interface Tour {
  id: number;
  categoryId: number;
  title: string;
  slug: string;
  description: string;
  itinerary: string;
  includedServices?: string | null;
  excludedServices?: string | null;
  basePrice: string;
  durationDays: number;
  maxAdvanceBookingDays?: number | null;
  departureLocation: string;
  destination: string;
  status: TourStatus;
  createdAt: string;
  updatedAt: string;
  category?: Category;
  schedules?: TourSchedule[];
  images?: Attachment[];
  reviews?: Review[];
  reviewSummary?: {
    totalReviews: number;
    averageRating: number;
  };
}

export interface Voucher {
  id: number;
  code: string;
  discountType: VoucherDiscountType;
  discountValue: string;
  maxDiscountAmount: string | null;
  minOrderAmount: string;
  usageLimit: number;
  usedCount: number;
  startAt: string;
  endAt: string;
  status: VoucherStatus;
  createdAt?: string;
}

export interface Payment {
  id: number;
  bookingId: number;
  paymentCode: string;
  paymentType: PaymentType;
  paymentMethod: PaymentMethod;
  amount: string;
  status: PaymentStatus;
  idempotencyKey?: string | null;
  transactionRef: string | null;
  note: string | null;
  verifiedBy?: number | null;
  verifiedAt?: string | null;
  paidAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  booking?: Booking;
}

export interface Booking {
  id: number;
  bookingCode: string;
  userId: number;
  tourScheduleId: number;
  voucherId: number | null;
  numPeople: number;
  unitPrice: string;
  discountAmount: string;
  totalAmount: string;
  depositAmount: string;
  paidAmount: string;
  paymentOption: PaymentOption;
  status: BookingStatus;
  holdExpiresAt: string;
  cancelReason: string | null;
  cancelledAt: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  user?: User;
  tourSchedule?: TourSchedule & { tour?: Tour };
  voucher?: Voucher | null;
  payments?: Payment[];
  passengers?: BookingPassenger[];
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
    hasNextPage?: boolean;
    hasPreviousPage?: boolean;
  };
}

export interface FavoriteItem {
  tourId: number;
  favoritedAt: string;
  tour: Tour;
}

