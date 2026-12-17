import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  Info,
  QrCode,
  Receipt,
  ShieldCheck,
  Star,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { SelectDropdown } from '../../components/SelectDropdown';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import {
  calculateRefundPreview,
  formatCountdown,
  formatDate,
  formatDateTime,
  formatVND,
  getTourCoverImage,
} from '../../lib/format';
import {
  BOOKING_STATUS,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS,
  PAYMENT_TYPE_LABEL,
} from '../../lib/status';
import {
  bookingsService,
  paymentsService,
  reviewsService,
} from '../../services/commerce.service';
import type { Booking, BookingStatus, PaymentMethod, PaymentType } from '../../types';

const STATUS_TABS: Array<{ key: BookingStatus | ''; label: string }> = [
  { key: '', label: 'Tất cả' },
  { key: 'PENDING_PAYMENT', label: 'Chờ thanh toán' },
  { key: 'DEPOSITED', label: 'Đã đặt cọc 30%' },
  { key: 'PAID', label: 'Đã thanh toán đủ' },
  { key: 'COMPLETED', label: 'Hoàn thành' },
  { key: 'CANCELLED', label: 'Đã hủy' },
  { key: 'EXPIRED', label: 'Hết hạn' },
];

export const MyBookingsPage: React.FC = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Live countdown ticker every second for PENDING_PAYMENT hold timer
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Detail modal state
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Payment request modal state
  const [payModalBooking, setPayModalBooking] = useState<Booking | null>(null);
  const [paymentType, setPaymentType] = useState<Exclude<PaymentType, 'REFUND'>>('DEPOSIT');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [gatewayProvider, setGatewayProvider] = useState<'VNPAY_SANDBOX' | 'VNPAY' | 'MOMO'>(
    'VNPAY_SANDBOX',
  );
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentNote, setPaymentNote] = useState('');

  const handleCopyText = (key: string, value: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  };
  const [submitting, setSubmitting] = useState(false);

  // Cancel modal state
  const [cancelModalBooking, setCancelModalBooking] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Review modal state
  const [reviewModalBooking, setReviewModalBooking] = useState<Booking | null>(null);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewedTourIds, setReviewedTourIds] = useState<Set<number>>(() => new Set());
  const [pdfDownloading, setPdfDownloading] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingsService.listMe({
        status: statusFilter,
        page,
        limit: 8,
      });
      setBookings(res.data);
      setTotalPages(res.meta.totalPages || 1);
    } catch (err) {
      setFeedback({ type: 'error', text: getErrorMessage(err, 'Không thể tải danh sách đơn.') });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const openDetail = async (bookingId: number) => {
    setDetailLoading(true);
    try {
      const detail = await bookingsService.getMyDetail(bookingId);
      setDetailBooking(detail);
    } catch (err) {
      setFeedback({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setDetailLoading(false);
    }
  };

  const openPaymentModal = (booking: Booking) => {
    setPayModalBooking(booking);
    if (booking.status === 'DEPOSITED') {
      setPaymentType('FINAL_PAYMENT');
    } else if (booking.paymentOption === 'FULL') {
      setPaymentType('FULL_PAYMENT');
    } else {
      setPaymentType('DEPOSIT');
    }
    setPaymentMethod('BANK_TRANSFER');
    setTransactionRef('');
    setPaymentNote('');
  };

  const computedPayAmount = (
    booking: Booking,
    type: Exclude<PaymentType, 'REFUND'>,
  ): number => {
    const total = Number(booking.totalAmount);
    const deposit = Number(booking.depositAmount);
    const paid = Number(booking.paidAmount);
    if (type === 'DEPOSIT') return deposit;
    if (type === 'FULL_PAYMENT') return Math.max(1, total - paid);
    return Math.max(1, total - paid);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalBooking) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const amount = computedPayAmount(payModalBooking, paymentType);
      if (paymentMethod === 'MOCK_GATEWAY') {
        if (gatewayProvider === 'VNPAY_SANDBOX') {
          const vnpay = await paymentsService.createVnpayUrl(Number(payModalBooking.id), {
            paymentType,
            amount,
          });
          window.location.href = vnpay.paymentUrl;
          return;
        }
        const res = await paymentsService.payViaMockGateway(Number(payModalBooking.id), {
          paymentType,
          amount,
          provider: gatewayProvider,
        });
        setPayModalBooking(null);
        setFeedback({
          type: 'success',
          text: `Thanh toán qua ${gatewayProvider} thành công (Mã GD: ${res.payment.transactionRef})! Đơn ${res.booking.bookingCode} đã được xác nhận.`,
        });
      } else {
        await paymentsService.createForBooking(Number(payModalBooking.id), {
          paymentType,
          paymentMethod,
          amount,
          transactionRef: transactionRef.trim() || undefined,
          note: paymentNote.trim() || undefined,
        });
        setPayModalBooking(null);
        setFeedback({
          type: 'success',
          text: 'Đã ghi nhận thông tin thanh toán! Chúng tôi sẽ xác nhận giao dịch trong thời gian sớm nhất.',
        });
      }
      await loadBookings();
    } catch (err) {
      setFeedback({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelModalBooking) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await bookingsService.cancel(Number(cancelModalBooking.id), cancelReason);
      setCancelModalBooking(null);
      setCancelReason('');
      setFeedback({
        type: 'success',
        text:
          res.refundAmount > 0
            ? `Đã hủy đơn ${res.booking.bookingCode}. Yêu cầu hoàn tiền ${formatVND(res.refundAmount)} đã được tạo.`
            : `Đã hủy đơn ${res.booking.bookingCode} thành công.`,
      });
      await loadBookings();
    } catch (err) {
      setFeedback({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async (bookingId: number, bookingCode: string) => {
    if (pdfDownloading) return;
    setPdfDownloading(true);
    setFeedback(null);
    try {
      await bookingsService.downloadInvoicePdf(bookingId, bookingCode, false);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getErrorMessage(err, 'Không thể tải hóa đơn PDF. Vui lòng thử lại sau.'),
      });
    } finally {
      setPdfDownloading(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const tourId = reviewModalBooking?.tourSchedule?.tourId ?? reviewModalBooking?.tourSchedule?.tour?.id;
    if (!reviewModalBooking || !tourId) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await reviewsService.create(Number(tourId), {
        rating,
        comment: reviewComment.trim(),
        bookingId: Number(reviewModalBooking.id),
      });
      setReviewedTourIds((prev) => {
        const next = new Set(prev);
        next.add(Number(tourId));
        return next;
      });
      setReviewModalBooking(null);
      setReviewComment('');
      setRating(5);
      setFeedback({
        type: 'success',
        text: 'Cảm ơn bạn đã chia sẻ đánh giá! Đánh giá của bạn sẽ hiển thị sau khi được xét duyệt.',
      });
    } catch (err) {
      const msg = getErrorMessage(err);
      if (msg.includes('đã gửi đánh giá')) {
        setReviewedTourIds((prev) => {
          const next = new Set(prev);
          next.add(Number(tourId));
          return next;
        });
        setReviewModalBooking(null);
      }
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold text-navy-900">Đơn đặt tour của tôi</h1>
        <p className="mt-1 text-sm text-body">
          Quản lý các chuyến đi, tiến độ thanh toán và lịch sử giao dịch của bạn.
        </p>
      </div>

      {feedback && (
        <div
          className={`mb-5 flex items-start gap-2.5 rounded-md border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-teal-500 bg-teal-100 text-teal-800'
              : 'border-red-600 bg-red-100 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => {
          const active = statusFilter === t.key;
          return (
            <button
              key={t.key || 'all'}
              type="button"
              onClick={() => {
                setStatusFilter(t.key);
                setPage(1);
              }}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-navy-900 text-ivory'
                  : 'border border-border bg-white text-navy-900 hover:bg-navy-100'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-lg border border-border bg-white" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="card-base flex flex-col items-center justify-center px-6 py-16 text-center">
          <Receipt className="h-10 w-10 text-muted" />
          <h3 className="mt-4 font-heading text-lg font-semibold text-navy-900">
            Chưa có đơn đặt tour nào
          </h3>
          <p className="mt-1 text-sm text-body">
            Khám phá các hành trình hấp dẫn và lên kế hoạch cho chuyến đi tiếp theo.
          </p>
          <Link to="/tours" className="btn-cta mt-5">
            Khám phá Tour ngay
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const tour = booking.tourSchedule?.tour;
            const total = Number(booking.totalAmount);
            const paid = Number(booking.paidAmount);
            const remaining = Math.max(0, total - paid);
            const progressPct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
            const pendingPayment = (booking.payments || []).find(
              (p) => p.status === 'PENDING' && p.paymentType !== 'REFUND',
            );
            const displayStatusConfig =
              booking.status === 'PENDING_PAYMENT' && pendingPayment
                ? { label: 'Chờ xác nhận thanh toán', className: 'bg-teal-100 text-teal-800' }
                : BOOKING_STATUS[booking.status];
            const canCancel =
              ['PENDING_PAYMENT', 'DEPOSITED', 'PAID'].includes(booking.status) &&
              booking.tourSchedule?.startDate &&
              new Date(booking.tourSchedule.startDate) > new Date();

            return (
              <div key={booking.id} className="rounded-lg border border-border bg-white p-5">
                <div className="flex flex-col gap-4 sm:flex-row">
                  {tour && (
                    <img
                      src={getTourCoverImage(tour)}
                      alt={tour.title}
                      className="h-28 w-full shrink-0 rounded-md border border-border object-cover sm:w-40"
                    />
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="tabular text-xs font-semibold text-teal-800">
                          {booking.bookingCode}
                        </p>
                        <h3 className="mt-0.5 font-heading text-lg font-semibold text-navy-900">
                          {tour ? (
                            <Link to={`/tours/${tour.slug}`} className="hover:underline">
                              {tour.title}
                            </Link>
                          ) : (
                            `Đơn #${booking.id}`
                          )}
                        </h3>
                        <p className="tabular mt-1 text-sm text-body">
                          Khởi hành {formatDate(booking.tourSchedule?.startDate)} ·{' '}
                          {booking.numPeople} khách · Tổng{' '}
                          <span className="font-semibold text-navy-900">{formatVND(total)}</span>
                        </p>
                      </div>
                      <StatusBadge config={displayStatusConfig} showDot />
                    </div>

                    {/* PENDING_PAYMENT 24h Hold Countdown (only when no payment submitted yet) */}
                    {booking.status === 'PENDING_PAYMENT' && !pendingPayment && (
                      <div className="mt-3 inline-flex items-center gap-2 rounded-sm bg-gold-100 px-3 py-1.5 text-xs font-medium text-gold-700">
                        <Clock className="h-3.5 w-3.5" />
                        <span className="tabular">{formatCountdown(booking.holdExpiresAt)}</span>
                      </div>
                    )}

                    {/* Pending Payment Submitted Banner (waiting for Admin confirmation) */}
                    {pendingPayment && (
                      <div className="mt-3 flex items-start gap-2.5 rounded-md border border-teal-500 bg-teal-100 px-3.5 py-2.5 text-xs text-teal-800">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-semibold">
                            Đã gửi yêu cầu {PAYMENT_TYPE_LABEL[pendingPayment.paymentType].label} (
                            <span className="tabular">{formatVND(pendingPayment.amount)}</span>) —
                            Đang chờ TourNow đối soát
                          </p>
                          <p className="mt-0.5">
                            Mã GD:{' '}
                            <span className="font-mono font-semibold">
                              {pendingPayment.paymentCode}
                            </span>{' '}
                            · {PAYMENT_METHOD_LABEL[pendingPayment.paymentMethod]}. Trạng thái đơn
                            sẽ tự động cập nhật ngay khi được duyệt.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* DEPOSITED Progress Bar & 70% Reminder */}
                    {booking.status === 'DEPOSITED' && (
                      <div className="mt-3 rounded-md border border-border bg-ivory p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="tabular text-navy-900">
                            Đã đóng <strong className="font-semibold">{formatVND(paid)}</strong> /{' '}
                            {formatVND(total)}
                          </span>
                          <span className="tabular font-semibold text-teal-800">
                            Còn lại {formatVND(remaining)}
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-navy-100">
                          <div
                            className="h-full rounded-full bg-navy-900 transition-all"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <p className="mt-2 flex items-center gap-1.5 text-xs text-body">
                          <Info className="h-3.5 w-3.5 text-navy-900" />
                          Vui lòng đóng nốt 70% còn lại trước ngày khởi hành ít nhất 3 ngày.
                        </p>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      {booking.status === 'PENDING_PAYMENT' && !pendingPayment && (
                        <button
                          type="button"
                          onClick={() => openPaymentModal(booking)}
                          className="btn-primary h-10 px-4"
                        >
                          <CreditCard className="h-4 w-4" />
                          {booking.paymentOption === 'FULL'
                            ? `Thanh toán 100% (${formatVND(total)})`
                            : `Đặt cọc 30% (${formatVND(booking.depositAmount)})`}
                        </button>
                      )}

                      {booking.status === 'DEPOSITED' && !pendingPayment && (
                        <button
                          type="button"
                          onClick={() => openPaymentModal(booking)}
                          className="btn-primary h-10 px-4"
                        >
                          <CreditCard className="h-4 w-4" />
                          Thanh toán 70% còn lại ({formatVND(remaining)})
                        </button>
                      )}

                      {booking.status === 'COMPLETED' && (() => {
                        const targetTourId = Number(
                          booking.tourSchedule?.tourId ?? booking.tourSchedule?.tour?.id ?? 0,
                        );
                        const alreadyReviewed = targetTourId > 0 && reviewedTourIds.has(targetTourId);
                        if (alreadyReviewed) {
                          return (
                            <span className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-ivory px-3.5 text-xs font-semibold text-teal-800">
                              <CheckCircle2 className="h-4 w-4" />
                              Đã gửi đánh giá
                            </span>
                          );
                        }
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewModalBooking(booking);
                              setRating(5);
                              setReviewComment('');
                            }}
                            className="btn-primary h-10 px-4"
                          >
                            <Star className="h-4 w-4" />
                            Viết đánh giá
                          </button>
                        );
                      })()}

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelModalBooking(booking);
                            setCancelReason('');
                          }}
                          className="btn-danger-outline h-10 px-4"
                        >
                          Hủy đơn
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void openDetail(Number(booking.id))}
                        className="btn-outline h-10 px-4"
                      >
                        Xem chi tiết & Giao dịch
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      {/* Booking Detail & Payment History Modal */}
      <Modal
        open={!!detailBooking || detailLoading}
        onClose={() => setDetailBooking(null)}
        title={detailBooking ? `Chi tiết đơn ${detailBooking.bookingCode}` : 'Đang tải chi tiết...'}
        maxWidthClass="max-w-2xl"
      >
        {detailBooking && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-ivory p-4">
              <div>
                <p className="font-heading text-base font-semibold text-navy-900">
                  {detailBooking.tourSchedule?.tour?.title}
                </p>
                <p className="tabular mt-1 text-xs text-body">
                  Khởi hành: {formatDate(detailBooking.tourSchedule?.startDate)} →{' '}
                  {formatDate(detailBooking.tourSchedule?.endDate)} · {detailBooking.numPeople}{' '}
                  khách
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge
                  config={
                    detailBooking.status === 'PENDING_PAYMENT' &&
                    (detailBooking.payments || []).some(
                      (p) => p.status === 'PENDING' && p.paymentType !== 'REFUND',
                    )
                      ? { label: 'Chờ xác nhận thanh toán', className: 'bg-teal-100 text-teal-800' }
                      : BOOKING_STATUS[detailBooking.status]
                  }
                  showDot
                />
                <button
                  type="button"
                  disabled={pdfDownloading}
                  onClick={() =>
                    void handleDownloadPdf(Number(detailBooking.id), detailBooking.bookingCode)
                  }
                  className="btn-outline h-8 px-2.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  {pdfDownloading ? 'Đang tải PDF...' : 'Tải Hóa đơn PDF'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted">Tổng đơn</p>
                <p className="tabular mt-1 font-semibold text-navy-900">
                  {formatVND(detailBooking.totalAmount)}
                </p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted">Giảm giá</p>
                <p className="tabular mt-1 font-semibold text-teal-800">
                  {formatVND(detailBooking.discountAmount)}
                </p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted">Cọc 30%</p>
                <p className="tabular mt-1 font-semibold text-navy-900">
                  {formatVND(detailBooking.depositAmount)}
                </p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted">Đã thanh toán</p>
                <p className="tabular mt-1 font-semibold text-teal-800">
                  {formatVND(detailBooking.paidAmount)}
                </p>
              </div>
            </div>

            {detailBooking.passengers && detailBooking.passengers.length > 0 && (
              <div>
                <h4 className="mb-3 font-heading text-sm font-semibold text-navy-900">
                  Danh sách hành khách đi cùng ({detailBooking.passengers.length})
                </h4>
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-ivory font-medium text-navy-900">
                      <tr>
                        <th className="px-3 py-2">Họ và tên</th>
                        <th className="px-3 py-2">Loại khách</th>
                        <th className="px-3 py-2">Ngày sinh</th>
                        <th className="px-3 py-2">CCCD / Passport</th>
                        <th className="px-3 py-2 text-right">Đơn giá</th>
                        <th className="px-3 py-2">Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {detailBooking.passengers.map((p, idx) => (
                        <tr key={p.id ?? idx}>
                          <td className="px-3 py-2 font-medium text-navy-900">{p.fullName}</td>
                          <td className="px-3 py-2">
                            {p.passengerType === 'ADULT'
                              ? 'Người lớn'
                              : p.passengerType === 'CHILD'
                                ? 'Trẻ em'
                                : 'Em bé'}
                          </td>
                          <td className="tabular px-3 py-2 text-body">
                            {p.dateOfBirth ? formatDate(p.dateOfBirth) : '—'}
                          </td>
                          <td className="tabular px-3 py-2 text-body">{p.idNumber || '—'}</td>
                          <td className="tabular px-3 py-2 text-right font-semibold text-navy-900">
                            {formatVND(p.unitPrice ?? 0)}
                          </td>
                          <td className="px-3 py-2 text-body">{p.specialNote || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div>
              <h4 className="mb-3 font-heading text-sm font-semibold text-navy-900">
                Lịch sử giao dịch
              </h4>
              {!detailBooking.payments || detailBooking.payments.length === 0 ? (
                <p className="rounded-md border border-border bg-ivory p-4 text-sm text-body">
                  Chưa có giao dịch thanh toán nào cho đơn này.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
                      <tr>
                        <th className="px-3 py-2.5">Mã GD</th>
                        <th className="px-3 py-2.5">Loại</th>
                        <th className="px-3 py-2.5">Phương thức</th>
                        <th className="px-3 py-2.5 text-right">Số tiền</th>
                        <th className="px-3 py-2.5">Trạng thái</th>
                        <th className="px-3 py-2.5">Thời gian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {detailBooking.payments.map((p) => (
                        <tr key={p.id}>
                          <td className="tabular px-3 py-2.5 font-medium text-navy-900">
                            {p.paymentCode}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusBadge config={PAYMENT_TYPE_LABEL[p.paymentType]} />
                          </td>
                          <td className="px-3 py-2.5 text-body">
                            {PAYMENT_METHOD_LABEL[p.paymentMethod]}
                          </td>
                          <td className="tabular px-3 py-2.5 text-right font-semibold text-navy-900">
                            {p.paymentType === 'REFUND' ? '− ' : ''}
                            {formatVND(p.amount)}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusBadge config={PAYMENT_STATUS[p.status]} />
                          </td>
                          <td className="tabular px-3 py-2.5 text-xs text-body">
                            {formatDateTime(p.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Payment Request Modal */}
      <Modal
        open={!!payModalBooking}
        onClose={() => setPayModalBooking(null)}
        title="Tạo yêu cầu thanh toán"
        subtitle={payModalBooking ? `Mã đơn: ${payModalBooking.bookingCode}` : undefined}
      >
        {payModalBooking && (
          <form onSubmit={handleSubmitPayment} className="space-y-4">
            {payModalBooking.status === 'PENDING_PAYMENT' && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Loại thanh toán
                </label>
                <SelectDropdown
                  value={paymentType}
                  onChange={(val) => setPaymentType(val as Exclude<PaymentType, 'REFUND'>)}
                  options={[
                    {
                      value: 'DEPOSIT',
                      label: `Đặt cọc 30% (${formatVND(payModalBooking.depositAmount)})`,
                    },
                    {
                      value: 'FULL_PAYMENT',
                      label: `Thanh toán 100% (${formatVND(payModalBooking.totalAmount)})`,
                    },
                  ]}
                  ariaLabel="Loại thanh toán"
                />
              </div>
            )}

            <div className="rounded-md border border-border bg-ivory p-4">
              <p className="text-xs text-body">Số tiền cần thanh toán</p>
              <p className="tabular mt-1 font-heading text-2xl font-bold text-navy-900">
                {formatVND(computedPayAmount(payModalBooking, paymentType))}
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-900">
                Phương thức thanh toán
              </label>
              <SelectDropdown
                value={paymentMethod}
                onChange={(val) => setPaymentMethod(val as PaymentMethod)}
                options={[
                  { value: 'BANK_TRANSFER', label: 'Chuyển khoản ngân hàng (VietQR)' },
                  { value: 'MOCK_GATEWAY', label: 'Thanh toán trực tuyến (VNPay / MoMo)' },
                  { value: 'CASH', label: 'Tiền mặt tại văn phòng' },
                ]}
                icon={<CreditCard className="h-4 w-4" />}
                ariaLabel="Phương thức thanh toán"
              />
            </div>

            {paymentMethod === 'BANK_TRANSFER' && (
              <div className="rounded-md border border-border bg-ivory p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                  <QrCode className="h-4 w-4 text-teal-800" />
                  Quét mã VietQR chuyển khoản nhanh
                </div>
                <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                  <img
                    src={`https://img.vietqr.io/image/MB-0901234567-compact2.png?amount=${Math.round(
                      computedPayAmount(payModalBooking, paymentType),
                    )}&addInfo=${encodeURIComponent(`TT ${payModalBooking.bookingCode}`)}&accountName=${encodeURIComponent('CONG TY DU LICH TOURNOW')}`}
                    alt="Mã VietQR chuyển khoản"
                    className="h-44 w-44 rounded-md border border-border bg-white object-contain p-1"
                  />
                  <div className="flex-1 space-y-2 text-xs">
                    <div>
                      <p className="text-muted">Ngân hàng</p>
                      <p className="font-semibold text-navy-900">MB Bank (Quân Đội)</p>
                    </div>
                    <div>
                      <p className="text-muted">Chủ tài khoản</p>
                      <p className="font-semibold text-navy-900">CONG TY DU LICH TOURNOW</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded border border-border bg-white px-2.5 py-1.5">
                      <div>
                        <p className="text-[11px] text-muted">Số tài khoản</p>
                        <p className="tabular font-semibold text-navy-900">0901234567</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText('stk', '0901234567')}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-teal-800 hover:bg-ivory"
                      >
                        {copiedField === 'stk' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedField === 'stk' ? 'Đã sao chép' : 'Sao chép'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded border border-border bg-white px-2.5 py-1.5">
                      <div className="min-w-0">
                        <p className="text-[11px] text-muted">Nội dung chuyển khoản</p>
                        <p className="tabular truncate font-semibold text-navy-900">
                          TT {payModalBooking.bookingCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText('nd', `TT ${payModalBooking.bookingCode}`)}
                        className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-teal-800 hover:bg-ivory"
                      >
                        {copiedField === 'nd' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedField === 'nd' ? 'Đã sao chép' : 'Sao chép'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {paymentMethod === 'MOCK_GATEWAY' && (
              <div className="space-y-3 rounded-md border border-teal-500 bg-teal-100 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-teal-800">
                  <ShieldCheck className="h-4 w-4" />
                  Thanh toán trực tuyến an toàn
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['VNPAY_SANDBOX', 'VNPAY', 'MOMO'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setGatewayProvider(p)}
                      className={`rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors ${
                        gatewayProvider === p
                          ? 'border-navy-900 bg-navy-900 text-ivory'
                          : 'border-border bg-white text-navy-900 hover:bg-ivory'
                      }`}
                    >
                      {p === 'VNPAY_SANDBOX'
                        ? 'VNPay Sandbox'
                        : p === 'VNPAY'
                          ? 'VNPay Giả lập'
                          : 'MoMo Giả lập'}
                    </button>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-navy-900">
                  {gatewayProvider === 'VNPAY_SANDBOX' ? (
                    <>
                      Chuyển hướng sang cổng thanh toán <strong>VNPay Sandbox</strong> chính thức
                      (ký <code>HMAC-SHA512</code>). Đơn sẽ được xác nhận tự động ngay khi thanh
                      toán thành công.
                    </>
                  ) : (
                    <>
                      Bấm xác nhận để giả lập thanh toán thành công qua{' '}
                      <strong>{gatewayProvider}</strong>. Hệ thống sẽ tự ký chữ ký{' '}
                      <code>HMAC-SHA256</code> và xử lý qua Webhook để cập nhật trạng thái đơn ngay
                      lập tức.
                    </>
                  )}
                </p>
              </div>
            )}

            {paymentMethod !== 'MOCK_GATEWAY' && (
              <>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Mã tham chiếu giao dịch (không bắt buộc)
                  </label>
                  <input
                    type="text"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="VD: VCB-8841207"
                    className="input-base"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Ghi chú</label>
                  <input
                    type="text"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="Nội dung chuyển khoản..."
                    className="input-base"
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPayModalBooking(null)}
                className="btn-outline"
              >
                Đóng
              </button>
              <button type="submit" disabled={submitting} className="btn-cta">
                {submitting
                  ? 'Đang xử lý...'
                  : paymentMethod === 'MOCK_GATEWAY'
                    ? `Thanh toán ngay qua ${gatewayProvider}`
                    : 'Gửi xác nhận thanh toán'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Cancel Booking & QT4 Refund Preview Modal */}
      <Modal
        open={!!cancelModalBooking}
        onClose={() => setCancelModalBooking(null)}
        title="Xác nhận hủy đơn đặt tour"
        subtitle={cancelModalBooking ? `Mã đơn: ${cancelModalBooking.bookingCode}` : undefined}
      >
        {cancelModalBooking &&
          (() => {
            const preview = calculateRefundPreview(
              Number(cancelModalBooking.paidAmount),
              cancelModalBooking.tourSchedule?.startDate || '',
              cancelModalBooking.status,
            );
            return (
              <form onSubmit={handleSubmitCancel} className="space-y-4">
                <div className="rounded-md border border-border bg-gold-100 p-4 text-sm text-gold-700">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">
                        Dự kiến hoàn tiền theo chính sách: {preview.percent}% (
                        <span className="tabular">{formatVND(preview.amount)}</span>)
                      </p>
                      <p className="mt-1 text-xs">
                        Đã thanh toán: {formatVND(cancelModalBooking.paidAmount)} · Hủy trước ≥ 7
                        ngày hoàn 80%, 3–6 ngày hoàn 50%, dưới 3 ngày hoàn 0%.
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Lý do hủy đơn
                  </label>
                  <textarea
                    rows={3}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Thay đổi kế hoạch cá nhân..."
                    className="w-full rounded-md border border-border bg-white p-3 text-sm text-navy-900 placeholder:text-muted focus:border-navy-900 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setCancelModalBooking(null)}
                    className="btn-outline"
                  >
                    Giữ lại đơn
                  </button>
                  <button type="submit" disabled={submitting} className="btn-danger-solid">
                    {submitting ? 'Đang xử lý...' : 'Xác nhận hủy đơn'}
                  </button>
                </div>
              </form>
            );
          })()}
      </Modal>

      {/* Review Modal (QT6) */}
      <Modal
        open={!!reviewModalBooking}
        onClose={() => setReviewModalBooking(null)}
        title="Viết đánh giá chuyến đi"
        subtitle={reviewModalBooking?.tourSchedule?.tour?.title}
      >
        <form onSubmit={handleSubmitReview} className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium text-navy-900">Mức độ hài lòng</p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border bg-white hover:bg-ivory"
                >
                  <Star
                    className={`h-5 w-5 ${
                      star <= rating ? 'fill-current text-gold-star' : 'text-muted'
                    }`}
                  />
                </button>
              ))}
              <span className="tabular ml-2 text-sm font-semibold text-navy-900">{rating}/5 sao</span>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-900">
              Chia sẻ trải nghiệm của bạn
            </label>
            <textarea
              required
              rows={4}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Lịch trình hợp lý, hướng dẫn viên nhiệt tình..."
              className="w-full rounded-md border border-border bg-white p-3 text-sm text-navy-900 placeholder:text-muted focus:border-navy-900 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setReviewModalBooking(null)}
              className="btn-outline"
            >
              Hủy
            </button>
            <button type="submit" disabled={submitting} className="btn-cta">
              {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

