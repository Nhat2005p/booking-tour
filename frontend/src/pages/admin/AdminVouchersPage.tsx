import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Info,
  Pencil,
  Plus,
  PowerOff,
  TicketPercent,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ConfirmModal } from '../../components/ConfirmModal';
import { DateInput } from '../../components/DateInput';
import { Pagination } from '../../components/Pagination';
import { SelectDropdown } from '../../components/SelectDropdown';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import { formatDate, formatVND, toIsoDateInput } from '../../lib/format';
import { VOUCHER_STATUS } from '../../lib/status';
import { vouchersService } from '../../services/commerce.service';
import type { Voucher, VoucherDiscountType, VoucherStatus } from '../../types';

export const AdminVouchersPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: editId } = useParams<{ id?: string }>();
  const isCreateMode = location.pathname.endsWith('/new');
  const isEditMode = Boolean(editId);
  const isFormPage = isCreateMode || isEditMode;

  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<VoucherStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editing, setEditing] = useState<Voucher | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formNotFound, setFormNotFound] = useState(false);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<VoucherDiscountType>('PERCENT');
  const [discountValue, setDiscountValue] = useState('10');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('1000000');
  const [minOrderAmount, setMinOrderAmount] = useState('3000000');
  const [usageLimit, setUsageLimit] = useState('50');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [voucherStatus, setVoucherStatus] = useState<VoucherStatus>('ACTIVE');
  const [saving, setSaving] = useState(false);

  const [deactivateTarget, setDeactivateTarget] = useState<Voucher | null>(null);
  const [deactivating, setDeactivating] = useState(false);
  const loadedEditIdRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await vouchersService.listAdmin({ page, limit: 10, status: statusFilter });
      setVouchers(res.data);
      setTotalPages(res.meta.totalPages || 1);
    } catch (err) {
      setNotice({
        type: 'error',
        text: getErrorMessage(err, 'Không thể tải danh sách mã giảm giá.'),
      });
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const populateForm = useCallback((v: Voucher) => {
    loadedEditIdRef.current = String(v.id);
    setEditing(v);
    setFormNotFound(false);
    setCode(v.code);
    setDiscountType(v.discountType);
    setDiscountValue(String(Number(v.discountValue)));
    setMaxDiscountAmount(
      v.maxDiscountAmount !== null && v.maxDiscountAmount !== undefined
        ? String(Number(v.maxDiscountAmount))
        : '',
    );
    setMinOrderAmount(String(Number(v.minOrderAmount || 0)));
    setUsageLimit(String(v.usageLimit));
    setStartAt(toIsoDateInput(v.startAt));
    setEndAt(toIsoDateInput(v.endAt));
    setVoucherStatus(v.status);
  }, []);

  useEffect(() => {
    if (!isFormPage) {
      loadedEditIdRef.current = null;
      setFormNotFound(false);
    }
  }, [isFormPage]);

  useEffect(() => {
    if (isCreateMode) {
      loadedEditIdRef.current = null;
      setEditing(null);
      setFormNotFound(false);
      setCode('');
      setDiscountType('PERCENT');
      setDiscountValue('10');
      setMaxDiscountAmount('1000000');
      setMinOrderAmount('3000000');
      setUsageLimit('50');
      setStartAt('');
      setEndAt('');
      setVoucherStatus('ACTIVE');
      setNotice(null);
    }
  }, [isCreateMode]);

  useEffect(() => {
    if (!isEditMode || !editId) return;
    if (loadedEditIdRef.current === editId) return;

    const targetId = Number(editId);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      setEditing(null);
      setFormNotFound(true);
      setFormLoading(false);
      return;
    }

    const localMatch = vouchers.find((v) => Number(v.id) === targetId);
    if (localMatch) {
      populateForm(localMatch);
      return;
    }

    let cancelled = false;
    setFormLoading(true);
    setFormNotFound(false);
    setNotice(null);

    vouchersService
      .listAdmin({ page: 1, limit: 100 })
      .then((res) => {
        if (cancelled) return;
        const found = res.data.find((v) => Number(v.id) === targetId);
        if (found) {
          populateForm(found);
        } else {
          setEditing(null);
          setFormNotFound(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setEditing(null);
          setFormNotFound(true);
          setNotice({ type: 'error', text: getErrorMessage(err) });
        }
      })
      .finally(() => {
        if (!cancelled) setFormLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isEditMode, editId, vouchers, populateForm]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    const parsedValue = Number(discountValue);
    if (discountType === 'PERCENT' && (Number.isNaN(parsedValue) || parsedValue <= 0 || parsedValue > 100)) {
      setNotice({
        type: 'error',
        text: 'Mức giảm theo phần trăm phải nằm trong khoảng từ 1% đến 100%.',
      });
      return;
    }

    const parsedUsageLimit = Number(usageLimit);
    if (editing && parsedUsageLimit < editing.usedCount) {
      setNotice({
        type: 'error',
        text: `Giới hạn lượt dùng không được nhỏ hơn số lượt đã sử dụng (${editing.usedCount}).`,
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: parsedValue,
        maxDiscountAmount:
          discountType === 'PERCENT' && maxDiscountAmount.trim() !== ''
            ? Number(maxDiscountAmount)
            : null,
        minOrderAmount: Number(minOrderAmount || 0),
        usageLimit: parsedUsageLimit,
        startAt: `${startAt}T00:00:00.000Z`,
        endAt: `${endAt}T23:59:59.000Z`,
        status: isEditMode ? voucherStatus : ('ACTIVE' as VoucherStatus),
      };

      if (editing) {
        await vouchersService.update(Number(editing.id), payload);
        setNotice({ type: 'success', text: `Đã cập nhật mã giảm giá ${payload.code} thành công.` });
      } else {
        await vouchersService.create(payload);
        setNotice({ type: 'success', text: 'Đã tạo mã giảm giá mới thành công.' });
      }
      await load();
      navigate('/admin/vouchers');
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    setNotice(null);
    try {
      await vouchersService.deactivate(Number(deactivateTarget.id));
      setNotice({ type: 'success', text: `Đã vô hiệu hóa mã ${deactivateTarget.code}.` });
      setDeactivateTarget(null);
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
      setDeactivateTarget(null);
    } finally {
      setDeactivating(false);
    }
  };

  if (isFormPage) {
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
            <h1 className="font-heading text-2xl font-bold text-navy-900">
              {isEditMode ? `Chỉnh sửa mã giảm giá${editing ? ` — ${editing.code}` : ''}` : 'Tạo mã giảm giá mới'}
            </h1>
            <p className="mt-1 text-sm text-body">
              {isEditMode
                ? 'Cập nhật mức ưu đãi, giới hạn lượt dùng, thời gian hiệu lực hoặc trạng thái áp dụng.'
                : 'Thiết lập mã ưu đãi theo phần trăm hoặc số tiền cố định, giới hạn lượt dùng và thời gian hiệu lực.'}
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
          {formLoading ? (
            <p className="py-10 text-center text-sm text-body">Đang tải thông tin mã giảm giá...</p>
          ) : isEditMode && formNotFound ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <AlertTriangle className="h-10 w-10 text-amber-600" />
              <h2 className="font-heading text-lg font-semibold text-navy-900">
                Không tìm thấy mã giảm giá #{editId}
              </h2>
              <p className="max-w-md text-sm text-body">
                Mã giảm giá này không tồn tại hoặc đã bị xóa khỏi hệ thống.
              </p>
              <button
                type="button"
                onClick={() => navigate('/admin/vouchers')}
                className="btn-primary mt-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Quay lại danh sách Mã giảm giá
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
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
                    onChange={(val) => {
                      const nextType = val as VoucherDiscountType;
                      setDiscountType(nextType);
                      if (nextType === 'FIXED') {
                        setMaxDiscountAmount('');
                      } else if (Number(discountValue) > 100) {
                        setDiscountValue('100');
                      }
                    }}
                    options={[
                      { value: 'PERCENT', label: 'Theo phần trăm (%)' },
                      { value: 'FIXED', label: 'Số tiền cố định (VNĐ)' },
                    ]}
                    ariaLabel="Loại giảm giá"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    {discountType === 'PERCENT' ? 'Giá trị giảm (% — tối đa 100%)' : 'Giá trị giảm (VNĐ)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={discountType === 'PERCENT' ? 100 : undefined}
                    value={discountValue}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (discountType === 'PERCENT' && raw !== '' && Number(raw) > 100) {
                        setDiscountValue('100');
                        return;
                      }
                      setDiscountValue(raw);
                    }}
                    className="input-base tabular"
                  />
                </div>
                {discountType === 'PERCENT' && (
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-navy-900">
                      Giảm tối đa (VNĐ, tùy chọn)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={maxDiscountAmount}
                      onChange={(e) => setMaxDiscountAmount(e.target.value)}
                      placeholder="Để trống nếu không giới hạn mức giảm tối đa"
                      className="input-base tabular"
                    />
                  </div>
                )}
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
                    {editing ? ` (đã dùng: ${editing.usedCount})` : ''}
                  </label>
                  <input
                    type="number"
                    required
                    min={editing ? Math.max(1, editing.usedCount) : 1}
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
                {isEditMode && (
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium text-navy-900">Trạng thái</label>
                    <SelectDropdown
                      value={voucherStatus}
                      onChange={(val) => setVoucherStatus(val as VoucherStatus)}
                      options={[
                        { value: 'ACTIVE', label: 'Đang áp dụng' },
                        { value: 'INACTIVE', label: 'Ngừng áp dụng' },
                      ]}
                      direction="up"
                      ariaLabel="Trạng thái voucher"
                    />
                  </div>
                )}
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
                  {saving ? 'Đang lưu...' : isEditMode ? 'Lưu thay đổi' : 'Tạo mã giảm giá'}
                </button>
              </div>
            </form>
          )}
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
              ) : vouchers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-body">
                      <TicketPercent className="h-8 w-8 text-muted" />
                      <p className="font-medium text-navy-900">Chưa có mã giảm giá nào</p>
                      <p className="text-xs text-muted">
                        {statusFilter
                          ? 'Không có mã giảm giá phù hợp với trạng thái đang chọn.'
                          : 'Nhấn "Tạo mã giảm giá" để thêm chương trình ưu đãi mới.'}
                      </p>
                    </div>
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
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/vouchers/${v.id}/edit`)}
                          className="btn-outline h-8 px-2.5 text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Sửa
                        </button>
                        {v.status === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => setDeactivateTarget(v)}
                            className="btn-danger-outline h-8 px-2.5 text-xs"
                          >
                            <PowerOff className="h-3.5 w-3.5" />
                            Ngừng
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      <ConfirmModal
        open={Boolean(deactivateTarget)}
        title="Ngừng áp dụng mã giảm giá"
        description={
          deactivateTarget ? (
            <span>
              Bạn có chắc chắn muốn vô hiệu hóa mã giảm giá{' '}
              <strong className="font-mono">{deactivateTarget.code}</strong>? Khách hàng sẽ không
              thể sử dụng mã này cho các đơn đặt tour mới.
            </span>
          ) : null
        }
        confirmLabel="Ngừng áp dụng"
        variant="danger"
        loading={deactivating}
        onConfirm={handleConfirmDeactivate}
        onClose={() => setDeactivateTarget(null)}
      />
    </div>
  );
};

