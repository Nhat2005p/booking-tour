import { CheckCircle2, Info, Search, X } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { Modal } from "../../components/Modal";
import { Pagination } from "../../components/Pagination";
import { SelectDropdown } from "../../components/SelectDropdown";
import { StatusBadge } from "../../components/StatusBadge";
import { getErrorMessage } from "../../lib/api";
import { formatDateTime, formatVND } from "../../lib/format";
import {
  BOOKING_STATUS,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS,
  PAYMENT_TYPE_LABEL,
} from "../../lib/status";
import { paymentsService } from "../../services/commerce.service";
import type {
  Payment,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
} from "../../types";

export const AdminPaymentsPage: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingRefundCount, setPendingRefundCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<PaymentType | "">("");
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | "">("");
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | "">("");
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [rejectModalPayment, setRejectModalPayment] = useState<Payment | null>(
    null,
  );
  const [rejectNote, setRejectNote] = useState("");
  const [refundModalPayment, setRefundModalPayment] = useState<Payment | null>(
    null,
  );
  const [refundTxRef, setRefundTxRef] = useState("");
  const [refundNote, setRefundNote] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await paymentsService.listAdmin({
        page,
        limit: 12,
        search: debouncedSearch || undefined,
        paymentType: typeFilter || undefined,
        status: statusFilter || undefined,
        paymentMethod: methodFilter || undefined,
      });
      setPayments(res.data);
      setTotalPages(res.meta.totalPages || 1);
      setTotalItems(res.meta.totalItems || 0);
      setPendingCount(res.summary.pendingPaymentsCount);
      setPendingRefundCount(res.summary.pendingRefundsCount);
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, typeFilter, statusFilter, methodFilter]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  // Lock body scroll and close slide-over drawer with Escape (only when no nested modal is open)
  useEffect(() => {
    if (!selectedPayment || rejectModalPayment || refundModalPayment) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedPayment(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedPayment, rejectModalPayment, refundModalPayment]);

  const handleVerify = async (paymentId: number) => {
    if (busyId !== null) return;
    setBusyId(paymentId);
    setNotice(null);
    try {
      const res = await paymentsService.adminVerify(paymentId);
      setNotice({
        type: "success",
        text: `Đã duyệt giao dịch ${res.payment.paymentCode} — đơn ${res.booking.bookingCode} cập nhật thành công.`,
      });
      setSelectedPayment(null);
      await loadPayments();
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalPayment || busyId !== null) return;
    const paymentId = Number(rejectModalPayment.id);
    setBusyId(paymentId);
    setNotice(null);
    try {
      await paymentsService.adminReject(paymentId, rejectNote.trim());
      setRejectModalPayment(null);
      setRejectNote("");
      setSelectedPayment(null);
      setNotice({ type: "success", text: "Đã từ chối giao dịch thanh toán." });
      await loadPayments();
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundModalPayment || busyId !== null) return;
    const paymentId = Number(refundModalPayment.id);
    setBusyId(paymentId);
    setNotice(null);
    try {
      await paymentsService.adminConfirmRefund(paymentId, {
        transactionRef: refundTxRef.trim(),
        note: refundNote.trim() || undefined,
      });
      setRefundModalPayment(null);
      setRefundTxRef("");
      setRefundNote("");
      setSelectedPayment(null);
      setNotice({
        type: "success",
        text: "Đã xác nhận chuyển khoản hoàn tiền thành công.",
      });
      await loadPayments();
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  const hasFilters = Boolean(
    searchInput || typeFilter || statusFilter || methodFilter,
  );
  const totalPendingActions = pendingCount + pendingRefundCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-navy-900">
            Thanh toán & Hoàn tiền
          </h1>
          <p className="mt-1 text-sm text-body">
            Đối soát giao dịch thanh toán và xác nhận hoàn tiền cho khách hàng.
          </p>
        </div>
        <div
          className={`tabular badge-base ${
            totalPendingActions > 0
              ? "bg-gold-100 text-gold-700"
              : "bg-teal-100 text-teal-800"
          }`}
        >
          {totalPendingActions > 0
            ? `${pendingCount} chờ duyệt · ${pendingRefundCount} hoàn tiền chờ xử lý`
            : "Không còn giao dịch chờ xử lý"}
        </div>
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

      {/* Server-side Filter Bar */}
      <div className="card-base flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo mã đơn, mã GD, tên khách, tour, mã tham chiếu..."
            className="input-base pl-10"
          />
        </div>
        <SelectDropdown
          value={typeFilter}
          onChange={(val) => {
            setTypeFilter(val as PaymentType | "");
            setPage(1);
          }}
          options={[
            { value: "", label: "Loại: Tất cả" },
            { value: "DEPOSIT", label: "Đặt cọc 30%" },
            { value: "FINAL_PAYMENT", label: "Đóng nốt 70%" },
            { value: "FULL_PAYMENT", label: "Thanh toán 100%" },
            { value: "REFUND", label: "Hoàn tiền" },
          ]}
          ariaLabel="Lọc loại giao dịch"
          className="w-44"
        />
        <SelectDropdown
          value={methodFilter}
          onChange={(val) => {
            setMethodFilter(val as PaymentMethod | "");
            setPage(1);
          }}
          options={[
            { value: "", label: "Phương thức: Tất cả" },
            { value: "BANK_TRANSFER", label: "Chuyển khoản" },
            { value: "MOCK_GATEWAY", label: "Cổng thanh toán" },
            { value: "CASH", label: "Tiền mặt" },
          ]}
          ariaLabel="Lọc phương thức thanh toán"
          className="w-48"
        />
        <SelectDropdown
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val as PaymentStatus | "");
            setPage(1);
          }}
          options={[
            { value: "", label: "Trạng thái: Tất cả" },
            { value: "PENDING", label: "Chờ duyệt" },
            { value: "PAID", label: "Đã duyệt" },
            { value: "REFUNDED", label: "Đã hoàn tiền" },
            { value: "FAILED", label: "Từ chối" },
          ]}
          ariaLabel="Lọc trạng thái giao dịch"
          className="w-48"
        />
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              setDebouncedSearch("");
              setTypeFilter("");
              setMethodFilter("");
              setStatusFilter("");
              setPage(1);
            }}
            className="text-sm font-medium text-navy-900 hover:underline"
          >
            Xóa bộ lọc
          </button>
        )}
      </div>

      {/* Data Table */}
      <div className="card-base overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-5 py-3 text-xs text-body">
          <span className="tabular">
            Hiển thị{" "}
            <strong className="text-navy-900">{payments.length}</strong> /{" "}
            <strong className="text-navy-900">
              {totalItems.toLocaleString("vi-VN")}
            </strong>{" "}
            giao dịch
          </span>
          <span className="text-muted">
            Nhấn vào từng dòng để mở ngăn đối soát chi tiết
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
              <tr>
                <th className="whitespace-nowrap px-4 py-3">
                  Mã đơn / Khách hàng
                </th>
                <th className="whitespace-nowrap px-4 py-3">Loại giao dịch</th>
                <th className="whitespace-nowrap px-4 py-3 text-right">
                  Số tiền
                </th>
                <th className="whitespace-nowrap px-4 py-3">Phương thức</th>
                <th className="whitespace-nowrap px-4 py-3">Mã tham chiếu</th>
                <th className="whitespace-nowrap px-4 py-3">Trạng thái</th>
                <th className="whitespace-nowrap px-4 py-3 text-right">
                  Hành động
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-body">
                    Đang tải danh sách giao dịch...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-body">
                    Không có giao dịch nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                payments.map((payment) => {
                  const booking = payment.booking;
                  const isRefund = payment.paymentType === "REFUND";
                  const isPending = payment.status === "PENDING";
                  const isBusy = busyId === Number(payment.id);
                  return (
                    <tr
                      key={payment.id}
                      onClick={() => setSelectedPayment(payment)}
                      className="cursor-pointer transition-colors hover:bg-ivory"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <p className="tabular font-semibold text-navy-900">
                          {booking?.bookingCode || `Đơn #${payment.bookingId}`}
                        </p>
                        <p className="text-xs text-body">
                          {booking?.user?.fullName || "Khách hàng"}
                        </p>
                        <p className="tabular mt-0.5 text-[11px] text-muted">
                          {formatDateTime(payment.createdAt)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusBadge
                          config={PAYMENT_TYPE_LABEL[payment.paymentType]}
                        />
                      </td>
                      <td
                        className={`tabular whitespace-nowrap px-4 py-3.5 text-right font-semibold ${
                          isRefund ? "text-red-600" : "text-navy-900"
                        }`}
                      >
                        {isRefund ? "− " : ""}
                        {formatVND(payment.amount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-body">
                        {PAYMENT_METHOD_LABEL[payment.paymentMethod]}
                      </td>
                      <td
                        title={payment.transactionRef || undefined}
                        className="tabular max-w-[160px] truncate px-4 py-3.5 text-xs text-body"
                      >
                        {payment.transactionRef || "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusBadge config={PAYMENT_STATUS[payment.status]} />
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isPending && !isRefund && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId !== null}
                              onClick={() =>
                                void handleVerify(Number(payment.id))
                              }
                              className="btn-primary h-8 px-3 text-xs"
                            >
                              {isBusy ? "Đang duyệt..." : "Duyệt"}
                            </button>
                            <button
                              type="button"
                              disabled={busyId !== null}
                              onClick={() => {
                                setRejectModalPayment(payment);
                                setRejectNote("");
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
                            disabled={busyId !== null}
                            onClick={() => {
                              setRefundModalPayment(payment);
                              setRefundTxRef("");
                              setRefundNote("");
                            }}
                            className="btn-primary h-8 px-3 text-xs"
                          >
                            Xác nhận hoàn tiền
                          </button>
                        )}
                        {!isPending && (
                          <span className="text-xs text-muted">
                            Đã đối soát
                          </span>
                        )}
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

      {/* Right Slide-Over Reconciliation Drawer */}
      {selectedPayment && (
        <div
          className="overlay-backdrop fixed inset-0 z-50 flex justify-end"
          onClick={() => setSelectedPayment(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Chi tiết đối soát giao dịch"
            className="flex h-full w-full max-w-md flex-col border-l border-border bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-border pb-4">
              <div>
                <p className="tabular text-xs font-semibold text-teal-800">
                  {selectedPayment.paymentCode}
                </p>
                <h3 className="mt-0.5 font-heading text-xl font-semibold text-navy-900">
                  Chi tiết đối soát giao dịch
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPayment(null)}
                aria-label="Đóng ngăn đối soát"
                className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border text-navy-900 hover:bg-navy-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex-1 space-y-4 overflow-y-auto text-sm">
              {selectedPayment.booking && (
                <div className="rounded-md border border-border bg-ivory p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular font-semibold text-navy-900">
                      {selectedPayment.booking.bookingCode}
                    </span>
                    <StatusBadge
                      config={BOOKING_STATUS[selectedPayment.booking.status]}
                    />
                  </div>
                  {selectedPayment.booking.tourSchedule?.tour?.title && (
                    <p className="mt-1.5 font-medium text-navy-900">
                      {selectedPayment.booking.tourSchedule.tour.title}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-body">
                    Khách hàng: {selectedPayment.booking.user?.fullName || "—"}
                    {selectedPayment.booking.user?.email
                      ? ` (${selectedPayment.booking.user.email})`
                      : ""}
                  </p>
                  <div className="mt-3 flex justify-between border-t border-border pt-2.5 text-xs">
                    <span>Tiến độ thanh toán đơn</span>
                    <span className="tabular font-semibold text-navy-900">
                      {formatVND(selectedPayment.booking.paidAmount)} /{" "}
                      {formatVND(selectedPayment.booking.totalAmount)}
                    </span>
                  </div>
                </div>
              )}

              <dl className="space-y-2.5">
                <div className="flex justify-between">
                  <dt className="text-body">Trạng thái</dt>
                  <dd>
                    <StatusBadge
                      config={PAYMENT_STATUS[selectedPayment.status]}
                    />
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-body">Loại giao dịch</dt>
                  <dd>
                    <StatusBadge
                      config={PAYMENT_TYPE_LABEL[selectedPayment.paymentType]}
                    />
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-body">Số tiền giao dịch</dt>
                  <dd
                    className={`tabular font-heading text-base font-bold ${
                      selectedPayment.paymentType === "REFUND"
                        ? "text-red-600"
                        : "text-navy-900"
                    }`}
                  >
                    {selectedPayment.paymentType === "REFUND" ? "− " : ""}
                    {formatVND(selectedPayment.amount)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-body">Phương thức</dt>
                  <dd className="font-medium text-navy-900">
                    {PAYMENT_METHOD_LABEL[selectedPayment.paymentMethod]}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-body">Mã tham chiếu</dt>
                  <dd className="tabular font-medium text-navy-900">
                    {selectedPayment.transactionRef || "—"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-body">Thời gian tạo</dt>
                  <dd className="tabular text-navy-900">
                    {formatDateTime(selectedPayment.createdAt)}
                  </dd>
                </div>
                {selectedPayment.verifiedAt && (
                  <div className="flex justify-between">
                    <dt className="text-body">Thời gian đối soát</dt>
                    <dd className="tabular text-navy-900">
                      {formatDateTime(selectedPayment.verifiedAt)}
                    </dd>
                  </div>
                )}
                {selectedPayment.note && (
                  <div className="rounded-md border border-border bg-ivory p-3">
                    <p className="text-xs font-medium text-navy-900">Ghi chú</p>
                    <p className="mt-1 text-xs leading-relaxed text-body">
                      {selectedPayment.note}
                    </p>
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

            {selectedPayment.status === "PENDING" && (
              <div className="mt-4 flex gap-2.5 border-t border-border pt-4">
                {selectedPayment.paymentType === "REFUND" ? (
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => {
                      setRefundModalPayment(selectedPayment);
                      setRefundTxRef("");
                      setRefundNote("");
                    }}
                    className="btn-cta w-full"
                  >
                    Xác nhận đã chuyển tiền hoàn
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => {
                        setRejectModalPayment(selectedPayment);
                        setRejectNote("");
                      }}
                      className="btn-danger-outline flex-1"
                    >
                      Từ chối
                    </button>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() =>
                        void handleVerify(Number(selectedPayment.id))
                      }
                      className="btn-cta flex-1"
                    >
                      {busyId === Number(selectedPayment.id)
                        ? "Đang duyệt..."
                        : "Xác nhận duyệt"}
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
        open={!!rejectModalPayment}
        onClose={() => {
          if (busyId !== null) return;
          setRejectModalPayment(null);
        }}
        title="Từ chối giao dịch thanh toán"
        subtitle={
          rejectModalPayment
            ? `Mã GD: ${rejectModalPayment.paymentCode}`
            : undefined
        }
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
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => setRejectModalPayment(null)}
              className="btn-outline"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busyId !== null}
              className="btn-danger-solid"
            >
              {busyId !== null ? "Đang xử lý..." : "Xác nhận từ chối"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Refund Confirmation Modal */}
      <Modal
        open={!!refundModalPayment}
        onClose={() => {
          if (busyId !== null) return;
          setRefundModalPayment(null);
        }}
        title="Xác nhận đã hoàn tiền cho khách"
        subtitle={
          refundModalPayment
            ? `Số tiền hoàn: ${formatVND(refundModalPayment.amount)}`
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
              placeholder="VD: VCB-REFUND-20261217"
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
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => setRefundModalPayment(null)}
              className="btn-outline"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busyId !== null}
              className="btn-cta"
            >
              {busyId !== null ? "Đang xác nhận..." : "Xác nhận hoàn tiền"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
