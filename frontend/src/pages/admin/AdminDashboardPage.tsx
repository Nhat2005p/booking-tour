import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileSpreadsheet,
  Info,
  MessageSquare,
  Search,
  Users,
  Wallet,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ConfirmModal } from "../../components/ConfirmModal";
import { DateInput } from "../../components/DateInput";
import { StatusBadge } from "../../components/StatusBadge";
import { getErrorMessage } from "../../lib/api";
import { formatDate, formatVND } from "../../lib/format";
import { SCHEDULE_STATUS } from "../../lib/status";
import { analyticsService } from "../../services/commerce.service";
import { schedulesService } from "../../services/tours-schedules.service";
import type {
  AdminOverviewKpis,
  DepositReceivablesResponse,
  OccupancyAnalyticsResponse,
  RevenueAnalyticsResponse,
} from "../../types";

const formatShortVND = (value: number): string => {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1).replace(".0", "").replace(".", ",")} tỷ`;
  }
  if (abs >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(".0", "").replace(".", ",")} tr`;
  }
  if (abs >= 1_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  return `${Math.round(value)}đ`;
};

const formatPercent = (value: number, digits = 1): string =>
  `${value.toFixed(digits).replace(".", ",")}%`;

const getNiceChartCeiling = (rawMax: number): number => {
  if (rawMax <= 0) return 1_000_000;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const normalized = rawMax / magnitude;
  const niceFactor =
    normalized <= 1
      ? 1
      : normalized <= 1.25
        ? 1.25
        : normalized <= 1.5
          ? 1.5
          : normalized <= 2
            ? 2
            : normalized <= 2.5
              ? 2.5
              : normalized <= 3
                ? 3
                : normalized <= 4
                  ? 4
                  : normalized <= 5
                    ? 5
                    : normalized <= 6
                      ? 6
                      : normalized <= 8
                        ? 8
                        : 10;
  return niceFactor * magnitude;
};

type OccupancyScheduleRow = OccupancyAnalyticsResponse["schedules"][number];

