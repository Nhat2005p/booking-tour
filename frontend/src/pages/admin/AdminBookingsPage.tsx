import { BellRing, CheckCircle2, Download, Eye, Info } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { SelectDropdown } from '../../components/SelectDropdown';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import { formatDate, formatDateTime, formatVND } from '../../lib/format';
import { BOOKING_STATUS, PAYMENT_STATUS, PAYMENT_TYPE_LABEL } from '../../lib/status';
import { bookingsService } from '../../services/commerce.service';
import type { Booking, BookingStatus, PassengerType } from '../../types';

const PASSENGER_TYPE_LABEL: Record<PassengerType, string> = {
  ADULT: 'Người lớn',
  CHILD: 'Trẻ em',
  INFANT: 'Em bé',
};

export const AdminBookingsPage: React.FC = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Booking | null>(null);
  const [sweeping, setSweeping] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingsService.listAdmin({ page, limit: 12, status: statusFilter });
      setBookings(res.data);
      setTotalPages(res.meta.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (id: number) => {
    const res = await bookingsService.getAdminDetail(id);
    setDetail(res);
  };

  const handleSweepFinalPayments = async () => {
    setSweeping(true);
    setNotice(null);
    try {
      const res = await bookingsService.processFinalPayments();
      setNotice({
        type: 'success',
        text: `Đã kiểm tra đơn đến hạn thanh toán: gửi email nhắc ${res.remindedCount} đơn, hủy ${res.cancelledCount} đơn quá hạn.`,
      });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSweeping(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-navy-900">Quản lý Đơn đặt tour</h1>
          <p className="mt-1 text-sm text-body">
            Theo dõi toàn bộ đơn đặt tour và tiến độ thanh toán của khách hàng.
          </p>
        </div>
        <button
          type="button"
          disabled={sweeping}
          onClick={() => void handleSweepFinalPayments()}
          className="btn-outline"
        >
          <BellRing className="h-4 w-4" />
          {sweeping ? 'Đang kiểm tra...' : 'Kiểm tra đơn đến hạn'}
        </button>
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

      <div className="card-base p-4">
        <SelectDropdown
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val as BookingStatus | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'Trạng thái đơn: Tất cả' },
            { value: 'PENDING_PAYMENT', label: 'Chờ thanh toán' },
            { value: 'DEPOSITED', label: 'Đã cọc 30%' },
            { value: 'PAID', label: 'Đã thanh toán đủ' },
            { value: 'COMPLETED', label: 'Hoàn thành' },
            { value: 'CANCELLED', label: 'Đã hủy' },
            { value: 'EXPIRED', label: 'Hết hạn' },
          ]}
          ariaLabel="Lọc trạng thái đơn"
          className="w-60"
        />
      </div>

      <div className="card-base overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
              <tr>
                <th className="px-5 py-3">Mã đơn</th>
                <th className="px-5 py-3">Khách hàng</th>
                <th className="px-5 py-3">Tour & Ngày đi</th>
                <th className="px-5 py-3 text-right">Đã đóng / Tổng</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-body">
                    Đang tải danh sách đơn...
                  </td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-body">
                    Chưa có đơn đặt tour nào.
                  </td>
                </tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="tabular px-5 py-3.5 font-semibold text-navy-900">
                      {b.bookingCode}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-navy-900">{b.user?.fullName || '—'}</p>
                      <p className="text-xs text-muted">{b.user?.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-navy-900">
                        {b.tourSchedule?.tour?.title || `Đợt #${b.tourScheduleId}`}
                      </p>
                      <p className="tabular text-xs text-body">
                        {formatDate(b.tourSchedule?.startDate)} · {b.numPeople} khách
                      </p>
                    </td>
                    <td className="tabular px-5 py-3.5 text-right">
                      <p className="font-semibold text-navy-900">{formatVND(b.paidAmount)}</p>
                      <p className="text-xs text-muted">/ {formatVND(b.totalAmount)}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge config={BOOKING_STATUS[b.status]} showDot />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => void openDetail(Number(b.id))}
                        className="btn-outline h-8 px-3 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Xem
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `Đơn đặt tour ${detail.bookingCode}` : ''}
        maxWidthClass="max-w-2xl"
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-ivory p-4">
              <div>
                <p className="font-semibold text-navy-900">{detail.tourSchedule?.tour?.title}</p>
                <p className="mt-1 text-xs text-body">
                  Khách: {detail.user?.fullName} ({detail.user?.email}) · {detail.numPeople} khách
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge config={BOOKING_STATUS[detail.status]} showDot />
                <button
                  type="button"
                  onClick={() =>
                    void bookingsService.downloadInvoicePdf(
                      Number(detail.id),
                      detail.bookingCode,
                      true,
                    )
                  }
                  className="btn-outline h-8 px-2.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Hóa đơn PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted">Tổng cộng</p>
                <p className="tabular mt-1 font-semibold text-navy-900">
                  {formatVND(detail.totalAmount)}
                </p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted">Đã thanh toán</p>
                <p className="tabular mt-1 font-semibold text-teal-800">
                  {formatVND(detail.paidAmount)}
                </p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted">Tạo lúc</p>
                <p className="tabular mt-1 text-xs font-medium text-navy-900">
                  {formatDateTime(detail.createdAt)}
                </p>
              </div>
            </div>

            {detail.passengers && detail.passengers.length > 0 && (
              <div>
                <h4 className="mb-2 font-heading text-sm font-semibold text-navy-900">
                  Danh sách hành khách đi cùng ({detail.passengers.length})
                </h4>
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-ivory font-medium text-navy-900">
                      <tr>
                        <th className="px-3 py-2">Họ tên</th>
                        <th className="px-3 py-2">Loại</th>
                        <th className="px-3 py-2">Ngày sinh</th>
                        <th className="px-3 py-2">CCCD / Passport</th>
                        <th className="px-3 py-2 text-right">Đơn giá</th>
                        <th className="px-3 py-2">Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {detail.passengers.map((p) => (
                        <tr key={p.id}>
                          <td className="px-3 py-2 font-medium text-navy-900">{p.fullName}</td>
                          <td className="px-3 py-2 text-body">
                            {PASSENGER_TYPE_LABEL[p.passengerType]}
                          </td>
                          <td className="tabular px-3 py-2 text-body">
                            {p.dateOfBirth ? formatDate(p.dateOfBirth) : '—'}
                          </td>
                          <td className="tabular px-3 py-2 text-body">{p.idNumber || '—'}</td>
                          <td className="tabular px-3 py-2 text-right font-medium text-navy-900">
                            {formatVND(p.unitPrice)}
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
              <h4 className="mb-2 font-heading text-sm font-semibold text-navy-900">
                Giao dịch của đơn ({detail.payments?.length ?? 0})
              </h4>
              <div className="divide-y divide-border rounded-md border border-border">
                {(detail.payments || []).map((p) => (
                  <div key={p.id} className="flex items-center justify-between px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="tabular text-xs font-semibold text-navy-900">
                        {p.paymentCode}
                      </span>
                      <StatusBadge config={PAYMENT_TYPE_LABEL[p.paymentType]} />
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="tabular font-semibold text-navy-900">
                        {formatVND(p.amount)}
                      </span>
                      <StatusBadge config={PAYMENT_STATUS[p.status]} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

