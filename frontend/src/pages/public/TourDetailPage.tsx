import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Heart,
  Image as ImageIcon,
  Info,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Star,
  Tag,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Modal } from '../../components/Modal';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { getErrorMessage } from '../../lib/api';
import {
  formatDate,
  formatDuration,
  formatVND,
  getTourCoverImage,
} from '../../lib/format';
import { SCHEDULE_STATUS } from '../../lib/status';
import { bookingsService, reviewsService, vouchersService } from '../../services/commerce.service';
import { toursService } from '../../services/tours-schedules.service';
import type {
  CreateBookingPassengerInput,
  PassengerType,
  PaymentOption,
  Review,
  Tour,
  TourSchedule,
} from '../../types';

export const TourDetailPage: React.FC = () => {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { user, favoriteIds, toggleFavorite } = useAuth();

  const [tour, setTour] = useState<Tour | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewSummary, setReviewSummary] = useState({ totalReviews: 0, averageRating: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedScheduleId, setSelectedScheduleId] = useState<number | null>(null);
  const [numPeople, setNumPeople] = useState(2);
  const [paymentOption, setPaymentOption] = useState<PaymentOption>('DEPOSIT');
  const [voucherCode, setVoucherCode] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    discountAmount: number;
  } | null>(null);
  const [voucherMsg, setVoucherMsg] = useState('');
  const [voucherErr, setVoucherErr] = useState('');
  const [note, setNote] = useState('');
  const [usePassengers, setUsePassengers] = useState(false);
  const [passengers, setPassengers] = useState<CreateBookingPassengerInput[]>([
    { fullName: '', dateOfBirth: '', idNumber: '', passengerType: 'ADULT', specialNote: '' },
    { fullName: '', dateOfBirth: '', idNumber: '', passengerType: 'ADULT', specialNote: '' },
  ]);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState('');

  const [openDays, setOpenDays] = useState<Record<number, boolean>>({ 0: true });
  const [galleryOpen, setGalleryOpen] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await toursService.getPublicBySlug(slug);
      setTour(data);

      const schedules = data.schedules || [];
      const firstOpen = schedules.find(
        (s) => s.status === 'OPEN' && (s.availableSlots ?? s.maxParticipants - s.bookedCount) > 0,
      );
      if (firstOpen) {
        setSelectedScheduleId(Number(firstOpen.id));
      }

      if (data.reviews && data.reviewSummary) {
        setReviews(data.reviews);
        setReviewSummary(data.reviewSummary);
      } else {
        try {
          const revRes = await reviewsService.listByTour(Number(data.id), { page: 1, limit: 20 });
          setReviews(revRes.data);
          setReviewSummary({
            totalReviews: revRes.summary?.approvedCount ?? revRes.data.length,
            averageRating: revRes.summary?.averageRating ?? 0,
          });
        } catch {
          setReviews([]);
        }
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Không tìm thấy thông tin tour này.'));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const schedules: TourSchedule[] = tour?.schedules || [];
  const selectedSchedule = useMemo(
    () => schedules.find((s) => Number(s.id) === selectedScheduleId) || null,
    [schedules, selectedScheduleId],
  );

  const unitPrice = Number(selectedSchedule?.price ?? tour?.basePrice ?? 0);
  const childUnitPrice = useMemo(() => {
    if (selectedSchedule?.effectiveChildPrice !== undefined) {
      return Number(selectedSchedule.effectiveChildPrice);
    }
    if (selectedSchedule?.childPrice !== undefined && selectedSchedule?.childPrice !== null) {
      return Number(selectedSchedule.childPrice);
    }
    return Math.round(unitPrice * 0.7);
  }, [selectedSchedule, unitPrice]);

  const infantUnitPrice = useMemo(() => {
    if (selectedSchedule?.effectiveInfantPrice !== undefined) {
      return Number(selectedSchedule.effectiveInfantPrice);
    }
    if (selectedSchedule?.infantPrice !== undefined && selectedSchedule?.infantPrice !== null) {
      return Number(selectedSchedule.infantPrice);
    }
    return 0;
  }, [selectedSchedule]);

  useEffect(() => {
    setPassengers((prev) => {
      if (prev.length === numPeople) return prev;
      if (prev.length > numPeople) return prev.slice(0, numPeople);
      const extra = Array.from({ length: numPeople - prev.length }, () => ({
        fullName: '',
        dateOfBirth: '',
        idNumber: '',
        passengerType: 'ADULT' as PassengerType,
        specialNote: '',
      }));
      return [...prev, ...extra];
    });
  }, [numPeople]);

  const getPassengerPrice = useCallback(
    (type: PassengerType) => {
      if (type === 'CHILD') return childUnitPrice;
      if (type === 'INFANT') return infantUnitPrice;
      return unitPrice;
    },
    [childUnitPrice, infantUnitPrice, unitPrice],
  );

  const subtotal = useMemo(() => {
    if (!usePassengers) return unitPrice * numPeople;
    return passengers.reduce((sum, p) => sum + getPassengerPrice(p.passengerType), 0);
  }, [usePassengers, unitPrice, numPeople, passengers, getPassengerPrice]);

  const discountAmount = appliedVoucher?.discountAmount ?? 0;
  const totalAmount = Math.max(0, subtotal - discountAmount);
  const depositAmount = Math.round(totalAmount * 0.3);
  const payNowAmount = paymentOption === 'DEPOSIT' ? depositAmount : totalAmount;

  // Reset applied voucher if subtotal changes
  useEffect(() => {
    setAppliedVoucher(null);
    setVoucherMsg('');
    setVoucherErr('');
  }, [subtotal]);

  const galleryImages = useMemo(() => {
    if (!tour) return [];
    const uploaded = (tour.images || []).map((img) => img.url).filter(Boolean);
    if (uploaded.length > 0) {
      return uploaded;
    }
    return [getTourCoverImage(tour)];
  }, [tour]);

  const itineraryDays = useMemo(() => {
    if (!tour?.itinerary) return [];
    const normalized = tour.itinerary
      .replace(/\r\n/g, '\n')
      // Split inline "Ngày 2:" / "Day 2:" even if typed on the same line
      .replace(/(?<!^|\n)\s+(?=(?:Ngày|Day)\s+\d+\s*[:–-])/gi, '\n');
    const lines = normalized
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.length > 0 ? lines : [tour.itinerary];
  }, [tour?.itinerary]);

  const includedServiceItems = useMemo(() => {
    if (tour?.includedServices?.trim()) {
      return tour.includedServices
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((line) => line.replace(/^[\s•\-*]+/, '').trim())
        .filter(Boolean);
    }
    if (!tour) return [];
    const defaults = [
      'Xe du lịch đưa đón theo lịch trình và vé tham quan các điểm chính.',
      'Hướng dẫn viên chuyên nghiệp đồng hành và hỗ trợ suốt tuyến.',
      'Bảo hiểm du lịch trọn gói theo danh sách hành khách đăng ký.',
    ];
    if (tour.durationDays > 1) {
      defaults.splice(
        1,
        0,
        'Lưu trú khách sạn/resort tiêu chuẩn (2 khách/phòng) và các bữa ăn theo chương trình.',
      );
    } else {
      defaults.splice(1, 0, 'Bữa ăn theo chương trình và nước uống phục vụ trên xe.');
    }
    return defaults;
  }, [tour]);

  const excludedServiceItems = useMemo(() => {
    if (!tour?.excludedServices?.trim()) return [];
    return tour.excludedServices
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.replace(/^[\s•\-*]+/, '').trim())
      .filter(Boolean);
  }, [tour?.excludedServices]);

  // Open all days by default so user sees full day-by-day schedule clearly
  useEffect(() => {
    if (itineraryDays.length > 0) {
      const initial: Record<number, boolean> = {};
      itineraryDays.forEach((_, idx) => {
        initial[idx] = true;
      });
      setOpenDays(initial);
    }
  }, [itineraryDays]);

  const handleApplyVoucher = async () => {
    setVoucherErr('');
    setVoucherMsg('');
    if (!voucherCode.trim()) return;
    if (!user) {
      setVoucherErr('Vui lòng đăng nhập để kiểm tra mã giảm giá.');
      return;
    }
    try {
      const res = await vouchersService.validate({
        code: voucherCode.trim(),
        orderAmount: subtotal,
      });
      setAppliedVoucher({ code: res.code, discountAmount: res.discountAmount });
      setVoucherMsg(`Áp dụng mã ${res.code} thành công — giảm ${formatVND(res.discountAmount)}`);
    } catch (err) {
      setAppliedVoucher(null);
      setVoucherErr(getErrorMessage(err, 'Mã giảm giá không hợp lệ hoặc chưa đủ điều kiện.'));
    }
  };

  const handleBookTour = async () => {
    setBookingError('');
    if (!user) {
      navigate('/auth');
      return;
    }
    if (user.role !== 'USER') {
      setBookingError(
        'Tài khoản Quản trị viên không thể đặt tour. Vui lòng đăng nhập tài khoản Khách hàng.',
      );
      return;
    }
    if (!selectedScheduleId) {
      setBookingError('Vui lòng chọn một đợt khởi hành còn chỗ.');
      return;
    }

    if (usePassengers) {
      const missingName = passengers.some((p) => !p.fullName.trim());
      if (missingName) {
        setBookingError('Vui lòng nhập đầy đủ họ tên cho tất cả hành khách đi cùng.');
        return;
      }
      const hasAdult = passengers.some((p) => p.passengerType === 'ADULT');
      if (!hasAdult) {
        setBookingError('Mỗi đơn đặt tour phải có ít nhất 1 hành khách Người lớn.');
        return;
      }
    }

    setBookingLoading(true);
    try {
      await bookingsService.create({
        tourScheduleId: selectedScheduleId,
        numPeople,
        paymentOption,
        voucherCode: appliedVoucher?.code,
        note: note.trim() || undefined,
        passengers: usePassengers ? passengers : undefined,
      });
      navigate('/account/bookings');
    } catch (err) {
      setBookingError(getErrorMessage(err, 'Không thể tạo đơn đặt tour. Vui lòng kiểm tra lại.'));
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-6 py-12">
        <div className="h-[460px] animate-pulse rounded-lg border border-border bg-white" />
      </div>
    );
  }

  if (error || !tour) {
    return (
      <div className="mx-auto max-w-[1280px] px-6 py-16 text-center">
        <h2 className="font-heading text-2xl font-semibold text-navy-900">
          {error || 'Không tìm thấy tour'}
        </h2>
        <Link to="/" className="btn-primary mt-6">
          Quay lại danh sách tour
        </Link>
      </div>
    );
  }

  const isFavorited = favoriteIds.has(Number(tour.id));
  const maxSelectableGuests = selectedSchedule
    ? Math.min(
        10,
        Math.max(
          1,
          selectedSchedule.availableSlots ??
            selectedSchedule.maxParticipants - selectedSchedule.bookedCount,
        ),
      )
    : 10;

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-8">
      {/* Breadcrumb */}
      <nav className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted">
        <Link to="/" className="hover:text-navy-900">
          Trang chủ
        </Link>
        <span>/</span>
        {tour.category?.name && (
          <>
            <span>{tour.category.name}</span>
            <span>/</span>
          </>
        )}
        <span className="font-medium text-navy-900">{tour.title}</span>
      </nav>

      {/* Title Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <h1 className="font-heading text-2xl font-bold text-navy-900 md:text-3xl">
            {tour.title}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-body">
            <span className="tabular inline-flex items-center gap-1 font-medium text-navy-900">
              <Star className="h-4 w-4 fill-current text-gold-star" />
              {reviewSummary.averageRating > 0 ? reviewSummary.averageRating.toFixed(1) : 'Mới'}
              <span className="font-normal text-body">
                ({reviewSummary.totalReviews} đánh giá)
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-teal-800" />
              {tour.departureLocation} → {tour.destination}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-navy-700" />
              {formatDuration(tour.durationDays)}
            </span>
            {tour.maxAdvanceBookingDays ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-100 px-3 py-0.5 text-xs font-medium text-gold-700">
                <Calendar className="h-3.5 w-3.5" />
                Đặt trước tối đa {tour.maxAdvanceBookingDays} ngày
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            if (!user) return navigate('/auth');
            await toggleFavorite(Number(tour.id));
          }}
          className={`btn-outline shrink-0 ${isFavorited ? 'border-red-600 text-red-600' : ''}`}
        >
          <Heart className={`h-4 w-4 ${isFavorited ? 'fill-current' : ''}`} />
          {isFavorited ? 'Đã lưu yêu thích' : 'Lưu vào yêu thích'}
        </button>
      </div>

      {/* Adaptive Photo Gallery — shows only real uploaded tour images or 1 category-matched cover */}
      <div className="relative mt-6 overflow-hidden rounded-lg border border-border bg-stone-100">
        {galleryImages.length === 1 && (
          <button
            type="button"
            onClick={() => setGalleryOpen(true)}
            className="group block aspect-[16/9] w-full overflow-hidden md:h-[440px] md:aspect-auto"
          >
            <img
              src={galleryImages[0]}
              alt={tour.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </button>
        )}

        {galleryImages.length === 2 && (
          <div className="grid grid-cols-1 gap-2 md:h-[420px] md:grid-cols-2">
            {galleryImages.map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setGalleryOpen(true)}
                className="group h-64 overflow-hidden bg-stone-100 md:h-full"
              >
                <img
                  src={url}
                  alt={`${tour.title} ${idx + 1}`}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </button>
            ))}
          </div>
        )}

        {galleryImages.length === 3 && (
          <div className="grid grid-cols-1 gap-2 md:h-[420px] md:grid-cols-3 md:grid-rows-2">
            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="group h-64 overflow-hidden bg-stone-100 md:col-span-2 md:row-span-2 md:h-full"
            >
              <img
                src={galleryImages[0]}
                alt={tour.title}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </button>
            {galleryImages.slice(1, 3).map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setGalleryOpen(true)}
                className="group hidden overflow-hidden bg-stone-100 md:block"
              >
                <img
                  src={url}
                  alt={`${tour.title} ${idx + 2}`}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </button>
            ))}
          </div>
        )}

        {galleryImages.length === 4 && (
          <div className="grid grid-cols-1 gap-2 md:h-[420px] md:grid-cols-4 md:grid-rows-2">
            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="group h-64 overflow-hidden bg-stone-100 md:col-span-2 md:row-span-2 md:h-full"
            >
              <img
                src={galleryImages[0]}
                alt={tour.title}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </button>
            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="group hidden overflow-hidden bg-stone-100 md:col-span-2 md:block"
            >
              <img
                src={galleryImages[1]}
                alt={`${tour.title} 2`}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </button>
            {galleryImages.slice(2, 4).map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setGalleryOpen(true)}
                className="group hidden overflow-hidden bg-stone-100 md:block"
              >
                <img
                  src={url}
                  alt={`${tour.title} ${idx + 3}`}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </button>
            ))}
          </div>
        )}

        {galleryImages.length >= 5 && (
          <div className="grid grid-cols-1 gap-2 md:h-[420px] md:grid-cols-4 md:grid-rows-2">
            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="group h-64 overflow-hidden bg-stone-100 md:col-span-2 md:row-span-2 md:h-full"
            >
              <img
                src={galleryImages[0]}
                alt={tour.title}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </button>
            {galleryImages.slice(1, 5).map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setGalleryOpen(true)}
                className="group hidden overflow-hidden bg-stone-100 md:block"
              >
                <img
                  src={url}
                  alt={`${tour.title} ${idx + 2}`}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setGalleryOpen(true)}
          className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-md border border-border bg-white px-4 py-2 text-sm font-medium text-navy-900 transition-colors hover:bg-ivory"
        >
          <ImageIcon className="h-4 w-4" />
          {galleryImages.length > 1 ? `Xem tất cả ảnh (${galleryImages.length})` : 'Xem ảnh lớn'}
        </button>
      </div>

      {/* 2-Column Main Content + Sticky Booking Sidebar */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          {/* Description & Overview */}
          <div className="card-base p-6 space-y-5">
            <div>
              <h2 className="font-heading text-xl font-semibold text-navy-900">
                Tổng quan hành trình
              </h2>
              <p className="mt-1 text-xs text-muted">
                Thông tin chi tiết về tuyến điểm, trải nghiệm nổi bật, dịch vụ đi kèm và lưu ý trước chuyến đi.
              </p>
            </div>

            {/* Quick Facts Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-md border border-border bg-ivory p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                  Tuyến hành trình
                </p>
                <p className="mt-1 text-xs font-semibold text-navy-900">
                  {tour.departureLocation} → {tour.destination}
                </p>
              </div>
              <div className="rounded-md border border-border bg-ivory p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                  Thời lượng
                </p>
                <p className="mt-1 text-xs font-semibold text-navy-900">
                  {formatDuration(tour.durationDays)} ({tour.durationDays} ngày)
                </p>
              </div>
              <div className="rounded-md border border-border bg-ivory p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                  Danh mục
                </p>
                <p className="mt-1 text-xs font-semibold text-navy-900">
                  {tour.category?.name || 'Tour chọn lọc'}
                </p>
              </div>
              <div className="rounded-md border border-border bg-ivory p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                  Thanh toán
                </p>
                <p className="mt-1 text-xs font-semibold text-teal-800">
                  Hỗ trợ đặt cọc trước
                </p>
              </div>
            </div>

            {/* Rich Multi-Paragraph Overview */}
            <div className="space-y-3 text-base leading-relaxed text-body">
              {tour.description
                .split(/\n\s*\n/)
                .map((para) => para.trim())
                .filter(Boolean)
                .map((para, idx) => (
                  <p key={idx} className="whitespace-pre-line">
                    {para}
                  </p>
                ))}
            </div>

            {/* Included / Excluded & Age Policy */}
            <div className="grid grid-cols-1 gap-4 border-t border-border pt-5 sm:grid-cols-2">
              <div className="space-y-4 rounded-md border border-border bg-teal-100 p-4">
                <div>
                  <h3 className="font-heading text-sm font-semibold text-teal-800">
                    Dịch vụ bao gồm trong tour
                  </h3>
                  <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-navy-900">
                    {includedServiceItems.map((item, idx) => (
                      <li key={idx}>• {item}</li>
                    ))}
                  </ul>
                </div>

                {excludedServiceItems.length > 0 && (
                  <div className="border-t border-border pt-3">
                    <h4 className="font-heading text-xs font-semibold text-navy-900">
                      Không bao gồm
                    </h4>
                    <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-body">
                      {excludedServiceItems.map((item, idx) => (
                        <li key={idx}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="rounded-md border border-border bg-ivory p-4">
                <h3 className="font-heading text-sm font-semibold text-navy-900">
                  Chính sách độ tuổi & Lưu ý
                </h3>
                <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-body">
                  <li>• <strong>Người lớn (≥ 12 tuổi):</strong> 100% giá vé đợt khởi hành.</li>
                  <li>• <strong>Trẻ em (2 – 11 tuổi):</strong> Giá ưu đãi theo từng đợt (mặc định 70%).</li>
                  <li>• <strong>Em bé (&lt; 2 tuổi):</strong> Miễn phí hoặc phụ thu nhẹ theo lịch khởi hành.</li>
                  <li>
                    • Quý khách mang theo CCCD/Hộ chiếu bản gốc khi khởi hành; nếu chọn đặt cọc, phần
                    còn lại cần hoàn tất trước ngày đi ít nhất 3 ngày.
                    {tour.maxAdvanceBookingDays
                      ? ` Tour hỗ trợ đặt trước tối đa ${tour.maxAdvanceBookingDays} ngày.`
                      : ''}
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Departure Schedules Selector */}
          <div className="card-base p-6">
            <h2 className="font-heading text-xl font-semibold text-navy-900">
              Chọn đợt khởi hành
            </h2>
            <p className="mt-1 text-sm text-body">
              Chọn ngày khởi hành phù hợp với lịch trình của bạn.
            </p>

            {schedules.length === 0 ? (
              <div className="mt-4 rounded-md border border-border bg-ivory p-4 text-sm text-body">
                Hiện chưa có đợt khởi hành mở bán công khai cho tour này.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {schedules.map((sch) => {
                  const slots = sch.availableSlots ?? Math.max(0, sch.maxParticipants - sch.bookedCount);
                  const isAvailable = sch.status === 'OPEN' && slots > 0;
                  const isSelected = selectedScheduleId === Number(sch.id);

                  return (
                    <button
                      key={sch.id}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => {
                        setSelectedScheduleId(Number(sch.id));
                        if (numPeople > Math.min(10, slots)) {
                          setNumPeople(Math.max(1, Math.min(10, slots)));
                        }
                      }}
                      className={`flex w-full flex-col justify-between gap-3 rounded-md border p-4 text-left transition-colors sm:flex-row sm:items-center ${
                        isSelected
                          ? 'border-navy-900 bg-navy-100'
                          : 'border-border bg-white hover:border-navy-700'
                      } disabled:cursor-not-allowed disabled:opacity-55`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            isSelected
                              ? 'border-navy-900 bg-navy-900 text-ivory'
                              : 'border-border bg-white'
                          }`}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <div>
                          <p className="tabular font-heading text-base font-semibold text-navy-900">
                            {formatDate(sch.startDate)} → {formatDate(sch.endDate)}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <span className="tabular text-xs font-medium text-navy-900">
                              Còn {slots}/{sch.maxParticipants} chỗ
                            </span>
                            <StatusBadge config={SCHEDULE_STATUS[sch.status]} />
                          </div>
                        </div>
                      </div>

                      <div className="text-left sm:text-right">
                        <p className="tabular font-heading text-lg font-bold text-navy-900">
                          {formatVND(sch.price)}
                        </p>
                        <p className="text-xs text-muted">
                          Người lớn · Trẻ em:{' '}
                          {formatVND(
                            sch.effectiveChildPrice ??
                              (sch.childPrice !== null && sch.childPrice !== undefined
                                ? Number(sch.childPrice)
                                : Math.round(Number(sch.price) * 0.7)),
                          )}{' '}
                          · Em bé:{' '}
                          {formatVND(
                            sch.effectiveInfantPrice ??
                              (sch.infantPrice !== null && sch.infantPrice !== undefined
                                ? Number(sch.infantPrice)
                                : 0),
                          )}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Day-by-Day Itinerary Accordion */}
          <div className="card-base p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-xl font-semibold text-navy-900">
                  Lịch trình chi tiết từng ngày
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Nhấn từng ngày hoặc mở rộng toàn bộ để xem chi tiết hoạt động Sáng / Trưa / Chiều / Tối.
                </p>
              </div>
              {itineraryDays.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const allOpen = itineraryDays.every((_, idx) => !!openDays[idx]);
                    const next: Record<number, boolean> = {};
                    itineraryDays.forEach((_, idx) => {
                      next[idx] = !allOpen;
                    });
                    setOpenDays(next);
                  }}
                  className="btn-outline h-8 px-3 text-xs"
                >
                  {itineraryDays.every((_, idx) => !!openDays[idx])
                    ? 'Thu gọn tất cả'
                    : 'Mở rộng tất cả'}
                </button>
              )}
            </div>
            <div className="mt-4 space-y-3">
              {itineraryDays.map((line, index) => {
                const isOpen = !!openDays[index];
                const [titlePart, ...detailParts] = line.split('|');
                const hasPipe = detailParts.length > 0;
                const [colonHeading, ...colonRest] = titlePart.split(':');
                const hasColon = colonRest.length > 0;

                const dayTitle = hasPipe
                  ? titlePart.trim()
                  : hasColon
                    ? colonHeading.trim()
                    : `Ngày ${index + 1}`;
                const dayBody = hasPipe
                  ? detailParts.join('|').trim()
                  : hasColon
                    ? colonRest.join(':').trim()
                    : line;

                // Exact calendar date for this day based on selected schedule
                let exactDateLabel = '';
                if (selectedSchedule?.startDate) {
                  const baseDate = new Date(selectedSchedule.startDate);
                  if (!Number.isNaN(baseDate.getTime())) {
                    const dayDate = new Date(baseDate.getTime() + index * 24 * 60 * 60 * 1000);
                    exactDateLabel = formatDate(dayDate.toISOString());
                  }
                }

                const timeBlocks = dayBody
                  .split(/(?=\b(?:Sáng|Trưa|Chiều|Tối)(?:\s*\([^)]*\))?\s*:)/g)
                  .map((s) => s.trim())
                  .filter(Boolean);

                return (
                  <div
                    key={index}
                    className="overflow-hidden rounded-md border border-border bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenDays((prev) => ({ ...prev, [index]: !prev[index] }))}
                      className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left hover:bg-ivory"
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex h-6 items-center rounded bg-navy-900 px-2 text-xs font-semibold text-ivory">
                          Ngày {index + 1}
                        </span>
                        {exactDateLabel && (
                          <span className="tabular inline-flex items-center gap-1 rounded bg-teal-100 px-2 py-0.5 text-xs font-medium text-teal-800">
                            <Calendar className="h-3 w-3" />
                            {exactDateLabel}
                          </span>
                        )}
                        <span className="font-heading text-sm font-semibold text-navy-900">
                          {dayTitle.replace(/^Ngày\s+\d+\s*[:–-]?\s*/i, '') || dayTitle}
                        </span>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-navy-900" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-navy-900" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="border-t border-border bg-ivory px-4 py-4 text-sm leading-relaxed text-body">
                        {timeBlocks.length > 1 ? (
                          <div className="space-y-3 border-l-2 border-border pl-4">
                            {timeBlocks.map((block, bIdx) => {
                              const colonIdx = block.indexOf(':');
                              const label = colonIdx > -1 ? block.slice(0, colonIdx).trim() : '';
                              const content =
                                colonIdx > -1 ? block.slice(colonIdx + 1).trim() : block;
                              return (
                                <div key={bIdx} className="relative">
                                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-teal-500 ring-4 ring-ivory" />
                                  {label && (
                                    <span className="mb-0.5 inline-block rounded bg-white px-2 py-0.5 text-xs font-semibold text-navy-900 shadow-sm ring-1 ring-border">
                                      {label}
                                    </span>
                                  )}
                                  <p className="mt-1 text-sm text-body">{content}</p>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="whitespace-pre-line">{dayBody}</p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cancellation & Refund Policy Box (QT4) */}
          <div className="card-base p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-teal-800" />
              <h2 className="font-heading text-xl font-semibold text-navy-900">
                Chính sách hủy & hoàn tiền
              </h2>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-border bg-teal-100 p-4">
                <p className="text-xs font-medium text-teal-800">Hủy trước ≥ 7 ngày</p>
                <p className="tabular mt-1 font-heading text-2xl font-bold text-teal-800">Hoàn 80%</p>
                <p className="mt-1 text-xs text-teal-800">Tính trên số tiền đã thanh toán.</p>
              </div>
              <div className="rounded-md border border-border bg-gold-100 p-4">
                <p className="text-xs font-medium text-gold-700">Hủy trước 3 – 6 ngày</p>
                <p className="tabular mt-1 font-heading text-2xl font-bold text-gold-700">Hoàn 50%</p>
                <p className="mt-1 text-xs text-gold-700">Tính trên số tiền đã thanh toán.</p>
              </div>
              <div className="rounded-md border border-border bg-stone-100 p-4">
                <p className="text-xs font-medium text-stone-800">Hủy dưới 3 ngày</p>
                <p className="tabular mt-1 font-heading text-2xl font-bold text-stone-800">Hoàn 0%</p>
                <p className="mt-1 text-xs text-stone-800">Không hỗ trợ hủy khi đã khởi hành.</p>
              </div>
            </div>
          </div>

          {/* Approved Customer Reviews */}
          <div className="card-base p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <h2 className="font-heading text-xl font-semibold text-navy-900">
                Đánh giá từ khách hàng
              </h2>
              <span className="tabular inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900">
                <Star className="h-4 w-4 fill-current text-gold-star" />
                {reviewSummary.averageRating > 0 ? reviewSummary.averageRating.toFixed(1) : '—'} ·{' '}
                {reviewSummary.totalReviews} đánh giá
              </span>
            </div>

            {reviews.length === 0 ? (
              <p className="mt-4 text-sm text-body">
                Chưa có đánh giá nào cho tour này.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-border">
                {reviews.map((rev) => (
                  <div key={rev.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-ivory">
                          {(rev.user?.fullName || 'K').charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-navy-900">
                            {rev.user?.fullName || 'Khách hàng TourNow'}
                          </p>
                          <p className="text-xs text-muted">{formatDate(rev.createdAt)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 text-gold-star">
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-body">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Right Booking Card */}
        <aside className="lg:col-span-4">
          <div className="sticky top-[92px] rounded-lg border border-border bg-white p-6">
            <div className="flex items-baseline justify-between border-b border-border pb-4">
              <div>
                <p className="text-xs text-muted">Đơn giá mỗi khách</p>
                <p className="tabular font-heading text-2xl font-bold text-navy-900">
                  {formatVND(unitPrice)}
                </p>
              </div>
              <span className="badge-base bg-teal-100 text-teal-800">Hỗ trợ đặt cọc</span>
            </div>

            {selectedSchedule && (
              <div className="mt-4 flex items-center gap-2 rounded-md border border-border bg-ivory px-3.5 py-2.5 text-sm text-navy-900">
                <Calendar className="h-4 w-4 text-teal-800" />
                <span className="tabular font-medium">
                  {formatDate(selectedSchedule.startDate)} → {formatDate(selectedSchedule.endDate)}
                </span>
              </div>
            )}

            {/* Guest Counter */}
            <div className="mt-5 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-navy-900">Số lượng khách</p>
                <p className="text-xs text-muted">Tối đa {maxSelectableGuests} khách / đơn</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setNumPeople((n) => Math.max(1, n - 1))}
                  disabled={numPeople <= 1}
                  aria-label="Giảm số khách"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border text-navy-900 hover:bg-ivory disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="tabular w-6 text-center text-base font-semibold text-navy-900">
                  {numPeople}
                </span>
                <button
                  type="button"
                  onClick={() => setNumPeople((n) => Math.min(maxSelectableGuests, n + 1))}
                  disabled={numPeople >= maxSelectableGuests}
                  aria-label="Tăng số khách"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border text-navy-900 hover:bg-ivory disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Passenger Details & Age-based Pricing Toggle */}
            <div className="mt-4 rounded-md border border-border bg-ivory p-3.5">
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium text-navy-900">
                <span>Nhập chi tiết hành khách &amp; giá theo độ tuổi</span>
                <input
                  type="checkbox"
                  checked={usePassengers}
                  onChange={(e) => setUsePassengers(e.target.checked)}
                  className="h-4 w-4 accent-navy-900"
                />
              </label>
              <p className="mt-1 text-[11px] text-muted">
                Người lớn: {formatVND(unitPrice)} · Trẻ em: {formatVND(childUnitPrice)} · Em bé:{' '}
                {formatVND(infantUnitPrice)}
              </p>

              {usePassengers && (
                <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
                  {passengers.map((p, idx) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-md border border-border bg-white p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-semibold text-navy-900">
                        <span>Hành khách #{idx + 1}</span>
                        <span className="tabular text-teal-800">
                          {formatVND(getPassengerPrice(p.passengerType))}
                        </span>
                      </div>
                      <input
                        type="text"
                        placeholder="Họ và tên *"
                        value={p.fullName}
                        onChange={(e) =>
                          setPassengers((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, fullName: e.target.value } : item,
                            ),
                          )
                        }
                        className="input-base h-8 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={p.passengerType}
                          onChange={(e) =>
                            setPassengers((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, passengerType: e.target.value as PassengerType }
                                  : item,
                              ),
                            )
                          }
                          className="input-base h-8 text-xs"
                        >
                          <option value="ADULT">Người lớn</option>
                          <option value="CHILD">Trẻ em</option>
                          <option value="INFANT">Em bé</option>
                        </select>
                        <input
                          type="date"
                          value={p.dateOfBirth || ''}
                          onChange={(e) =>
                            setPassengers((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, dateOfBirth: e.target.value } : item,
                              ),
                            )
                          }
                          className="input-base h-8 text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="CCCD / Passport"
                          value={p.idNumber || ''}
                          onChange={(e) =>
                            setPassengers((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, idNumber: e.target.value } : item,
                              ),
                            )
                          }
                          className="input-base h-8 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Ghi chú ăn uống/dị ứng"
                          value={p.specialNote || ''}
                          onChange={(e) =>
                            setPassengers((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, specialNote: e.target.value } : item,
                              ),
                            )
                          }
                          className="input-base h-8 text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Voucher Input */}
            <div className="mt-5">
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-navy-900">
                <Tag className="h-4 w-4" />
                Mã giảm giá (Voucher)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={voucherCode}
                  onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                  placeholder="VD: SUMMER10"
                  className="input-base uppercase"
                />
                <button
                  type="button"
                  onClick={handleApplyVoucher}
                  className="btn-outline shrink-0 px-4"
                >
                  Áp dụng
                </button>
              </div>
              {voucherMsg && <p className="mt-1.5 text-xs font-medium text-teal-800">{voucherMsg}</p>}
              {voucherErr && <p className="mt-1.5 text-xs text-red-600">{voucherErr}</p>}
            </div>

            {/* Payment Option Radio Cards */}
            <div className="mt-5">
              <p className="mb-2 text-sm font-medium text-navy-900">Phương án thanh toán</p>
              <div className="space-y-2.5">
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors ${
                    paymentOption === 'DEPOSIT'
                      ? 'border-navy-900 bg-navy-100'
                      : 'border-border bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentOption"
                    checked={paymentOption === 'DEPOSIT'}
                    onChange={() => setPaymentOption('DEPOSIT')}
                    className="mt-1 h-4 w-4 accent-navy-900"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-navy-900">
                        Đặt cọc 30% giữ chỗ
                      </span>
                      <span className="tabular text-sm font-bold text-teal-800">
                        {formatVND(depositAmount)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-body">
                      Thanh toán 70% còn lại trước ngày khởi hành tối thiểu 3 ngày.
                    </p>
                  </div>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors ${
                    paymentOption === 'FULL'
                      ? 'border-navy-900 bg-navy-100'
                      : 'border-border bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentOption"
                    checked={paymentOption === 'FULL'}
                    onChange={() => setPaymentOption('FULL')}
                    className="mt-1 h-4 w-4 accent-navy-900"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-navy-900">Thanh toán 100%</span>
                      <span className="tabular text-sm font-bold text-navy-900">
                        {formatVND(totalAmount)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-body">Hoàn tất toàn bộ chi phí trong một lần.</p>
                  </div>
                </label>
              </div>
            </div>

            {/* Optional Note */}
            <div className="mt-4">
              <label className="mb-1.5 block text-sm font-medium text-navy-900">
                Ghi chú (không bắt buộc)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Yêu cầu ăn chay, đón tại khách sạn..."
                className="input-base"
              />
            </div>

            {/* Price Breakdown */}
            <div className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex justify-between text-body">
                <span>
                  {usePassengers
                    ? `Tạm tính (${numPeople} hành khách theo độ tuổi)`
                    : `Tạm tính (${numPeople} khách × ${formatVND(unitPrice)})`}
                </span>
                <span className="tabular font-medium text-navy-900">{formatVND(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-teal-800">
                  <span>Giảm giá ({appliedVoucher?.code})</span>
                  <span className="tabular font-medium">− {formatVND(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-navy-900">
                <span className="font-medium">Tổng giá trị đơn</span>
                <span className="tabular font-semibold">{formatVND(totalAmount)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-border pt-3">
                <span className="font-heading text-base font-semibold text-navy-900">
                  Cần thanh toán ngay
                </span>
                <span className="tabular font-heading text-xl font-bold text-navy-900">
                  {formatVND(payNowAmount)}
                </span>
              </div>
            </div>

            {bookingError && (
              <div className="mt-4 flex items-start gap-2 rounded-md border border-red-600 bg-red-100 p-3 text-xs text-red-800">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{bookingError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleBookTour}
              disabled={bookingLoading || schedules.length === 0}
              className="btn-cta mt-5 w-full"
            >
              {bookingLoading ? 'Đang tạo đơn...' : 'Đặt tour ngay'}
            </button>

            <p className="mt-3 text-center text-xs text-body">
              Đơn đặt tour được giữ chỗ trong 24 giờ sau khi tạo.
            </p>
          </div>
        </aside>
      </div>

      {/* Gallery Lightbox Modal */}
      <Modal
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        title={`Album ảnh — ${tour.title}`}
        maxWidthClass="max-w-4xl"
      >
        <div
          className={`grid grid-cols-1 gap-4 ${galleryImages.length > 1 ? 'sm:grid-cols-2' : ''}`}
        >
          {galleryImages.map((url, idx) => (
            <img
              key={idx}
              src={url}
              alt={`${tour.title} ${idx + 1}`}
              className="aspect-[16/10] w-full rounded-md border border-border object-cover"
            />
          ))}
        </div>
      </Modal>
    </div>
  );
};

