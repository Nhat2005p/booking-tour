import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  MapPin,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
  Tag,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { DateInput } from '../../components/DateInput';
import { SelectDropdown, type SelectOption } from '../../components/SelectDropdown';
import { useAuth } from '../../contexts/AuthContext';
import { getErrorMessage } from '../../lib/api';
import { formatDate, formatDuration, formatVND, getTourCoverImage } from '../../lib/format';
import { bookingsService, vouchersService } from '../../services/commerce.service';
import { toursService } from '../../services/tours-schedules.service';
import type {
  CreateBookingPassengerInput,
  PassengerType,
  PaymentOption,
  Tour,
  TourSchedule,
} from '../../types';

const PASSENGER_TYPE_OPTIONS: SelectOption<PassengerType>[] = [
  { value: 'ADULT', label: 'Người lớn (≥ 12 tuổi)' },
  { value: 'CHILD', label: 'Trẻ em (2 – 11 tuổi)' },
  { value: 'INFANT', label: 'Em bé (< 2 tuổi)' },
];

const PASSENGER_TYPE_BADGE: Record<PassengerType, { label: string; className: string }> = {
  ADULT: { label: 'Người lớn', className: 'bg-navy-100 text-navy-900' },
  CHILD: { label: 'Trẻ em', className: 'bg-teal-100 text-teal-800' },
  INFANT: { label: 'Em bé', className: 'bg-gold-100 text-gold-700' },
};

