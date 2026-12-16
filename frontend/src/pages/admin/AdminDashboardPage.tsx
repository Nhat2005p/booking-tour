import { ArrowRight, Calendar, CheckCircle2, Info, Search } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { NotificationBell } from '../../components/NotificationBell';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import { formatDate, formatVND } from '../../lib/format';
import { SCHEDULE_STATUS } from '../../lib/status';
import { analyticsService, bookingsService } from '../../services/commerce.service';
import { schedulesService } from '../../services/tours-schedules.service';
import type {
  DepositReceivablesResponse,
  OccupancyAnalyticsResponse,
  RevenueAnalyticsResponse,
} from '../../types';

export const AdminDashboardPage: React.FC = () => {
  const [revenue, setRevenue] = useState<RevenueAnalyticsResponse | null>(null);
  const [receivables, setReceivables] = useState<DepositReceivablesResponse | null>(null);
  const [occupancy, setOccupancy] = useState<OccupancyAnalyticsResponse | null>(null);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [completingId, setCompletingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [revRes, depRes, occRes, bookingsRes] = await Promise.all([
        analyticsService.getRevenue({
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        analyticsService.getDepositReceivables(),
        analyticsService.getOccupancy(),
        bookingsService.listAdmin({ page: 1, limit: 100 }),
      ]);
      setRevenue(revRes);
      setReceivables(depRes);
      setOccupancy(occRes);
      const pendingCount = bookingsRes.data.reduce(
        (sum, b) => sum + (b.payments || []).filter((p) => p.status === 'PENDING').length,
        0,
      );
      setPendingPaymentsCount(pendingCount);
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const monthlySeries = useMemo(() => {
    return (revenue?.byMonth || []).slice(-6).map((item) => {
      const [year, month] = item.month.split('-');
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
    const total = list.reduce((sum, item) => sum + Math.max(0, Number(item.netRevenue || 0)), 0);
    return list.map((item) => {
      const value = Number(item.netRevenue || 0);
      const pct = total > 0 ? Math.round((Math.max(0, value) / total) * 100) : 0;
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
    return list.filter((s) => (s.tourTitle || '').toLowerCase().includes(q)).slice(0, 10);
  }, [occupancy, scheduleSearch]);

  const handleCompleteSchedule = async (scheduleId: number) => {
    setCompletingId(scheduleId);
    setNotice(null);
    try {
      const res = await schedulesService.complete(scheduleId);
      setNotice({
        type: 'success',
        text: `Đã xác nhận hoàn thành đợt khởi hành #${res.scheduleId} (${res.completedBookingsCount} đơn chuyển sang Hoàn thành).`,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setCompletingId(null);
    }
  };

  const maxMonthlyVal = Math.max(
    1,
    ...monthlySeries.map((m) => Math.max(m.paid, m.refunded)),
  );

  const netRevenue = revenue?.summary.netRevenue ?? 0;
  const grossPaid = revenue?.summary.grossPaid ?? 0;
  const totalRefunded = revenue?.summary.totalRefunded ?? 0;
  const depositDebt70 = receivables?.summary.totalRemainingAmount ?? 0;
  const depositedCount = receivables?.summary.depositedBookingsCount ?? 0;
  const occupancyRate = occupancy?.summary.overallOccupancyRate ?? 0;
  const totalBooked = occupancy?.summary.totalBooked ?? 0;
  const totalCapacity = occupancy?.summary.totalCapacity ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-navy-900">Tổng quan & Thống kê</h1>
          <p className="mt-1 text-sm text-body">
            Theo dõi doanh thu thực thu, công nợ chờ thu và tỷ lệ lấp đầy các đợt khởi hành.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-md border border-border bg-white px-2.5 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-teal-800" />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="Từ ngày"
              className="bg-transparent text-navy-900 focus:outline-none"
            />
            <span className="text-muted">→</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="Đến ngày"
              className="bg-transparent text-navy-900 focus:outline-none"
            />
          </div>
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className="btn-outline h-9 px-3 text-xs"
            >
              Xóa lọc
            </button>
          )}
          <NotificationBell />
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

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-base p-5">
          <p className="text-xs font-medium text-body">Doanh thu thực thu (Thu − Hoàn)</p>
          <p className="tabular mt-2 font-heading text-2xl font-bold text-navy-900">
            {loading ? '...' : formatVND(netRevenue)}
          </p>
          <p className="tabular mt-2 text-xs text-teal-800">
            Thu: {formatVND(grossPaid)} · Hoàn: {formatVND(totalRefunded)}
          </p>
        </div>

        <div className="card-base p-5">
          <p className="text-xs font-medium text-body">Công nợ còn lại chờ thu</p>
          <p className="tabular mt-2 font-heading text-2xl font-bold text-navy-900">
            {loading ? '...' : formatVND(depositDebt70)}
          </p>
          <p className="tabular mt-2 text-xs text-body">
            {depositedCount} đơn đang ở trạng thái Đã cọc 30%
          </p>
        </div>

        <div className="card-base p-5">
          <p className="text-xs font-medium text-body">Tỷ lệ lấp đầy trung bình</p>
          <p className="tabular mt-2 font-heading text-2xl font-bold text-navy-900">
            {loading ? '...' : `${occupancyRate.toFixed(1)}%`}
          </p>
          <p className="tabular mt-1 text-xs text-muted">
            {totalBooked}/{totalCapacity} chỗ đã đặt
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-navy-100">
            <div
              className="h-full rounded-full bg-navy-900"
              style={{ width: `${Math.min(100, occupancyRate)}%` }}
            />
          </div>
        </div>

        <div className="card-base border-gold-500 bg-gold-100 p-5">
          <p className="text-xs font-medium text-gold-700">Giao dịch chờ duyệt thanh toán</p>
          <p className="tabular mt-2 font-heading text-2xl font-bold text-navy-900">
            {loading ? '...' : `${pendingPaymentsCount} giao dịch`}
          </p>
          <Link
            to="/admin/payments"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-navy-900 hover:underline"
          >
            Xử lý ngay
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* 2-Column Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card-base p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-lg font-semibold text-navy-900">
              Doanh thu thực thu theo tháng
            </h2>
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
            <div className="mt-6 flex h-56 items-center justify-center rounded-md border border-border bg-ivory text-sm text-body">
              Chưa có giao dịch đã duyệt để vẽ biểu đồ theo tháng.
            </div>
          ) : (
            <div className="mt-6 flex h-60 items-end justify-around gap-4 border-b border-border pb-4 pt-6">
              {monthlySeries.map((m) => (
                <div key={m.label} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-44 w-full max-w-[72px] items-end justify-center gap-1.5">
                    <div
                      title={`Tổng thu: ${formatVND(m.paid)} | Thực thu: ${formatVND(m.net)}`}
                      className="w-6 rounded-t-sm bg-navy-900 transition-all"
                      style={{ height: `${Math.max(4, Math.round((m.paid / maxMonthlyVal) * 100))}%` }}
                    />
                    <div
                      title={`Hoàn tiền: ${formatVND(m.refunded)}`}
                      className="w-4 rounded-t-sm bg-red-600 transition-all"
                      style={{
                        height: `${m.refunded > 0 ? Math.max(4, Math.round((m.refunded / maxMonthlyVal) * 100)) : 0}%`,
                      }}
                    />
                  </div>
                  <span className="tabular text-xs font-medium text-body">{m.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-base p-6 lg:col-span-4">
          <h2 className="font-heading text-lg font-semibold text-navy-900">
            Doanh thu theo danh mục
          </h2>
          <p className="tabular mt-1 text-xs text-body">
            Tổng thực thu: <strong className="text-navy-900">{formatVND(netRevenue)}</strong>
          </p>

          <div className="mt-6 space-y-4">
            {categoryBreakdown.length === 0 ? (
              <p className="text-sm text-muted">Chưa có dữ liệu doanh thu theo danh mục.</p>
            ) : (
              categoryBreakdown.map((item) => (
                <div key={item.id}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-medium text-navy-900">{item.name}</span>
                    <span className="tabular text-xs font-semibold text-navy-900">
                      {formatVND(item.value)} · {item.pct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-navy-100">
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
              Danh sách các tour có đơn đã đặt cọc và còn phần thanh toán còn lại trước ngày khởi
              hành.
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
                    <td className="px-5 py-3 font-medium text-navy-900">{row.tourTitle}</td>
                    <td className="tabular px-5 py-3 text-right text-body">{row.bookingsCount}</td>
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
            <Link to="/admin/schedules" className="text-sm font-medium text-navy-900 hover:underline">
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
              {filteredSchedules.map((sch) => (
                <tr key={sch.scheduleId}>
                  <td className="px-5 py-3.5 font-medium text-navy-900">
                    {sch.tourTitle || `Tour #${sch.tourId}`}
                  </td>
                  <td className="tabular px-5 py-3.5 text-body">
                    {formatDate(sch.startDate)} → {formatDate(sch.endDate)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="tabular font-medium text-navy-900">
                      {sch.bookedCount}/{sch.maxParticipants} ({sch.occupancyRate.toFixed(0)}%)
                    </span>
                    <div className="ml-auto mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-navy-100">
                      <div
                        className="h-full rounded-full bg-navy-900"
                        style={{ width: `${Math.min(100, sch.occupancyRate)}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge config={SCHEDULE_STATUS[sch.status]} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {sch.status !== 'COMPLETED' ? (
                      <button
                        type="button"
                        disabled={completingId === Number(sch.scheduleId)}
                        onClick={() => void handleCompleteSchedule(Number(sch.scheduleId))}
                        className="btn-outline h-9 px-3 text-xs"
                      >
                        {completingId === Number(sch.scheduleId)
                          ? 'Đang xử lý...'
                          : 'Xác nhận hoàn thành chuyến'}
                      </button>
                    ) : (
                      <span className="text-xs text-muted">Đã hoàn tất</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