export const AdminDashboardPage: React.FC = () => {
  const [revenue, setRevenue] = useState<RevenueAnalyticsResponse | null>(null);
  const [receivables, setReceivables] =
    useState<DepositReceivablesResponse | null>(null);
  const [occupancy, setOccupancy] = useState<OccupancyAnalyticsResponse | null>(
    null,
  );
  const [overview, setOverview] = useState<AdminOverviewKpis | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [scheduleSearch, setScheduleSearch] = useState("");
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmSchedule, setConfirmSchedule] =
    useState<OccupancyScheduleRow | null>(null);
  const [completingId, setCompletingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [revRes, depRes, occRes, overviewRes] = await Promise.all([
        analyticsService.getRevenue({
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        analyticsService.getDepositReceivables(),
        analyticsService.getOccupancy(),
        analyticsService.getOverview(),
      ]);
      setRevenue(revRes);
      setReceivables(depRes);
      setOccupancy(occRes);
      setOverview(overviewRes);
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const monthlySeries = useMemo(() => {
    return (revenue?.byMonth || []).slice(-6).map((item) => {
      const [year, month] = item.month.split("-");
      return {
        label: month && year ? `T${Number(month)}/${year}` : item.month,
        paid: Number(item.grossPaid || 0),
        refunded: Number(item.totalRefunded || 0),
        net: Number(item.netRevenue || 0),
      };
    });
  }, [revenue]);

  const categoryBreakdown = useMemo(() => {
    const list = revenue?.byCategory || [];
    const total = list.reduce(
      (sum, item) => sum + Math.max(0, Number(item.netRevenue || 0)),
      0,
    );
    return list.map((item) => {
      const value = Number(item.netRevenue || 0);
      const pct =
        total > 0 ? Math.round((Math.max(0, value) / total) * 100) : 0;
      return {
        id: item.categoryId,
        name: item.categoryName,
        value,
        pct,
      };
    });
  }, [revenue]);

  const filteredSchedules = useMemo(() => {
    const list = occupancy?.schedules || [];
    const q = scheduleSearch.trim().toLowerCase();
    if (!q) return list.slice(0, 10);
    return list
      .filter((s) => (s.tourTitle || "").toLowerCase().includes(q))
      .slice(0, 10);
  }, [occupancy, scheduleSearch]);

  const handleExportRevenue = async () => {
    setExporting(true);
    setNotice(null);
    try {
      await analyticsService.exportRevenueExcel({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
    } catch (err) {
      setNotice({
        type: "error",
        text: getErrorMessage(err, "Không thể xuất báo cáo doanh thu Excel."),
      });
    } finally {
      setExporting(false);
    }
  };

  const handleConfirmCompleteSchedule = async () => {
    if (!confirmSchedule) return;
    const scheduleId = Number(confirmSchedule.scheduleId);
    setCompletingId(scheduleId);
    setNotice(null);
    try {
      const res = await schedulesService.complete(scheduleId);
      setConfirmSchedule(null);
      setNotice({
        type: "success",
        text: `Đã xác nhận hoàn thành đợt khởi hành #${res.scheduleId} (${res.completedBookingsCount} đơn chuyển sang Hoàn thành).`,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setCompletingId(null);
    }
  };

  const rawMaxMonthlyVal = Math.max(
    0,
    ...monthlySeries.map((m) => Math.max(m.paid, m.refunded)),
  );
  const chartCeiling = getNiceChartCeiling(rawMaxMonthlyVal);

  const monthlyStats = useMemo(() => {
    if (monthlySeries.length === 0) return null;
    const peak = monthlySeries.reduce(
      (best, cur) => (cur.paid > best.paid ? cur : best),
      monthlySeries[0],
    );
    const totalPaid6m = monthlySeries.reduce((s, m) => s + m.paid, 0);
    const totalRefund6m = monthlySeries.reduce((s, m) => s + m.refunded, 0);
    const avgNet = Math.round(
      monthlySeries.reduce((s, m) => s + m.net, 0) / monthlySeries.length,
    );
    const refundRate =
      totalPaid6m > 0 ? (totalRefund6m / totalPaid6m) * 100 : 0;
    return { peak, avgNet, refundRate };
  }, [monthlySeries]);

  const visibleCategories = showAllCategories
    ? categoryBreakdown
    : categoryBreakdown.slice(0, 8);

  const netRevenue = revenue?.summary.netRevenue ?? 0;
  const grossPaid = revenue?.summary.grossPaid ?? 0;
  const totalRefunded = revenue?.summary.totalRefunded ?? 0;
  const depositDebt70 = receivables?.summary.totalRemainingAmount ?? 0;
  const depositedCount = receivables?.summary.depositedBookingsCount ?? 0;
  const occupancyRate = occupancy?.summary.overallOccupancyRate ?? 0;
  const totalBooked = occupancy?.summary.totalBooked ?? 0;
  const totalCapacity = occupancy?.summary.totalCapacity ?? 0;

  const pendingPaymentsCount = overview?.pendingPaymentsCount ?? 0;
  const pendingRefundsCount = overview?.pendingRefundsCount ?? 0;
  const pendingTransactionsTotal = pendingPaymentsCount + pendingRefundsCount;
  const pendingReviewsCount = overview?.pendingReviewsCount ?? 0;
  const activeCustomersCount = overview?.activeCustomersCount ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-navy-900">
            Tổng quan & Thống kê
          </h1>
          <p className="mt-1 text-sm text-body">
            Theo dõi doanh thu thuần, công nợ đặt cọc và tỷ lệ lấp đầy các đợt
            khởi hành.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateInput
            value={fromDate}
            onChange={(val) => {
              setFromDate(val);
              if (val && toDate && val > toDate) setToDate("");
            }}
            placeholder="Từ (dd/mm/yyyy)"
            ariaLabel="Từ ngày"
            size="sm"
            align="right"
            className="w-[168px]"
          />
          <span className="text-sm text-muted">→</span>
          <DateInput
            value={toDate}
            onChange={setToDate}
            minDate={fromDate || undefined}
            placeholder="Đến (dd/mm/yyyy)"
            ariaLabel="Đến ngày"
            size="sm"
            align="right"
            className="w-[168px]"
          />
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
              className="btn-outline h-10 px-3 text-xs"
            >
              Xóa lọc
            </button>
          )}
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportRevenue()}
            className="btn-outline h-10 px-3 text-xs"
          >
            <FileSpreadsheet className="h-4 w-4 text-teal-800" />
            {exporting ? "Đang xuất..." : "Xuất Excel"}
          </button>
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

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-base flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-body">Doanh thu thuần</p>
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-teal-100 text-teal-800">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular mt-2 font-heading text-2xl font-bold text-navy-900">
            {loading ? "..." : formatVND(netRevenue)}
          </p>
          <p className="tabular mt-2 text-xs text-teal-800">
            Thu: {formatVND(grossPaid)} · Hoàn: {formatVND(totalRefunded)}
          </p>
        </div>

        <div className="card-base flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-body">Công nợ chờ thu</p>
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-navy-100 text-navy-900">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular mt-2 font-heading text-2xl font-bold text-navy-900">
            {loading ? "..." : formatVND(depositDebt70)}
          </p>
          <p className="tabular mt-2 text-xs text-body">
            {depositedCount} đơn đã cọc, chờ thanh toán nốt
          </p>
        </div>

        <div className="card-base flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-body">Tỷ lệ lấp đầy</p>
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-navy-100 text-navy-900">
              <CalendarCheck2 className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular mt-2 font-heading text-2xl font-bold text-navy-900">
            {loading ? "..." : formatPercent(occupancyRate)}
          </p>
          <div>
            <p className="tabular mt-1 text-xs text-body">
              {totalBooked.toLocaleString("vi-VN")} /{" "}
              {totalCapacity.toLocaleString("vi-VN")} chỗ đã đặt
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-navy-100">
              <div
                className="h-full rounded-full bg-navy-900"
                style={{ width: `${Math.min(100, occupancyRate)}%` }}
              />
            </div>
          </div>
        </div>

        <div
          className={`card-base flex flex-col justify-between p-5 ${
            pendingTransactionsTotal > 0 ? "border-gold-500 bg-gold-100" : ""
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p
              className={`text-xs font-medium ${
                pendingTransactionsTotal > 0 ? "text-gold-700" : "text-body"
              }`}
            >
              Giao dịch chờ xử lý
            </p>
            <span
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${
                pendingTransactionsTotal > 0
                  ? "bg-white text-gold-700"
                  : "bg-teal-100 text-teal-800"
              }`}
            >
              <CreditCard className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular mt-2 font-heading text-2xl font-bold text-navy-900">
            {loading ? "..." : `${pendingTransactionsTotal} giao dịch`}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span
              className={`tabular text-xs ${
                pendingTransactionsTotal > 0 ? "text-gold-700" : "text-teal-800"
              }`}
            >
              {pendingTransactionsTotal > 0
                ? `${pendingPaymentsCount} chờ duyệt · ${pendingRefundsCount} hoàn tiền`
                : "Tất cả đã được đối soát"}
            </span>
            <Link
              to="/admin/payments"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-navy-900 hover:underline"
            >
              {pendingTransactionsTotal > 0 ? "Xử lý" : "Xem"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Compact Operational Summary Strip */}
      <div className="card-base grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <div className="flex items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm ${
                pendingReviewsCount > 0
                  ? "bg-gold-100 text-gold-700"
                  : "bg-navy-100 text-navy-900"
              }`}
            >
              <MessageSquare className="h-4 w-4" />
            </span>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-xs font-medium text-body">
                Đánh giá chờ duyệt
              </span>
              <span className="tabular font-heading text-base font-bold text-navy-900">
                {loading ? "..." : `${pendingReviewsCount} đánh giá`}
              </span>
            </div>
          </div>
          <Link
            to="/admin/reviews"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-navy-900 hover:underline"
          >
            Kiểm duyệt
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-teal-100 text-teal-800">
              <Users className="h-4 w-4" />
            </span>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-xs font-medium text-body">
                Khách hàng hoạt động
              </span>
              <span className="tabular font-heading text-base font-bold text-navy-900">
                {loading ? "..." : `${activeCustomersCount} tài khoản`}
              </span>
            </div>
          </div>
          <Link
            to="/admin/users"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-navy-900 hover:underline"
          >
            Quản lý
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* 2-Column Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card-base flex flex-col p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-semibold text-navy-900">
                Doanh thu theo tháng
              </h2>
              <p className="mt-0.5 text-xs text-body">
                Hiển thị tối đa 6 tháng gần nhất có phát sinh giao dịch đã
                duyệt.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-body">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-navy-900" />
                Tổng thu
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-red-600" />
                Hoàn tiền
              </span>
            </div>
          </div>

          {monthlySeries.length === 0 ? (
            <div className="mt-6 flex flex-1 min-h-[240px] items-center justify-center rounded-md border border-border bg-ivory text-sm text-body">
              Chưa có giao dịch đã duyệt để vẽ biểu đồ theo tháng.
            </div>
          ) : (
            <>
              <div className="mt-8 flex flex-1 flex-col justify-center">
                <div className="flex gap-3 pt-5">
                  {/* Y-axis reference labels strictly aligned to 0% / 50% / 100% */}
                  <div className="tabular flex h-56 w-14 shrink-0 flex-col justify-between text-right text-[11px] leading-none text-muted">
                    <span>{formatShortVND(chartCeiling)}</span>
                    <span>{formatShortVND(Math.round(chartCeiling / 2))}</span>
                    <span>0đ</span>
                  </div>

                  <div className="relative flex-1">
                    {/* Horizontal dashed gridlines strictly spanning h-56 */}
                    <div className="pointer-events-none absolute inset-x-0 top-0 flex h-56 flex-col justify-between">
                      <div className="border-t border-dashed border-border" />
                      <div className="border-t border-dashed border-border" />
                      <div className="border-t border-border" />
                    </div>

                    {/* Bars area (strictly h-56 so bar % matches Y-axis gridlines 1:1) */}
                    <div className="relative flex h-56 items-end justify-around gap-2 px-1">
                      {monthlySeries.map((m) => {
                        const paidPct = Math.min(
                          100,
                          (m.paid / chartCeiling) * 100,
                        );
                        const refundPct =
                          m.refunded > 0
                            ? Math.min(
                                100,
                                Math.max(
                                  2.5,
                                  (m.refunded / chartCeiling) * 100,
                                ),
                              )
                            : 0;
                        return (
                          <div
                            key={m.label}
                            className="flex h-full flex-1 items-end justify-center gap-1.5"
                          >
                            <div
                              title={`Tổng thu: ${formatVND(m.paid)} | Thực thu: ${formatVND(m.net)}`}
                              className="relative w-8 rounded-t-sm bg-navy-900 transition-colors hover:bg-navy-700"
                              style={{ height: `${Math.max(2.5, paidPct)}%` }}
                            >
                              <span className="tabular absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold text-navy-900">
                                {formatShortVND(m.paid)}
                              </span>
                            </div>
                            {m.refunded > 0 && (
                              <div
                                title={`Hoàn tiền: ${formatVND(m.refunded)}`}
                                className="relative w-5 rounded-t-sm bg-red-600 transition-colors hover:bg-red-800"
                                style={{ height: `${refundPct}%` }}
                              >
                                <span className="tabular absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-medium text-red-600">
                                  {formatShortVND(m.refunded)}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* X-axis month labels below baseline */}
                    <div className="mt-2.5 flex justify-around gap-2 px-1">
                      {monthlySeries.map((m) => (
                        <span
                          key={m.label}
                          className="tabular flex-1 text-center text-xs font-medium text-body"
                        >
                          {m.label}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {monthlyStats && (
                <div className="mt-6 grid grid-cols-3 gap-3 border-t border-border pt-4">
                  <div>
                    <p className="text-[11px] text-muted">Tháng cao nhất</p>
                    <p className="tabular mt-0.5 text-sm font-semibold text-navy-900">
                      {monthlyStats.peak.label} (
                      {formatShortVND(monthlyStats.peak.paid)})
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted">
                      Trung bình / tháng
                    </p>
                    <p className="tabular mt-0.5 text-sm font-semibold text-teal-800">
                      {formatVND(monthlyStats.avgNet)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted">Tỷ lệ hoàn tiền</p>
                    <p className="tabular mt-0.5 text-sm font-semibold text-navy-900">
                      {formatPercent(monthlyStats.refundRate)}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="card-base flex flex-col p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-heading text-lg font-semibold text-navy-900">
                Doanh thu theo danh mục
              </h2>
              <p className="tabular mt-0.5 text-xs text-body">
                Doanh thu thuần:{" "}
                <strong className="text-navy-900">
                  {formatVND(netRevenue)}
                </strong>
              </p>
            </div>
            {categoryBreakdown.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllCategories((prev) => !prev)}
                className="shrink-0 text-xs font-semibold text-teal-800 hover:underline"
              >
                {showAllCategories
                  ? "Thu gọn"
                  : `Xem tất cả (${categoryBreakdown.length})`}
              </button>
            )}
          </div>

          <div className="mt-5 flex-1 space-y-3.5">
            {visibleCategories.length === 0 ? (
              <p className="text-sm text-muted">
                Chưa có dữ liệu doanh thu theo danh mục.
              </p>
            ) : (
              visibleCategories.map((item) => (
                <div key={item.id}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span
                      title={item.name}
                      className="min-w-0 truncate font-medium text-navy-900"
                    >
                      {item.name}
                    </span>
                    <span className="tabular shrink-0 text-xs font-semibold text-navy-900">
                      {formatVND(item.value)}{" "}
                      <span className="font-normal text-muted">
                        ({item.pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-navy-100">
                    <div
                      className="h-full rounded-full bg-teal-500"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 70% Deposit Receivables by Tour */}
      {receivables && receivables.byTour.length > 0 && (
        <div className="card-base overflow-hidden">
          <div className="border-b border-border p-5">
            <h2 className="font-heading text-lg font-semibold text-navy-900">
              Công nợ chờ thu theo Tour
            </h2>
            <p className="text-xs text-body">
              Các tour có đơn đã cọc, chờ khách thanh toán phần còn lại trước
              ngày khởi hành.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
                <tr>
                  <th className="px-5 py-3">Tour</th>
                  <th className="px-5 py-3 text-right">Số đơn cọc</th>
                  <th className="px-5 py-3 text-right">Đã thu (30%)</th>
                  <th className="px-5 py-3 text-right">Còn phải thu (70%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {receivables.byTour.map((row) => (
                  <tr key={row.tourId}>
                    <td className="px-5 py-3 font-medium text-navy-900">
                      {row.tourTitle}
                    </td>
                    <td className="tabular px-5 py-3 text-right text-body">
                      {row.bookingsCount}
                    </td>
                    <td className="tabular px-5 py-3 text-right text-teal-800">
                      {formatVND(row.paidAmount)}
                    </td>
                    <td className="tabular px-5 py-3 text-right font-semibold text-gold-700">
                      {formatVND(row.remainingAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Upcoming Schedules & Occupancy Table */}
      <div className="card-base overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
          <div>
            <h2 className="font-heading text-lg font-semibold text-navy-900">
              Đợt khởi hành & Tỷ lệ lấp đầy
            </h2>
            <p className="text-xs text-body">
              Xác nhận hoàn tất sau khi đoàn kết thúc hành trình.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={scheduleSearch}
                onChange={(e) => setScheduleSearch(e.target.value)}
                placeholder="Tìm theo tên tour..."
                className="input-base h-10 w-56 pl-9"
              />
            </div>
            <Link
              to="/admin/schedules"
              className="text-sm font-medium text-navy-900 hover:underline"
            >
              Xem tất cả
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
              <tr>
                <th className="px-5 py-3">Tour</th>
                <th className="px-5 py-3">Ngày khởi hành</th>
                <th className="px-5 py-3 text-right">Số chỗ / Tỷ lệ</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-body">
                    Đang tải danh sách đợt khởi hành...
                  </td>
                </tr>
              ) : filteredSchedules.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-body">
                    {scheduleSearch.trim()
                      ? `Không tìm thấy đợt khởi hành nào khớp "${scheduleSearch.trim()}".`
                      : "Chưa có đợt khởi hành nào trong hệ thống."}
                  </td>
                </tr>
              ) : (
                filteredSchedules.map((sch) => (
                  <tr key={sch.scheduleId}>
                    <td className="px-5 py-3.5 font-medium text-navy-900">
                      {sch.tourTitle || `Tour #${sch.tourId}`}
                    </td>
                    <td className="tabular px-5 py-3.5 text-body">
                      {formatDate(sch.startDate)} → {formatDate(sch.endDate)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span className="tabular font-medium text-navy-900">
                        {sch.bookedCount}/{sch.maxParticipants} (
                        {sch.occupancyRate.toFixed(0)}%)
                      </span>
                      <div className="ml-auto mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-navy-100">
                        <div
                          className="h-full rounded-full bg-navy-900"
                          style={{
                            width: `${Math.min(100, sch.occupancyRate)}%`,
                          }}
                        />
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge config={SCHEDULE_STATUS[sch.status]} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {sch.status !== "COMPLETED" ? (
                        <button
                          type="button"
                          disabled={completingId === Number(sch.scheduleId)}
                          onClick={() => setConfirmSchedule(sch)}
                          className="btn-outline h-9 px-3 text-xs"
                        >
                          {completingId === Number(sch.scheduleId)
                            ? "Đang xử lý..."
                            : "Hoàn thành chuyến"}
                        </button>
                      ) : (
                        <span className="text-xs text-muted">Đã hoàn tất</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={!!confirmSchedule}
        onClose={() => setConfirmSchedule(null)}
        onConfirm={handleConfirmCompleteSchedule}
        variant="primary"
        loading={
          confirmSchedule !== null &&
          completingId === Number(confirmSchedule.scheduleId)
        }
        title="Xác nhận hoàn thành chuyến đi"
        confirmLabel="Xác nhận hoàn thành"
        description={
          confirmSchedule ? (
            <>
              Bạn chắc chắn muốn đánh dấu hoàn thành đợt khởi hành{" "}
              <strong>
                {confirmSchedule.tourTitle || `Tour #${confirmSchedule.tourId}`}
              </strong>{" "}
              (
              <span className="tabular">
                {formatDate(confirmSchedule.startDate)} →{" "}
                {formatDate(confirmSchedule.endDate)}
              </span>
              )? Toàn bộ đơn đã thanh toán đủ sẽ chuyển sang{" "}
              <strong>Hoàn thành</strong> và mở quyền đánh giá cho khách hàng.
            </>
          ) : null
        }
      />
    </div>
  );
};
