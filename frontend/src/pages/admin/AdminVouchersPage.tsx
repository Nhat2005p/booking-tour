import { ArrowLeft, CheckCircle2, Info, Plus, PowerOff } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { DateInput } from '../../components/DateInput';
import { useLocation, useNavigate } from 'react-router-dom';
import { Pagination } from '../../components/Pagination';
import { SelectDropdown } from '../../components/SelectDropdown';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import { formatDate, formatVND } from '../../lib/format';
import { VOUCHER_STATUS } from '../../lib/status';
import { vouchersService } from '../../services/commerce.service';
import type { Voucher, VoucherDiscountType, VoucherStatus } from '../../types';

export const AdminVouchersPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isCreateMode = location.pathname.endsWith('/new');

  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<VoucherStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<VoucherDiscountType>('PERCENT');
  const [discountValue, setDiscountValue] = useState('10');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('1000000');
  const [minOrderAmount, setMinOrderAmount] = useState('3000000');
  const [usageLimit, setUsageLimit] = useState('50');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await vouchersService.listAdmin({ page, limit: 10, status: statusFilter });
      setVouchers(res.data);
      setTotalPages(res.meta.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (isCreateMode) {
      setCode('');
      setDiscountType('PERCENT');
      setDiscountValue('10');
      setMaxDiscountAmount('1000000');
      setMinOrderAmount('3000000');
      setUsageLimit('50');
      setStartAt('');
      setEndAt('');
      setNotice(null);
    }
  }, [isCreateMode]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await vouchersService.create({
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: Number(discountValue),
        maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
        minOrderAmount: Number(minOrderAmount || 0),
        usageLimit: Number(usageLimit),
        startAt: `${startAt}T00:00:00.000Z`,
        endAt: `${endAt}T23:59:59.000Z`,
        status: 'ACTIVE',
      });
      setNotice({ type: 'success', text: 'Đã tạo mã giảm giá mới thành công.' });
      await load();
      navigate('/admin/vouchers');
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (v: Voucher) => {
    setNotice(null);
    try {
      await vouchersService.deactivate(Number(v.id));
      setNotice({ type: 'success', text: `Đã vô hiệu hóa mã ${v.code}.` });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    }
  };

  if (isCreateMode) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => navigate('/admin/vouchers')}
              className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-teal-800 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Quay lại danh sách Mã giảm giá
            </button>
            <h1 className="font-heading text-2xl font-bold text-navy-900">Tạo mã giảm giá mới</h1>
            <p className="mt-1 text-sm text-body">
              Thiết lập mã ưu đãi theo phần trăm hoặc số tiền cố định, giới hạn lượt dùng và thời gian hiệu lực.
            </p>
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

        <div className="card-base max-w-3xl p-6">
          <form onSubmit={handleCreate} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">Mã code</label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="SUMMER2027"
                  className="input-base uppercase"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">Loại giảm</label>
                <SelectDropdown
                  value={discountType}
                  onChange={(val) => setDiscountType(val as VoucherDiscountType)}
                  options={[
                    { value: 'PERCENT', label: 'Theo phần trăm (%)' },
                    { value: 'FIXED', label: 'Số tiền cố định (VNĐ)' },
                  ]}
                  ariaLabel="Loại giảm giá"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">Giá trị giảm</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="input-base tabular"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Giảm tối đa (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxDiscountAmount}
                  onChange={(e) => setMaxDiscountAmount(e.target.value)}
                  className="input-base tabular"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Đơn tối thiểu (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(e.target.value)}
                  className="input-base tabular"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Giới hạn lượt dùng
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                  className="input-base tabular"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">Ngày bắt đầu</label>
                <DateInput
                  required
                  value={startAt}
                  onChange={setStartAt}
                  direction="up"
                  ariaLabel="Ngày bắt đầu"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">Ngày kết thúc</label>
                <DateInput
                  required
                  value={endAt}
                  onChange={setEndAt}
                  minDate={startAt || undefined}
                  align="right"
                  direction="up"
                  ariaLabel="Ngày kết thúc"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => navigate('/admin/vouchers')}
                className="btn-outline"
              >
                Hủy
              </button>
              <button type="submit" disabled={saving} className="btn-cta">
                {saving ? 'Đang tạo...' : 'Tạo mã giảm giá'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-navy-900">Mã giảm giá (Voucher)</h1>
          <p className="mt-1 text-sm text-body">
            Tạo chương trình ưu đãi theo phần trăm hoặc số tiền cố định.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/admin/vouchers/new')}
          className="btn-cta"
        >
          <Plus className="h-4 w-4" />
          Tạo mã giảm giá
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
            setStatusFilter(val as VoucherStatus | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'Trạng thái: Tất cả' },
            { value: 'ACTIVE', label: 'Đang áp dụng' },
            { value: 'INACTIVE', label: 'Ngừng áp dụng' },
          ]}
          ariaLabel="Lọc trạng thái voucher"
          className="w-56"
        />
      </div>

      <div className="card-base overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
              <tr>
                <th className="px-5 py-3">Mã Voucher</th>
                <th className="px-5 py-3">Mức giảm</th>
                <th className="px-5 py-3 text-right">Đơn tối thiểu</th>
                <th className="px-5 py-3 text-right">Lượt dùng</th>
                <th className="px-5 py-3">Hiệu lực</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-body">
                    Đang tải mã giảm giá...
                  </td>
                </tr>
              ) : (
                vouchers.map((v) => (
                  <tr key={v.id}>
                    <td className="px-5 py-3.5 font-mono text-sm font-semibold text-navy-900">
                      {v.code}
                    </td>
                    <td className="tabular px-5 py-3.5 font-medium text-teal-800">
                      {v.discountType === 'PERCENT'
                        ? `Giảm ${Number(v.discountValue)}%${v.maxDiscountAmount ? ` (tối đa ${formatVND(v.maxDiscountAmount)})` : ''}`
                        : `Giảm ${formatVND(v.discountValue)}`}
                    </td>
                    <td className="tabular px-5 py-3.5 text-right text-body">
                      {formatVND(v.minOrderAmount)}
                    </td>
                    <td className="tabular px-5 py-3.5 text-right font-medium text-navy-900">
                      {v.usedCount} / {v.usageLimit}
                    </td>
                    <td className="tabular px-5 py-3.5 text-xs text-body">
                      {formatDate(v.startAt)} → {formatDate(v.endAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge config={VOUCHER_STATUS[v.status]} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {v.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => void handleDeactivate(v)}
                          className="btn-danger-outline h-8 px-3 text-xs"
                        >
                          <PowerOff className="h-3.5 w-3.5" />
                          Ngừng áp dụng
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
    </div>
  );
};

