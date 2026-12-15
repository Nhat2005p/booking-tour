export const formatVND = (amount: number | string | null | undefined): string => {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return '0 ₫';
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(num);
};

export const formatDate = (value: string | Date | null | undefined): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

export const formatDateTime = (value: string | Date | null | undefined): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

export const formatDuration = (days: number): string => {
  if (!days || days <= 1) return 'Trong ngày';
  return `${days}N${days - 1}Đ`;
};

export const formatCountdown = (expiresAt: string): string => {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Đã hết hạn giữ chỗ';
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `Còn ${hours}:${minutes}:${seconds} để giữ chỗ`;
};

export const FALLBACK_TOUR_IMAGES = [
  '/images/home-2.jpg',
  '/images/home-3.jpg',
  '/images/home-4.jpg',
  '/images/home-5.jpg',
  '/images/home-6.jpg',
  '/images/home-7.jpg',
];

export const getTourCoverImage = (tour: {
  id: number;
  slug?: string;
  images?: { url: string }[];
}): string => {
  if (tour.images && tour.images.length > 0 && tour.images[0].url) {
    return tour.images[0].url;
  }
  const slug = (tour.slug || '').toLowerCase();
  if (slug.includes('phu-quoc')) return '/images/home-2.jpg';
  if (slug.includes('ha-long')) return '/images/home-3.jpg';
  if (slug.includes('sapa') || slug.includes('fansipan')) return '/images/home-4.jpg';
  if (slug.includes('da-nang') || slug.includes('hoi-an') || slug.includes('hue')) {
    return '/images/home-5.jpg';
  }
  const idx = Math.abs(Number(tour.id || 1) - 1) % FALLBACK_TOUR_IMAGES.length;
  return FALLBACK_TOUR_IMAGES[idx];
};

export const calculateRefundPreview = (
  paidAmount: number,
  startDate: string,
  bookingStatus: string,
): { percent: number; amount: number; daysBefore: number } => {
  if (bookingStatus === 'PENDING_PAYMENT' || paidAmount <= 0) {
    return { percent: 0, amount: 0, daysBefore: 0 };
  }
  const diffMs = new Date(startDate).getTime() - Date.now();
  const daysBefore = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (daysBefore >= 7) {
    return { percent: 80, amount: Math.round(paidAmount * 0.8), daysBefore };
  }
  if (daysBefore >= 3) {
    return { percent: 50, amount: Math.round(paidAmount * 0.5), daysBefore };
  }
  return { percent: 0, amount: 0, daysBefore };
};

