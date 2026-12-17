import { CheckCircle2, Info, Search, X } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal } from '../../components/Modal';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import { formatDateTime, formatVND } from '../../lib/format';
import {
  BOOKING_STATUS,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS,
  PAYMENT_TYPE_LABEL,
} from '../../lib/status';
import { bookingsService, paymentsService } from '../../services/commerce.service';
import type { Booking, Payment, PaymentStatus, PaymentType } from '../../types';

interface PaymentRow {
  payment: Payment;
  booking: Booking;
}

export const AdminPaymentsPage: React.FC = () => {
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<PaymentType | ''>('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | ''>('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [selectedRow, setSelectedRow] = useState<PaymentRow | null>(null);
  const [rejectModalRow, setRejectModalRow] = useState<PaymentRow | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [refundModalRow, setRefundModalRow] = useState<PaymentRow | null>(null);
  const [refundTxRef, setRefundTxRef] = useState('');
  const [refundNote, setRefundNote] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingsService.listAdmin({ page: 1, limit: 100 });
      const flat: PaymentRow[] = [];
      for (const booking of res.data) {
        for (const payment of booking.payments || []) {
          flat.push({ payment, booking });
        }
      }
      flat.sort(
        (a, b) =>
          new Date(b.payment.createdAt).getTime() - new Date(a.payment.createdAt).getTime(),
      );
      setRows(flat);
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const bookingPaymentCountMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const row of rows) {
      const bId = Number(row.booking.id);
      map.set(bId, (map.get(bId) || 0) + 1);
    }
    return map;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = rows.filter(({ payment, booking }) => {
      if (typeFilter && payment.paymentType !== typeFilter) return false;
      if (statusFilter && payment.status !== statusFilter) return false;
      if (q) {
        const hay = `${booking.bookingCode} ${booking.user?.fullName || ''} ${payment.paymentCode} ${payment.transactionRef || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Chỉ giữ 1 dòng đại diện (giao dịch mới nhất) cho mỗi đơn
    const seenBookingIds = new Set<number>();
    const grouped: PaymentRow[] = [];
    for (const row of matched) {
      const bId = Number(row.booking.id);
      if (!seenBookingIds.has(bId)) {
        seenBookingIds.add(bId);
        grouped.push(row);
      }
    }
    return grouped;
  }, [rows, search, typeFilter, statusFilter]);

  const selectedBookingHistory = useMemo(() => {
    if (!selectedRow) return [];
    return rows.filter((r) => Number(r.booking.id) === Number(selectedRow.booking.id));
  }, [rows, selectedRow]);

  const pendingCount = rows.filter(
    (r) => r.payment.status === 'PENDING' && r.payment.paymentType !== 'REFUND',
  ).length;
  const pendingRefundCount = rows.filter(
    (r) => r.payment.status === 'PENDING' && r.payment.paymentType === 'REFUND',
  ).length;

  const handleVerify = async (paymentId: number) => {
    setBusyId(paymentId);
    setNotice(null);
    try {
      const res = await paymentsService.adminVerify(paymentId);
      setNotice({
        type: 'success',
        text: `Đã duyệt giao dịch ${res.payment.paymentCode} — đơn ${res.booking.bookingCode} cập nhật thành công.`,
      });
      setSelectedRow(null);
      await loadPayments();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalRow) return;
    setBusyId(Number(rejectModalRow.payment.id));
    setNotice(null);
    try {
      await paymentsService.adminReject(Number(rejectModalRow.payment.id), rejectNote.trim());
      setRejectModalRow(null);
      setRejectNote('');
      setSelectedRow(null);
      setNotice({ type: 'success', text: 'Đã từ chối giao dịch thanh toán.' });
      await loadPayments();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundModalRow) return;
    setBusyId(Number(refundModalRow.payment.id));
    setNotice(null);
    try {
      await paymentsService.adminConfirmRefund(Number(refundModalRow.payment.id), {
        transactionRef: refundTxRef.trim(),
        note: refundNote.trim() || undefined,
      });
      setRefundModalRow(null);
      setRefundTxRef('');
      setRefundNote('');
      setSelectedRow(null);
      setNotice({ type: 'success', text: 'Đã xác nhận chuyển khoản hoàn tiền thành công.' });
      await loadPayments();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-navy-900">
            Xác nhận thanh toán & Hoàn tiền
          </h1>
          <p className="mt-1 text-sm text-body">
            Đối soát giao dịch cọc 30%, thanh toán 70%/100% và xử lý hoàn tiền cho khách hàng.
          </p>
        </div>
        <div className="tabular badge-base bg-gold-100 text-gold-700">
          {pendingCount} giao dịch chờ duyệt · {pendingRefundCount} khoản hoàn tiền chờ xử lý
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2.5 rounded-md border px-4 py-3 text-sm ${
            notice.type === 'success'
              ? 'border-teal-500 bg-teal-100 text-teal-800'
              : 'border-red-600 bg-red-100 text-red-800'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <Info className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Filter Bar matching Stitch Screen 7 */}
      <div className="card-base flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã đơn, tên khách, mã tham chiếu..."
            className="input-base pl-10"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as PaymentType | '')}
          className="input-base w-48"
        >
          <option value="">Loại: Tất cả</option>
          <option value="DEPOSIT">Đặt cọc 30%</option>
          <option value="FINAL_PAYMENT">Đóng nốt 70%</option>
          <option value="FULL_PAYMENT">Thanh toán 100%</option>
          <option value="REFUND">Hoàn tiền</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as PaymentStatus | '')}
          className="input-base w-44"
        >
          <option value="">Trạng thái: Tất cả</option>
          <option value="PENDING">Chờ duyệt</option>
          <option value="PAID">Đã duyệt</option>
          <option value="REFUNDED">Đã hoàn tiền</option>
          <option value="FAILED">Từ chối</option>
        </select>
        {(search || typeFilter || statusFilter) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setTypeFilter('');
              setStatusFilter('');
            }}
            className="text-sm font-medium text-navy-900 hover:underline"
          >
            Xóa bộ lọc
          </button>
        )}
      </div>

      {/* Data Table */}
      <div className="card-base overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
              <tr>
                <th className="px-5 py-3">Mã đơn / Khách hàng</th>
                <th className="px-5 py-3">Loại giao dịch</th>
                <th className="px-5 py-3 text-right">Số tiền</th>
                <th className="px-5 py-3">Phương thức</th>
                <th className="px-5 py-3">Mã tham chiếu</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-body">
                    Đang tải danh sách giao dịch...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-body">
                    Không có giao dịch nào phù hợp.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => {
                  const { payment, booking } = row;
                  const isRefund = payment.paymentType === 'REFUND';
                  const isPending = payment.status === 'PENDING';
                  return (
                    <tr
                      key={payment.id}
                      onClick={() => setSelectedRow(row)}
                      className="cursor-pointer transition-colors hover:bg-ivory"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <p className="tabular font-semibold text-navy-900">
                            {booking.bookingCode}
                          </p>
                          {(bookingPaymentCountMap.get(Number(booking.id)) || 0) > 1 && (
                            <span className="rounded-full bg-navy-100 px-2 py-0.5 text-[11px] font-medium text-navy-900">
                              {bookingPaymentCountMap.get(Number(booking.id))} giao dịch
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-body">{booking.user?.fullName || 'Khách hàng'}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge config={PAYMENT_TYPE_LABEL[payment.paymentType]} />
                      </td>
                      <td
                        className={`tabular px-5 py-3.5 text-right font-semibold ${
                          isRefund ? 'text-red-600' : 'text-navy-900'
                        }`}
                      >
                        {isRefund ? '− ' : ''}
                        {formatVND(payment.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-body">
                        {PAYMENT_METHOD_LABEL[payment.paymentMethod]}
                      </td>
                      <td className="tabular px-5 py-3.5 text-xs text-body">
                        {payment.transactionRef || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge config={PAYMENT_STATUS[payment.status]} />
                      </td>
                      <td
                        className="px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isPending && !isRefund && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId === Number(payment.id)}
                              onClick={() => void handleVerify(Number(payment.id))}
                              className="btn-primary h-8 px-3 text-xs"
                            >
                              Duyệt
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectModalRow(row);
                                setRejectNote('');
                              }}
                              className="btn-danger-outline h-8 px-3 text-xs"
                            >
                              Từ chối
                            </button>
                          </div>
                        )}
                        {isPending && isRefund && (
                          <button
                            type="button"
                            onClick={() => {
                              setRefundModalRow(row);
                              setRefundTxRef('');
                              setRefundNote('');
                            }}
                            className="btn-cta h-8 px-3 text-xs"
                          >
                            Xác nhận hoàn tiền
                          </button>
                        )}
                        {!isPending && <span className="text-xs text-muted">Đã đối soát</span>}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right Slide-Over Drawer Preview matching Stitch Screen 7 */}
      {selectedRow && (
        <div
          className="overlay-backdrop fixed inset-0 z-50 flex justify-end"
          onClick={() => setSelectedRow(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col border-l border-border bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-border pb-4">
              <div>
                <p className="tabular text-xs font-semibold text-teal-800">
                  {selectedRow.payment.paymentCode}
                </p>
                <h3 className="mt-0.5 font-heading text-xl font-semibold text-navy-900">
                  Chi tiết đối soát giao dịch
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                aria-label="Đóng"
                className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border text-navy-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex-1 space-y-4 overflow-y-auto text-sm">
              <div className="rounded-md border border-border bg-ivory p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="tabular font-semibold text-navy-900">
                    {selectedRow.booking.bookingCode}
                  </span>
                  <StatusBadge config={BOOKING_STATUS[selectedRow.booking.status]} />
                </div>
                <p className="mt-1.5 text-navy-900">
                  {selectedRow.booking.tourSchedule?.tour?.title}
                </p>
                <p className="mt-1 text-xs text-body">
                  Khách hàng: {selectedRow.booking.user?.fullName} ({selectedRow.booking.user?.email})
                </p>
                <div className="mt-3 flex justify-between border-t border-border pt-2.5 text-xs">
                  <span>Tiến độ thanh toán đơn</span>
                  <span className="tabular font-semibold text-navy-900">
                    {formatVND(selectedRow.booking.paidAmount)} /{' '}
                    {formatVND(selectedRow.booking.totalAmount)}
                  </span>
                </div>
              </div>

              <dl className="space-y-2.5">
                <div className="flex justify-between">
                  <dt className="text-body">Loại giao dịch</dt>
                  <dd>
                    <StatusBadge config={PAYMENT_TYPE_LABEL[selectedRow.payment.paymentType]} />
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-body">Số tiền giao dịch</dt>
                  <dd className="tabular font-heading text-base font-bold text-navy-900">
                    {formatVND(selectedRow.payment.amount)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-body">Phương thức</dt>
                  <dd className="font-medium text-navy-900">
                    {PAYMENT_METHOD_LABEL[selectedRow.payment.paymentMethod]}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-body">Mã tham chiếu</dt>
                  <dd className="tabular font-medium text-navy-900">
                    {selectedRow.payment.transactionRef || '—'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-body">Thời gian tạo</dt>
                  <dd className="tabular text-navy-900">
                    {formatDateTime(selectedRow.payment.createdAt)}
                  </dd>
                </div>
                {selectedRow.payment.note && (
                  <div className="rounded-md border border-border bg-ivory p-3">
                    <p className="text-xs font-medium text-navy-900">Ghi chú</p>
                    <p className="mt-1 text-xs text-body">{selectedRow.payment.note}</p>
                  </div>
                )}
              </dl>

              {/* Lịch sử tất cả giao dịch của đơn */}
              <div className="border-t border-border pt-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-navy-900">
                  Lịch sử giao dịch của đơn ({selectedBookingHistory.length})
                </p>
                <div className="space-y-2">
                  {selectedBookingHistory.map((item) => {
                    const isCurrent = Number(item.payment.id) === Number(selectedRow.payment.id);
                    const itemRefund = item.payment.paymentType === 'REFUND';
                    return (
                      <button
                        key={item.payment.id}
                        type="button"
                        onClick={() => setSelectedRow(item)}
                        className={`w-full rounded-md border p-3 text-left transition-colors ${
                          isCurrent
                            ? 'border-navy-900 bg-ivory'
                            : 'border-border bg-white hover:bg-ivory/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <StatusBadge config={PAYMENT_TYPE_LABEL[item.payment.paymentType]} />
                          <StatusBadge config={PAYMENT_STATUS[item.payment.status]} />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs">
                          <span className="tabular font-semibold text-navy-900">
                            {itemRefund ? '− ' : ''}
                            {formatVND(item.payment.amount)}
                          </span>
                          <span className="tabular text-muted">
                            {formatDateTime(item.payment.createdAt)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-body">
                          <span>{PAYMENT_METHOD_LABEL[item.payment.paymentMethod]}</span>
                          <span className="tabular">{item.payment.transactionRef || '—'}</span>
                        </div>
                        {item.payment.note && (
                          <p className="mt-1 text-[11px] text-muted">{item.payment.note}</p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {selectedRow.payment.status === 'PENDING' && (
              <div className="mt-4 flex gap-2.5 border-t border-border pt-4">
                {selectedRow.payment.paymentType === 'REFUND' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRefundModalRow(selectedRow);
                      setRefundTxRef('');
                    }}
                    className="btn-cta w-full"
                  >
                    Xác nhận đã chuyển tiền hoàn
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectModalRow(selectedRow);
                        setRejectNote('');
                      }}
                      className="btn-danger-outline flex-1"
                    >
                      Từ chối
                    </button>
                    <button
                      type="button"
                      disabled={busyId === Number(selectedRow.payment.id)}
                      onClick={() => void handleVerify(Number(selectedRow.payment.id))}
                      className="btn-cta flex-1"
                    >
                      Xác nhận duyệt
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Modal */}
      <Modal
        open={!!rejectModalRow}
        onClose={() => setRejectModalRow(null)}
        title="Từ chối giao dịch thanh toán"
        subtitle={rejectModalRow ? `Mã GD: ${rejectModalRow.payment.paymentCode}` : undefined}
      >
        <form onSubmit={handleReject} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-900">
              Lý do từ chối (bắt buộc)
            </label>
            <textarea
              required
              rows={3}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="Không tìm thấy biến động số dư khớp mã giao dịch..."
              className="w-full rounded-md border border-border bg-white p-3 text-sm text-navy-900 placeholder:text-muted focus:border-navy-900 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setRejectModalRow(null)} className="btn-outline">
              Hủy
            </button>
            <button type="submit" className="btn-danger-solid">
              Xác nhận từ chối
            </button>
          </div>
        </form>
      </Modal>

      {/* Refund Confirmation Modal (A10) */}
      <Modal
        open={!!refundModalRow}
        onClose={() => setRefundModalRow(null)}
        title="Xác nhận đã hoàn tiền cho khách"
        subtitle={
          refundModalRow
            ? `Số tiền hoàn: ${formatVND(refundModalRow.payment.amount)}`
            : undefined
        }
      >
        <form onSubmit={handleConfirmRefund} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-900">
              Mã giao dịch chuyển tiền hoàn (bắt buộc)
            </label>
            <input
              type="text"
              required
              value={refundTxRef}
              onChange={(e) => setRefundTxRef(e.target.value)}
              placeholder="VD: VCB-REFUND-20261213"
              className="input-base"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-900">
              Ghi chú (không bắt buộc)
            </label>
            <input
              type="text"
              value={refundNote}
              onChange={(e) => setRefundNote(e.target.value)}
              placeholder="Đã hoàn về tài khoản khách hàng..."
              className="input-base"
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setRefundModalRow(null)} className="btn-outline">
              Hủy
            </button>
            <button type="submit" className="btn-cta">
              Xác nhận hoàn tiền
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

