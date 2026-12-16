import type {
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  ReviewStatus,
  TourScheduleStatus,
  TourStatus,
  UserStatus,
  VoucherStatus,
} from '../types';

export interface StatusConfig {
  label: string;
  className: string;
}

export const BOOKING_STATUS: Record<BookingStatus, StatusConfig> = {
  PENDING_PAYMENT: { label: 'Chờ thanh toán', className: 'bg-gold-100 text-gold-700' },
  DEPOSITED: { label: 'Đã cọc 30%', className: 'bg-teal-100 text-teal-800' },
  PAID: { label: 'Đã thanh toán đủ', className: 'bg-navy-900 text-ivory' },
  COMPLETED: { label: 'Hoàn thành', className: 'bg-green-100 text-green-800' },
  CANCELLED: { label: 'Đã hủy', className: 'bg-stone-100 text-stone-800' },
  EXPIRED: { label: 'Hết hạn', className: 'bg-stone-100 text-stone-800' },
};

export const SCHEDULE_STATUS: Record<TourScheduleStatus, StatusConfig> = {
  OPEN: { label: 'Đang mở bán', className: 'bg-teal-100 text-teal-800' },
  FULL: { label: 'Hết chỗ', className: 'bg-gold-100 text-gold-700' },
  CLOSED: { label: 'Đã đóng', className: 'bg-stone-100 text-stone-800' },
  COMPLETED: { label: 'Đã hoàn thành', className: 'bg-green-100 text-green-800' },
};

export const PAYMENT_STATUS: Record<PaymentStatus, StatusConfig> = {
  PENDING: { label: 'Chờ duyệt', className: 'bg-gold-100 text-gold-700' },
  PAID: { label: 'Đã duyệt', className: 'bg-teal-100 text-teal-800' },
  REFUNDED: { label: 'Đã hoàn tiền', className: 'bg-stone-100 text-stone-800' },
  FAILED: { label: 'Từ chối', className: 'bg-red-100 text-red-800' },
};

export const PAYMENT_TYPE_LABEL: Record<PaymentType, StatusConfig> = {
  DEPOSIT: { label: 'Đặt cọc 30%', className: 'border border-border bg-ivory text-navy-900' },
  FINAL_PAYMENT: { label: 'Đóng nốt 70%', className: 'border border-border bg-ivory text-navy-900' },
  FULL_PAYMENT: { label: 'Thanh toán 100%', className: 'bg-navy-100 text-navy-900' },
  REFUND: { label: 'Hoàn tiền', className: 'bg-stone-100 text-stone-800' },
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  BANK_TRANSFER: 'Chuyển khoản',
  CASH: 'Tiền mặt',
  MOCK_GATEWAY: 'Cổng thanh toán',
};

export const TOUR_STATUS: Record<TourStatus, StatusConfig> = {
  DRAFT: { label: 'Bản nháp', className: 'bg-stone-100 text-stone-800' },
  PUBLISHED: { label: 'Đang mở bán', className: 'bg-teal-100 text-teal-800' },
  CLOSED: { label: 'Ngừng mở bán', className: 'bg-red-100 text-red-800' },
};

export const REVIEW_STATUS: Record<ReviewStatus, StatusConfig> = {
  PENDING: { label: 'Chờ duyệt', className: 'bg-gold-100 text-gold-700' },
  APPROVED: { label: 'Đã hiển thị', className: 'bg-green-100 text-green-800' },
  HIDDEN: { label: 'Đã ẩn', className: 'bg-stone-100 text-stone-800' },
};

export const USER_STATUS: Record<UserStatus, StatusConfig> = {
  ACTIVE: { label: 'Đang hoạt động', className: 'bg-green-100 text-green-800' },
  INACTIVE: { label: 'Chưa kích hoạt', className: 'bg-gold-100 text-gold-700' },
  LOCKED: { label: 'Đã khóa', className: 'bg-red-100 text-red-800' },
};

export const VOUCHER_STATUS: Record<VoucherStatus, StatusConfig> = {
  ACTIVE: { label: 'Đang áp dụng', className: 'bg-teal-100 text-teal-800' },
  INACTIVE: { label: 'Ngừng áp dụng', className: 'bg-stone-100 text-stone-800' },
};

