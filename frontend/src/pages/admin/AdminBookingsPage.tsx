import {
  BellRing,
  CheckCircle2,
  Download,
  Eye,
  Info,
  Search,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { DateInput } from "../../components/DateInput";
import { Modal } from "../../components/Modal";
import { Pagination } from "../../components/Pagination";
import { SelectDropdown } from "../../components/SelectDropdown";
import { StatusBadge } from "../../components/StatusBadge";
import { getErrorMessage } from "../../lib/api";
import { formatDate, formatDateTime, formatVND } from "../../lib/format";
import {
  BOOKING_STATUS,
  PAYMENT_STATUS,
  PAYMENT_TYPE_LABEL,
} from "../../lib/status";
import { bookingsService } from "../../services/commerce.service";
import type { Booking, BookingStatus, PassengerType } from "../../types";

const PASSENGER_TYPE_LABEL: Record<PassengerType, string> = {
  ADULT: "Người lớn",
  CHILD: "Trẻ em",
  INFANT: "Em bé",
};

export const AdminBookingsPage: React.FC = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<BookingStatus | "">("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<Booking | null>(null);
  const [detailLoadingId, setDetailLoadingId] = useState<number | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingsService.listAdmin({
        page,
        limit: 12,
        status: statusFilter || undefined,
        search: debouncedSearch || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setBookings(res.data);
      setTotalPages(res.meta.totalPages || 1);
      setTotalItems(res.meta.totalItems || 0);
    } catch (err) {
      setNotice({
        type: "error",
        text: getErrorMessage(err, "Không thể tải danh sách đơn đặt tour."),
      });
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch, fromDate, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (id: number) => {
    if (detailLoadingId !== null) return;
    setDetailLoadingId(id);
    setNotice(null);
    try {
      const res = await bookingsService.getAdminDetail(id);
      setDetail(res);
    } catch (err) {
      setNotice({
        type: "error",
        text: getErrorMessage(err, "Không thể tải chi tiết đơn đặt tour."),
      });
    } finally {
      setDetailLoadingId(null);
    }
  };

  const handleDownloadInvoice = async (booking: Booking) => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setNotice(null);
    try {
      await bookingsService.downloadInvoicePdf(
        Number(booking.id),
        booking.bookingCode,
        true,
      );
    } catch (err) {
      setNotice({
        type: "error",
        text: getErrorMessage(
          err,
          "Không thể tải hóa đơn PDF. Vui lòng thử lại.",
        ),
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSweepFinalPayments = async () => {
    setSweeping(true);
    setNotice(null);
    try {
      const res = await bookingsService.processFinalPayments();
      setNotice({
        type: "success",
        text: `Đã kiểm tra đơn đến hạn thanh toán: gửi email nhắc ${res.remindedCount} đơn, hủy ${res.cancelledCount} đơn quá hạn.`,
      });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setSweeping(false);
    }
  };

  const hasFilters = Boolean(searchInput || statusFilter || fromDate || toDate);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-navy-900">
            Đơn đặt tour
          </h1>
          <p className="mt-1 text-sm text-body">
            Theo dõi toàn bộ đơn đặt tour, danh sách hành khách và tiến độ thanh
            toán.
          </p>
        </div>
        <button
          type="button"
          disabled={sweeping}
          onClick={() => void handleSweepFinalPayments()}
          className="btn-outline"
        >
          <BellRing className="h-4 w-4" />
          {sweeping ? "Đang kiểm tra..." : "Kiểm tra đơn đến hạn"}
        </button>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2.5 rounded-md border px-4 py-3 text-sm ${
            notice.type === "success"
              ? "border-teal-500 bg-teal-100 text-teal-800"
              : "border-red-600 bg-red-100 text-red-800"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <Info className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="card-base flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo mã đơn, tên/email khách hàng hoặc tên tour..."
            className="input-base pl-10"
          />
        </div>
        <SelectDropdown
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val as BookingStatus | "");
            setPage(1);
          }}
          options={[
            { value: "", label: "Trạng thái: Tất cả" },
            { value: "PENDING_PAYMENT", label: "Chờ thanh toán" },
            { value: "DEPOSITED", label: "Đã cọc 30%" },
            { value: "PAID", label: "Đã thanh toán đủ" },
            { value: "COMPLETED", label: "Hoàn thành" },
            { value: "CANCELLED", label: "Đã hủy" },
            { value: "EXPIRED", label: "Hết hạn" },
          ]}
          ariaLabel="Lọc trạng thái đơn"
          className="w-48"
        />
        <div className="flex items-center gap-2">
          <DateInput
            value={fromDate}
            onChange={(val) => {
              setFromDate(val);
              if (val && toDate && val > toDate) setToDate("");
              setPage(1);
            }}
            placeholder="Từ ngày"
            ariaLabel="Lọc từ ngày đặt"
            size="sm"
            align="right"
            className="w-[152px]"
          />
          <span className="text-sm text-muted">→</span>
          <DateInput
            value={toDate}
            onChange={(val) => {
              setToDate(val);
              setPage(1);
            }}
            minDate={fromDate || undefined}
            placeholder="Đến ngày"
            ariaLabel="Lọc đến ngày đặt"
            size="sm"
            align="right"
            className="w-[152px]"
          />
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              setDebouncedSearch("");
              setStatusFilter("");
              setFromDate("");
              setToDate("");
              setPage(1);
            }}
            className="text-sm font-medium text-navy-900 hover:underline"
          >
            Xóa bộ lọc
          </button>
        )}
      </div>

      <div className="card-base overflow-hidden">
        <div className="border-b border-border px-5 py-3 text-xs text-body">
          <span className="tabular">
            Hiển thị{" "}
            <strong className="text-navy-900">{bookings.length}</strong> /{" "}
            <strong className="text-navy-900">
              {totalItems.toLocaleString("vi-VN")}
            </strong>{" "}
            đơn đặt tour
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
              <tr>
                <th className="whitespace-nowrap px-4 py-3">
                  Mã đơn / Ngày đặt
                </th>
                <th className="px-4 py-3">Khách hàng</th>
                <th className="px-4 py-3">Tour & Ngày đi</th>
                <th className="whitespace-nowrap px-4 py-3 text-right">
                  Đã đóng / Tổng
                </th>
                <th className="whitespace-nowrap px-4 py-3">Trạng thái</th>
                <th className="whitespace-nowrap px-4 py-3 text-right">
                  Chi tiết
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-body">
                    Đang tải danh sách đơn...
                  </td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-body">
                    {hasFilters
                      ? "Không có đơn đặt tour nào phù hợp với bộ lọc hiện tại."
                      : "Chưa có đơn đặt tour nào."}
                  </td>
                </tr>
              ) : (
                bookings.map((b) => {
                  const tourTitle =
                    b.tourSchedule?.tour?.title || `Đợt #${b.tourScheduleId}`;
                  return (
                    <tr key={b.id}>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <p className="tabular font-semibold text-navy-900">
                          {b.bookingCode}
                        </p>
                        <p className="tabular mt-0.5 text-[11px] text-muted">
                          {formatDateTime(b.createdAt)}
                        </p>
                      </td>
                      <td className="max-w-[190px] px-4 py-3.5">
                        <p
                          title={b.user?.fullName || undefined}
                          className="truncate font-medium text-navy-900"
                        >
                          {b.user?.fullName || "—"}
                        </p>
                        <p
                          title={b.user?.email || undefined}
                          className="truncate text-xs text-muted"
                        >
                          {b.user?.email}
                        </p>
                      </td>
                      <td className="max-w-[260px] px-4 py-3.5">
                        <p
                          title={tourTitle}
                          className="line-clamp-2 font-medium text-navy-900"
                        >
                          {tourTitle}
                        </p>
                        <p className="tabular mt-0.5 whitespace-nowrap text-xs text-body">
                          {formatDate(b.tourSchedule?.startDate)} ·{" "}
                          {b.numPeople} khách
                        </p>
                      </td>
                      <td className="tabular whitespace-nowrap px-4 py-3.5 text-right">
                        <p className="font-semibold text-navy-900">
                          {formatVND(b.paidAmount)}
                        </p>
                        <p className="text-xs text-muted">
                          / {formatVND(b.totalAmount)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusBadge
                          config={BOOKING_STATUS[b.status]}
                          showDot
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={detailLoadingId === Number(b.id)}
                          onClick={() => void openDetail(Number(b.id))}
                          className="btn-outline h-8 px-3 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {detailLoadingId === Number(b.id)
                            ? "Đang mở..."
                            : "Xem"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `Đơn đặt tour ${detail.bookingCode}` : ""}
        maxWidthClass="max-w-2xl"
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-ivory p-4">
              <div>
                <p className="font-semibold text-navy-900">
                  {detail.tourSchedule?.tour?.title}
                </p>
                <p className="mt-1 text-xs text-body">
                  Khách: {detail.user?.fullName} ({detail.user?.email}) ·{" "}
                  {detail.numPeople} khách
                </p>
                {detail.tourSchedule?.startDate && (
                  <p className="tabular mt-0.5 text-xs text-body">
                    Khởi hành: {formatDate(detail.tourSchedule.startDate)} →{" "}
                    {formatDate(detail.tourSchedule.endDate)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge config={BOOKING_STATUS[detail.status]} showDot />
                <button
                  type="button"
                  disabled={downloadingPdf}
                  onClick={() => void handleDownloadInvoice(detail)}
                  className="btn-outline h-8 px-2.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  {downloadingPdf ? "Đang tải..." : "Hóa đơn PDF"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted">Tổng giá trị đơn</p>
                <p className="tabular mt-1 font-semibold text-navy-900">
                  {formatVND(detail.totalAmount)}
                </p>
                {Number(detail.discountAmount) > 0 && (
                  <p className="tabular mt-0.5 text-[11px] text-teal-800">
                    Giảm {formatVND(detail.discountAmount)}
                    {detail.voucher?.code ? ` (${detail.voucher.code})` : ""}
                  </p>
                )}
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted">Đã thanh toán</p>
                <p className="tabular mt-1 font-semibold text-teal-800">
                  {formatVND(detail.paidAmount)}
                </p>
                {Number(detail.totalAmount) > Number(detail.paidAmount) && (
                  <p className="tabular mt-0.5 text-[11px] text-body">
                    Còn lại:{" "}
                    {formatVND(
                      Math.max(
                        0,
                        Number(detail.totalAmount) - Number(detail.paidAmount),
                      ),
                    )}
                  </p>
                )}
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted">Thời gian đặt</p>
                <p className="tabular mt-1 text-xs font-medium text-navy-900">
                  {formatDateTime(detail.createdAt)}
                </p>
              </div>
            </div>

            {detail.note && (
              <div className="rounded-md border border-border bg-ivory p-3.5">
                <p className="text-xs font-semibold text-navy-900">
                  Ghi chú của khách hàng
                </p>
                <p className="mt-1 text-xs leading-relaxed text-body">
                  {detail.note}
                </p>
              </div>
            )}

            {detail.status === "CANCELLED" &&
              (detail.cancelReason || detail.cancelledAt) && (
                <div className="rounded-md border border-red-600 bg-red-100 p-3.5 text-xs text-red-800">
                  <p className="font-semibold">
                    Đơn đã hủy
                    {detail.cancelledAt
                      ? ` lúc ${formatDateTime(detail.cancelledAt)}`
                      : ""}
                  </p>
                  {detail.cancelReason && (
                    <p className="mt-1">Lý do: {detail.cancelReason}</p>
                  )}
                </div>
              )}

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
                          <td className="px-3 py-2 font-medium text-navy-900">
                            {p.fullName}
                          </td>
                          <td className="px-3 py-2 text-body">
                            {PASSENGER_TYPE_LABEL[p.passengerType]}
                          </td>
                          <td className="tabular px-3 py-2 text-body">
                            {p.dateOfBirth ? formatDate(p.dateOfBirth) : "—"}
                          </td>
                          <td className="tabular px-3 py-2 text-body">
                            {p.idNumber || "—"}
                          </td>
                          <td className="tabular px-3 py-2 text-right font-medium text-navy-900">
                            {formatVND(p.unitPrice)}
                          </td>
                          <td className="px-3 py-2 text-body">
                            {p.specialNote || "—"}
                          </td>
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
              {!detail.payments || detail.payments.length === 0 ? (
                <p className="rounded-md border border-border bg-ivory px-4 py-4 text-center text-xs text-body">
                  Chưa có giao dịch thanh toán nào cho đơn này.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-md border border-border">
                  {detail.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="tabular text-xs font-semibold text-navy-900">
                          {p.paymentCode}
                        </span>
                        <StatusBadge
                          config={PAYMENT_TYPE_LABEL[p.paymentType]}
                        />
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
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
