export const formatVND = (amount: number | string | null | undefined): string => {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return '0 ₫';
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(num);
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

export const formatDate = (value: string | Date | null | undefined): string => {
  if (!value) return '—';
  if (typeof value === 'string') {
    const pureDate = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (pureDate) {
      return `${pureDate[3]}/${pureDate[2]}/${pureDate[1]}`;
    }
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
};

export const formatDateTime = (value: string | Date | null | undefined): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()} ${pad2(
    date.getHours(),
  )}:${pad2(date.getMinutes())}`;
};

export const toIsoDateInput = (value: string | Date | null | undefined): string => {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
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

const CATEGORY_COVER_MAP: Record<string, string> = {
  'tour-bien-dao': '/images/home-6.jpg',
  'tour-du-thuyen-vinh': '/images/home-3.jpg',
  'tour-nui-kham-pha': '/images/home-4.jpg',
  'tour-trekking-trai-nghiem': '/images/home-4.jpg',
  'tour-van-hoa-di-san': '/images/home-5.jpg',
  'tour-dong-nam-a': '/images/home-5.jpg',
  'tour-dong-bac-a': '/images/home-5.jpg',
  'tour-nghi-duong-cao-nguyen': '/images/home-7.jpg',
  'tour-mien-tay-song-nuoc': '/images/home-7.jpg',
  'tour-tam-linh-le-hoi': '/images/home-7.jpg',
};

export const getTourCoverImage = (tour: {
  id: number;
  slug?: string;
  images?: { url: string }[];
  category?: { slug?: string; name?: string } | null;
}): string => {
  if (tour.images && tour.images.length > 0 && tour.images[0].url) {
    return tour.images[0].url;
  }

  const slug = (tour.slug || '').toLowerCase();
  if (
    slug.includes('phu-quoc') ||
    slug.includes('phan-thiet') ||
    slug.includes('mui-ne') ||
    slug.includes('con-dao')
  ) {
    return '/images/home-2.jpg';
  }
  if (
    slug.includes('nha-trang') ||
    slug.includes('quy-nhon') ||
    slug.includes('ky-co') ||
    slug.includes('ly-son') ||
    slug.includes('phu-quy') ||
    slug.includes('bali')
  ) {
    return '/images/home-6.jpg';
  }
  if (slug.includes('ha-long') || slug.includes('lan-ha') || slug.includes('cat-ba')) {
    return '/images/home-3.jpg';
  }
  if (
    slug.includes('sapa') ||
    slug.includes('fansipan') ||
    slug.includes('ha-giang') ||
    slug.includes('moc-chau') ||
    slug.includes('cao-bang') ||
    slug.includes('ta-nang') ||
    slug.includes('phong-nha')
  ) {
    return '/images/home-4.jpg';
  }
  if (
    slug.includes('da-nang') ||
    slug.includes('hoi-an') ||
    slug.includes('hue') ||
    slug.includes('ha-noi') ||
    slug.includes('dai-loan') ||
    slug.includes('nhat-ban') ||
    slug.includes('han-quoc') ||
    slug.includes('thai-lan') ||
    slug.includes('singapore')
  ) {
    return '/images/home-5.jpg';
  }
  if (
    slug.includes('da-lat') ||
    slug.includes('mang-den') ||
    slug.includes('buon-ma-thuot') ||
    slug.includes('mien-tay') ||
    slug.includes('ca-mau') ||
    slug.includes('ninh-binh') ||
    slug.includes('yen-tu')
  ) {
    return '/images/home-7.jpg';
  }

  const catSlug = (tour.category?.slug || '').toLowerCase();
  if (catSlug && CATEGORY_COVER_MAP[catSlug]) {
    return CATEGORY_COVER_MAP[catSlug];
  }

  return '/images/home-1.jpg';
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