const parseBoundedInt = (raw: string | null, fallback: number, min: number, max: number): number => {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

const createEmptyPassenger = (
  passengerType: PassengerType,
  fullName = '',
): CreateBookingPassengerInput => ({
  fullName,
  dateOfBirth: '',
  idNumber: '',
  passengerType,
  specialNote: '',
});

const buildInitialPassengers = (
  adults: number,
  children: number,
  infants: number,
  leadName: string,
): CreateBookingPassengerInput[] => {
  const list: CreateBookingPassengerInput[] = [];
  for (let i = 0; i < adults; i += 1) {
    list.push(createEmptyPassenger('ADULT', i === 0 ? leadName : ''));
  }
  for (let i = 0; i < children; i += 1) {
    list.push(createEmptyPassenger('CHILD'));
  }
  for (let i = 0; i < infants; i += 1) {
    list.push(createEmptyPassenger('INFANT'));
  }
  return list.length > 0 ? list : [createEmptyPassenger('ADULT', leadName)];
};

export const CheckoutPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const tourSlug = searchParams.get('tour') || '';
  const scheduleIdParam = parseBoundedInt(searchParams.get('scheduleId'), 0, 0, 999999999);
  const initialAdults = parseBoundedInt(searchParams.get('adults'), 2, 1, 10);
  const initialChildren = parseBoundedInt(searchParams.get('children'), 0, 0, 9);
  const initialInfants = parseBoundedInt(searchParams.get('infants'), 0, 0, 9);

  const [tour, setTour] = useState<Tour | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedScheduleId, setSelectedScheduleId] = useState<number | null>(
    scheduleIdParam > 0 ? scheduleIdParam : null,
  );

  // Clamp initial guest total to 10
  const clampedInitial = useMemo(() => {
    const a = initialAdults;
    const c = Math.min(initialChildren, Math.max(0, 10 - a));
    const inf = Math.min(initialInfants, Math.max(0, 10 - a - c));
    return { a, c, inf };
  }, [initialAdults, initialChildren, initialInfants]);

  const [passengers, setPassengers] = useState<CreateBookingPassengerInput[]>(() =>
    buildInitialPassengers(
      clampedInitial.a,
      clampedInitial.c,
      clampedInitial.inf,
      user?.fullName || '',
    ),
  );
  const [includePassengerDetails, setIncludePassengerDetails] = useState(true);

  const [paymentOption, setPaymentOption] = useState<PaymentOption>('DEPOSIT');
  const [voucherCode, setVoucherCode] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    discountAmount: number;
  } | null>(null);
  const [voucherMsg, setVoucherMsg] = useState('');
  const [voucherErr, setVoucherErr] = useState('');
  const [voucherLoading, setVoucherLoading] = useState(false);

  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Pre-fill Passenger #1 fullName when auth finishes loading if still blank
  useEffect(() => {
    if (!user?.fullName) return;
    setPassengers((prev) => {
      if (prev.length === 0 || prev[0].fullName.trim()) return prev;
      return prev.map((p, idx) => (idx === 0 ? { ...p, fullName: user.fullName } : p));
    });
  }, [user?.fullName]);

  const loadTour = useCallback(async () => {
    if (!tourSlug) {
      setLoadError('Thiếu thông tin tour cần đặt. Vui lòng chọn một tour trước khi thanh toán.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      const data = await toursService.getPublicBySlug(tourSlug);
      setTour(data);

      const schedules = data.schedules || [];
      const openSchedules = schedules.filter(
        (s) => s.status === 'OPEN' && (s.availableSlots ?? s.maxParticipants - s.bookedCount) > 0,
      );
      const matched = openSchedules.find((s) => Number(s.id) === scheduleIdParam);
      if (matched) {
        setSelectedScheduleId(Number(matched.id));
      } else if (openSchedules.length > 0) {
        setSelectedScheduleId(Number(openSchedules[0].id));
      } else {
        setSelectedScheduleId(null);
      }
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Không thể tải thông tin tour để đặt chỗ.'));
    } finally {
      setLoading(false);
    }
  }, [tourSlug, scheduleIdParam]);

  useEffect(() => {
    void loadTour();
  }, [loadTour]);

  const schedules: TourSchedule[] = tour?.schedules || [];
  const openSchedules = useMemo(
    () =>
      schedules.filter(
        (s) => s.status === 'OPEN' && (s.availableSlots ?? s.maxParticipants - s.bookedCount) > 0,
      ),
    [schedules],
  );

  const selectedSchedule = useMemo(
    () => schedules.find((s) => Number(s.id) === selectedScheduleId) || null,
    [schedules, selectedScheduleId],
  );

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

  // Trim passenger list if schedule has fewer slots than initial param
  useEffect(() => {
    setPassengers((prev) => {
      if (prev.length <= maxSelectableGuests) return prev;
      return prev.slice(0, maxSelectableGuests);
    });
  }, [maxSelectableGuests]);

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

  const getPassengerPrice = useCallback(
    (type: PassengerType) => {
      if (type === 'CHILD') return childUnitPrice;
      if (type === 'INFANT') return infantUnitPrice;
      return unitPrice;
    },
    [childUnitPrice, infantUnitPrice, unitPrice],
  );

  const counts = useMemo(() => {
    let adults = 0;
    let children = 0;
    let infants = 0;
    for (const p of passengers) {
      if (p.passengerType === 'CHILD') children += 1;
      else if (p.passengerType === 'INFANT') infants += 1;
      else adults += 1;
    }
    return { adults, children, infants, total: passengers.length };
  }, [passengers]);

  const hasNonAdult = counts.children > 0 || counts.infants > 0;
  const mustSendPassengers = includePassengerDetails || hasNonAdult;

  // Adjust count of a specific passenger type cleanly
  const adjustCount = (type: PassengerType, delta: 1 | -1) => {
    setPassengers((prev) => {
      if (delta === 1) {
        if (prev.length >= maxSelectableGuests) return prev;
        return [...prev, createEmptyPassenger(type)];
      }
      // Prevent dropping below 1 adult
      const typeIndices = prev
        .map((p, idx) => (p.passengerType === type ? idx : -1))
        .filter((idx) => idx >= 0);
      if (type === 'ADULT' && typeIndices.length <= 1) return prev;
      if (typeIndices.length === 0) return prev;
      const removeIdx = typeIndices[typeIndices.length - 1];
      return prev.filter((_, idx) => idx !== removeIdx);
    });
  };

  const subtotal = useMemo(() => {
    if (!mustSendPassengers) return unitPrice * counts.total;
    return passengers.reduce((sum, p) => sum + getPassengerPrice(p.passengerType), 0);
  }, [mustSendPassengers, unitPrice, counts.total, passengers, getPassengerPrice]);

  const discountAmount = appliedVoucher?.discountAmount ?? 0;
  const totalAmount = Math.max(0, subtotal - discountAmount);
  const depositAmount = Math.round(totalAmount * 0.3);
  const remainingAfterDeposit = Math.max(0, totalAmount - depositAmount);
  const payNowAmount = paymentOption === 'DEPOSIT' ? depositAmount : totalAmount;

  // Reset applied voucher whenever subtotal changes
  useEffect(() => {
    setAppliedVoucher(null);
    setVoucherMsg('');
    setVoucherErr('');
  }, [subtotal]);

  const handleApplyVoucher = async () => {
    setVoucherErr('');
    setVoucherMsg('');
    if (!voucherCode.trim()) return;
    setVoucherLoading(true);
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
    } finally {
      setVoucherLoading(false);
    }
  };

  const handleRemoveVoucher = () => {
    setAppliedVoucher(null);
    setVoucherCode('');
    setVoucherMsg('');
    setVoucherErr('');
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!user) {
      navigate('/auth');
      return;
    }
    if (user.role !== 'USER') {
      setSubmitError(
        'Tài khoản Quản trị viên không thể đặt tour. Vui lòng đăng nhập tài khoản Khách hàng.',
      );
      return;
    }
    if (!selectedScheduleId) {
      setSubmitError('Đợt khởi hành này hiện không còn chỗ. Vui lòng chọn đợt khởi hành khác.');
      return;
    }

    if (mustSendPassengers) {
      const missingIdx = passengers.findIndex((p) => !p.fullName.trim());
      if (missingIdx >= 0) {
        setSubmitError(
          `Vui lòng nhập đầy đủ họ và tên cho Hành khách #${missingIdx + 1} trước khi xác nhận.`,
        );
        return;
      }
      if (counts.adults < 1) {
        setSubmitError('Mỗi đơn đặt tour phải có ít nhất 1 hành khách Người lớn.');
        return;
      }
    }

    setSubmitting(true);
    try {
      await bookingsService.create({
        tourScheduleId: selectedScheduleId,
        numPeople: counts.total,
        paymentOption,
        voucherCode: appliedVoucher?.code,
        note: note.trim() || undefined,
        passengers: mustSendPassengers
          ? passengers.map((p) => ({
              fullName: p.fullName.trim(),
              passengerType: p.passengerType,
              dateOfBirth: p.dateOfBirth || undefined,
              idNumber: p.idNumber?.trim() || undefined,
              specialNote: p.specialNote?.trim() || undefined,
            }))
          : undefined,
      });
      navigate('/account/bookings');
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Không thể tạo đơn đặt tour. Vui lòng kiểm tra lại.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-6 py-10">
        <div className="h-12 w-72 animate-pulse rounded-md bg-white" />
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="h-[520px] animate-pulse rounded-lg border border-border bg-white lg:col-span-7" />
          <div className="h-[420px] animate-pulse rounded-lg border border-border bg-white lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (loadError || !tour) {
    return (
      <div className="mx-auto max-w-[1040px] px-6 py-16 text-center">
        <div className="card-base mx-auto max-w-lg p-10">
          <h1 className="font-heading text-2xl font-bold text-navy-900">
            Không thể mở trang đặt tour
          </h1>
          <p className="mt-2 text-sm text-body">{loadError || 'Không tìm thấy tour yêu cầu.'}</p>
          <Link to="/tours" className="btn-primary mt-6">
            Quay lại khám phá Tour
          </Link>
        </div>
      </div>
    );
  }

  const coverImage = getTourCoverImage(tour);
  const scheduleOptions: SelectOption[] = openSchedules.map((s) => {
    const slots = s.availableSlots ?? s.maxParticipants - s.bookedCount;
    return {
      value: String(s.id),
      label: `${formatDate(s.startDate)} → ${formatDate(s.endDate)} (còn ${slots} chỗ)`,
    };
  });

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-8">
      {/* Breadcrumb & Back link */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <Link to="/" className="hover:text-navy-900">
            Trang chủ
          </Link>
          <span>/</span>
          <Link to="/tours" className="hover:text-navy-900">
            Khám phá Tour
          </Link>
          <span>/</span>
          <Link to={`/tours/${tour.slug}`} className="max-w-[220px] truncate hover:text-navy-900">
            {tour.title}
          </Link>
          <span>/</span>
          <span className="font-medium text-navy-900">Đặt tour</span>
        </nav>

        <Link
          to={`/tours/${tour.slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-900 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Quay lại chi tiết tour
        </Link>
      </div>

      {/* Stepper Header */}
      <div className="mt-5 flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-heading text-2xl font-bold text-navy-900 md:text-3xl">
            Hoàn tất thông tin đặt tour
          </h1>
          <p className="mt-1 text-sm text-body">
            Điền danh sách hành khách, áp dụng mã ưu đãi và chọn hình thức thanh toán phù hợp.
          </p>
        </div>

        <ol className="flex items-center gap-2 text-xs font-medium">
          <li className="flex items-center gap-1.5 text-teal-800">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-teal-800">
              <Check className="h-3.5 w-3.5" />
            </span>
            <span>Chọn tour</span>
          </li>
          <span className="h-px w-5 bg-border" />
          <li className="flex items-center gap-1.5 text-navy-900">
            <span className="tabular inline-flex h-6 w-6 items-center justify-center rounded-full bg-navy-900 font-semibold text-ivory">
              2
            </span>
            <span className="font-semibold">Thông tin &amp; xác nhận</span>
          </li>
          <span className="h-px w-5 bg-border" />
          <li className="flex items-center gap-1.5 text-muted">
            <span className="tabular inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-white">
              3
            </span>
            <span>Thanh toán</span>
          </li>
        </ol>
      </div>

      {/* Main 2-Column Checkout Form */}
      <form
        onSubmit={handleSubmitBooking}
        className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12"
      >
        {/* LEFT COLUMN: Contact + Passengers + Voucher + Payment Option */}
        <div className="space-y-6 lg:col-span-7">
          {/* 1. Booker Contact Card */}
          <section className="card-base p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-navy-100 text-navy-900">
                  <UserCheck className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-heading text-lg font-semibold text-navy-900">
                    1. Thông tin người đặt
                  </h2>
                  <p className="text-xs text-muted">
                    Xác nhận đơn đặt tour và hóa đơn điện tử sẽ gửi về email này.
                  </p>
                </div>
              </div>
              <Link
                to="/account/profile"
                className="shrink-0 text-xs font-semibold text-teal-800 hover:underline"
              >
                Cập nhật hồ sơ
              </Link>
            </div>

            {user && (
              <div className="mt-4 grid grid-cols-1 gap-3 rounded-md border border-border bg-ivory p-4 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted">Họ và tên</p>
                  <p className="mt-0.5 font-semibold text-navy-900">{user.fullName}</p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-xs text-muted">
                    <Mail className="h-3 w-3" /> Email
                  </p>
                  <p className="mt-0.5 truncate font-medium text-navy-900">{user.email}</p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-xs text-muted">
                    <Phone className="h-3 w-3" /> Số điện thoại
                  </p>
                  <p className="tabular mt-0.5 font-medium text-navy-900">
                    {user.phone || 'Chưa cập nhật'}
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* 2. Guest Count & Spacious Passenger Details */}
          <section className="card-base p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-navy-100 text-navy-900">
                  <Users className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-heading text-lg font-semibold text-navy-900">
                    2. Số lượng &amp; Danh sách hành khách
                  </h2>
                  <p className="text-xs text-muted">
                    Tối đa {maxSelectableGuests} khách cho đơn này (phải có ít nhất 1 Người lớn).
                  </p>
                </div>
              </div>

              {!hasNonAdult && (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-ivory px-3 py-1.5 text-xs font-medium text-navy-900">
                  <input
                    type="checkbox"
                    checked={includePassengerDetails}
                    onChange={(e) => setIncludePassengerDetails(e.target.checked)}
                    className="h-4 w-4 accent-navy-900"
                  />
                  <span>Nhập chi tiết từng hành khách</span>
                </label>
              )}
            </div>

            {/* Age-group counters */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    type: 'ADULT' as PassengerType,
                    title: 'Người lớn',
                    sub: 'Từ 12 tuổi',
                    price: formatVND(unitPrice),
                    count: counts.adults,
                    min: 1,
                  },
                  {
                    type: 'CHILD' as PassengerType,
                    title: 'Trẻ em',
                    sub: '2 – 11 tuổi',
                    price: formatVND(childUnitPrice),
                    count: counts.children,
                    min: 0,
                  },
                  {
                    type: 'INFANT' as PassengerType,
                    title: 'Em bé',
                    sub: 'Dưới 2 tuổi',
                    price: infantUnitPrice > 0 ? formatVND(infantUnitPrice) : 'Miễn phí',
                    count: counts.infants,
                    min: 0,
                  },
                ] as const
              ).map((item) => (
                <div
                  key={item.type}
                  className="flex flex-col justify-between rounded-md border border-border bg-ivory p-3.5"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-navy-900">{item.title}</p>
                      <span className="text-[11px] text-muted">{item.sub}</span>
                    </div>
                    <p className="tabular mt-0.5 text-xs font-semibold text-teal-800">
                      {item.price}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => adjustCount(item.type, -1)}
                      disabled={item.count <= item.min}
                      aria-label={`Giảm số ${item.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-border bg-white text-navy-900 transition-colors hover:bg-navy-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="tabular text-base font-bold text-navy-900">{item.count}</span>
                    <button
                      type="button"
                      onClick={() => adjustCount(item.type, 1)}
                      disabled={counts.total >= maxSelectableGuests}
                      aria-label={`Tăng số ${item.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-border bg-white text-navy-900 transition-colors hover:bg-navy-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {hasNonAdult && (
              <p className="mt-3 rounded-md bg-teal-100 px-3.5 py-2 text-xs font-medium text-teal-800">
                Đơn có Trẻ em / Em bé — vui lòng nhập đầy đủ họ tên từng hành khách để áp dụng giá
                ưu đãi theo độ tuổi và bảo hiểm du lịch.
              </p>
            )}

            {/* Full-width Passenger Detail Cards */}
            {mustSendPassengers ? (
              <div className="mt-5 space-y-4">
                {passengers.map((p, idx) => {
                  const badge = PASSENGER_TYPE_BADGE[p.passengerType];
                  return (
                    <div
                      key={idx}
                      className="rounded-lg border border-border bg-ivory p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                        <div className="flex items-center gap-2">
                          <span className="font-heading text-sm font-semibold text-navy-900">
                            Hành khách #{idx + 1}
                          </span>
                          <span className={`badge-base ${badge.className}`}>{badge.label}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          {idx === 0 && user?.fullName && p.fullName !== user.fullName && (
                            <button
                              type="button"
                              onClick={() =>
                                setPassengers((prev) =>
                                  prev.map((item, i) =>
                                    i === 0 ? { ...item, fullName: user.fullName } : item,
                                  ),
                                )
                              }
                              className="text-xs font-semibold text-teal-800 hover:underline"
                            >
                              Dùng tên tài khoản của tôi
                            </button>
                          )}
                          <span className="tabular text-sm font-bold text-navy-900">
                            {formatVND(getPassengerPrice(p.passengerType))}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
                        <div className="sm:col-span-7">
                          <label className="mb-1.5 block text-xs font-medium text-navy-900">
                            Họ và tên (theo CCCD / Hộ chiếu) <span className="text-red-600">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={p.fullName}
                            onChange={(e) =>
                              setPassengers((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, fullName: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder="VD: Nguyễn Văn An"
                            className="input-base"
                          />
                        </div>

                        <div className="sm:col-span-5">
                          <label className="mb-1.5 block text-xs font-medium text-navy-900">
                            Nhóm độ tuổi
                          </label>
                          <SelectDropdown
                            value={p.passengerType}
                            onChange={(nextType) =>
                              setPassengers((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, passengerType: nextType } : item,
                                ),
                              )
                            }
                            options={PASSENGER_TYPE_OPTIONS}
                            ariaLabel={`Nhóm độ tuổi Hành khách ${idx + 1}`}
                          />
                        </div>

                        <div className="sm:col-span-6">
                          <label className="mb-1.5 block text-xs font-medium text-navy-900">
                            Ngày sinh
                          </label>
                          <DateInput
                            value={p.dateOfBirth || ''}
                            onChange={(val) =>
                              setPassengers((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, dateOfBirth: val } : item,
                                ),
                              )
                            }
                            ariaLabel={`Ngày sinh Hành khách ${idx + 1}`}
                            maxYear={new Date().getFullYear()}
                          />
                        </div>

                        <div className="sm:col-span-6">
                          <label className="mb-1.5 block text-xs font-medium text-navy-900">
                            Số CCCD / Hộ chiếu
                          </label>
                          <input
                            type="text"
                            value={p.idNumber || ''}
                            onChange={(e) =>
                              setPassengers((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, idNumber: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder="VD: 079095001234"
                            className="input-base tabular"
                          />
                        </div>

                        <div className="sm:col-span-12">
                          <label className="mb-1.5 block text-xs font-medium text-navy-900">
                            Ghi chú riêng cho hành khách (không bắt buộc)
                          </label>
                          <input
                            type="text"
                            value={p.specialNote || ''}
                            onChange={(e) =>
                              setPassengers((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, specialNote: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder="VD: Ăn chay, dị ứng hải sản, yêu cầu ghế đầu..."
                            className="input-base"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 rounded-md border border-border bg-ivory p-4 text-sm text-body">
                Bạn đang chọn giữ chỗ nhanh cho{' '}
                <strong className="text-navy-900">{counts.total} Người lớn</strong>. Thông tin chi
                tiết từng thành viên có thể bổ sung sau qua tổng đài hỗ trợ trước ngày khởi hành.
              </div>
            )}
          </section>

          {/* 3. Payment Option */}
          <section className="card-base p-6">
            <h2 className="font-heading text-lg font-semibold text-navy-900">
              3. Phương án thanh toán
            </h2>
            <p className="mt-1 text-xs text-muted">
              Đơn đặt tour được giữ chỗ tự động trong 24 giờ sau khi xác nhận tạo đơn.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors ${
                  paymentOption === 'DEPOSIT'
                    ? 'border-navy-900 bg-navy-100'
                    : 'border-border bg-white hover:bg-ivory'
                }`}
              >
                <input
                  type="radio"
                  name="checkoutPaymentOption"
                  checked={paymentOption === 'DEPOSIT'}
                  onChange={() => setPaymentOption('DEPOSIT')}
                  className="mt-1 h-4 w-4 accent-navy-900"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-navy-900">Đặt cọc 30% giữ chỗ</p>
                  <p className="tabular mt-1 font-heading text-lg font-bold text-teal-800">
                    {formatVND(depositAmount)}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-body">
                    Đóng nốt 70% ({formatVND(remainingAfterDeposit)}) trước ngày khởi hành tối thiểu
                    3 ngày.
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors ${
                  paymentOption === 'FULL'
                    ? 'border-navy-900 bg-navy-100'
                    : 'border-border bg-white hover:bg-ivory'
                }`}
              >
                <input
                  type="radio"
                  name="checkoutPaymentOption"
                  checked={paymentOption === 'FULL'}
                  onChange={() => setPaymentOption('FULL')}
                  className="mt-1 h-4 w-4 accent-navy-900"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-navy-900">Thanh toán toàn bộ 100%</p>
                  <p className="tabular mt-1 font-heading text-lg font-bold text-navy-900">
                    {formatVND(totalAmount)}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-body">
                    Hoàn tất toàn bộ chi phí chuyến đi trong một lần, sẵn sàng khởi hành.
                  </p>
                </div>
              </label>
            </div>
          </section>

          {/* 4. Voucher & General Note */}
          <section className="card-base p-6">
            <h2 className="font-heading text-lg font-semibold text-navy-900">
              4. Mã giảm giá &amp; Yêu cầu đặc biệt
            </h2>

            <div className="mt-4">
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-navy-900">
                <Tag className="h-4 w-4 text-teal-800" />
                Mã ưu đãi (Voucher)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={voucherCode}
                  onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                  placeholder="Nhập mã giảm giá (VD: SUMMER10)..."
                  className="input-base uppercase"
                />
                {appliedVoucher ? (
                  <button
                    type="button"
                    onClick={handleRemoveVoucher}
                    className="btn-outline shrink-0 px-4"
                  >
                    <X className="h-4 w-4" />
                    Bỏ mã
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={voucherLoading || !voucherCode.trim()}
                    onClick={() => void handleApplyVoucher()}
                    className="btn-outline shrink-0 px-5"
                  >
                    {voucherLoading ? 'Đang kiểm tra...' : 'Áp dụng'}
                  </button>
                )}
              </div>
              {voucherMsg && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-teal-800">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  {voucherMsg}
                </p>
              )}
              {voucherErr && <p className="mt-2 text-xs text-red-600">{voucherErr}</p>}
            </div>

            <div className="mt-5">
              <label className="mb-1.5 block text-sm font-medium text-navy-900">
                Ghi chú chung cho đoàn (không bắt buộc)
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Yêu cầu xếp phòng gần nhau, đón tại khách sạn trung tâm, xuất hóa đơn công ty..."
                className="input-base h-auto py-3"
              />
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Sticky Order Summary */}
        <aside className="lg:col-span-5">
          <div className="rounded-lg border border-border bg-white p-6 lg:sticky lg:top-[96px]">
            <h2 className="font-heading text-lg font-semibold text-navy-900">
              Tóm tắt đơn đặt tour
            </h2>

            {/* Tour Mini Card */}
            <div className="mt-4 flex gap-3.5 rounded-md border border-border bg-ivory p-3">
              <img
                src={coverImage}
                alt={tour.title}
                className="h-20 w-24 shrink-0 rounded-sm object-cover"
              />
              <div className="min-w-0 flex-1">
                {tour.category?.name && (
                  <span className="inline-block rounded-sm bg-navy-100 px-2 py-0.5 text-[11px] font-semibold text-navy-900">
                    {tour.category.name}
                  </span>
                )}
                <h3 className="mt-1 line-clamp-2 font-heading text-sm font-semibold text-navy-900">
                  {tour.title}
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-body">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-teal-800" />
                    {tour.departureLocation} → {tour.destination}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-navy-700" />
                    {formatDuration(tour.durationDays)}
                  </span>
                </div>
              </div>
            </div>

            {/* Schedule Picker */}
            <div className="mt-4">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-navy-900">
                <Calendar className="h-3.5 w-3.5 text-teal-800" />
                Đợt khởi hành
              </label>
              {scheduleOptions.length > 0 ? (
                <SelectDropdown
                  value={selectedScheduleId ? String(selectedScheduleId) : ''}
                  onChange={(val) => setSelectedScheduleId(Number(val))}
                  options={scheduleOptions}
                  ariaLabel="Chọn đợt khởi hành"
                />
              ) : (
                <div className="rounded-md border border-red-600 bg-red-100 px-3.5 py-2.5 text-xs font-medium text-red-800">
                  Tour hiện chưa còn đợt khởi hành nào mở bán.
                </div>
              )}
            </div>

            {/* Price Breakdown */}
            <div className="mt-5 space-y-2.5 border-t border-border pt-4 text-sm">
              {counts.adults > 0 && (
                <div className="flex items-center justify-between text-body">
                  <span className="tabular">
                    {counts.adults} × Người lớn ({formatVND(unitPrice)})
                  </span>
                  <span className="tabular font-medium text-navy-900">
                    {formatVND(counts.adults * unitPrice)}
                  </span>
                </div>
              )}
              {counts.children > 0 && (
                <div className="flex items-center justify-between text-body">
                  <span className="tabular">
                    {counts.children} × Trẻ em ({formatVND(childUnitPrice)})
                  </span>
                  <span className="tabular font-medium text-navy-900">
                    {formatVND(counts.children * childUnitPrice)}
                  </span>
                </div>
              )}
              {counts.infants > 0 && (
                <div className="flex items-center justify-between text-body">
                  <span className="tabular">
                    {counts.infants} × Em bé (
                    {infantUnitPrice > 0 ? formatVND(infantUnitPrice) : 'Miễn phí'})
                  </span>
                  <span className="tabular font-medium text-navy-900">
                    {formatVND(counts.infants * infantUnitPrice)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-border pt-2.5 text-body">
                <span>Tạm tính ({counts.total} hành khách)</span>
                <span className="tabular font-medium text-navy-900">{formatVND(subtotal)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex items-center justify-between text-teal-800">
                  <span>Giảm giá ({appliedVoucher?.code})</span>
                  <span className="tabular font-semibold">− {formatVND(discountAmount)}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-navy-900">
                <span className="font-medium">Tổng giá trị đơn</span>
                <span className="tabular font-semibold">{formatVND(totalAmount)}</span>
              </div>

              <div className="flex items-baseline justify-between border-t border-border pt-3">
                <div>
                  <p className="font-heading text-base font-semibold text-navy-900">
                    Cần thanh toán ngay
                  </p>
                  <p className="text-xs text-muted">
                    {paymentOption === 'DEPOSIT' ? 'Đặt cọc 30% giữ chỗ' : 'Thanh toán đủ 100%'}
                  </p>
                </div>
                <span className="tabular font-heading text-2xl font-bold text-navy-900">
                  {formatVND(payNowAmount)}
                </span>
              </div>

              {paymentOption === 'DEPOSIT' && remainingAfterDeposit > 0 && (
                <p className="tabular rounded-sm bg-ivory px-3 py-2 text-xs text-body">
                  Số tiền còn lại (70%):{' '}
                  <strong className="text-navy-900">{formatVND(remainingAfterDeposit)}</strong> —
                  đóng trước ngày khởi hành tối thiểu 3 ngày.
                </p>
              )}
            </div>

            {submitError && (
              <div className="mt-4 flex items-start gap-2 rounded-md border border-red-600 bg-red-100 p-3 text-xs text-red-800">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !selectedScheduleId}
              className="btn-cta mt-5 w-full"
            >
              {submitting ? 'Đang tạo đơn đặt tour...' : 'Xác nhận đặt tour'}
            </button>

            <div className="mt-4 flex items-start gap-2 rounded-md border border-border bg-ivory p-3 text-xs leading-relaxed text-body">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-800" />
              <span>
                Bằng việc xác nhận, bạn đồng ý với{' '}
                <Link to="/policies#cancellation" className="font-semibold text-navy-900 underline">
                  Chính sách đặt cọc &amp; hoàn hủy
                </Link>{' '}
                của TourNow.
              </span>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
};

