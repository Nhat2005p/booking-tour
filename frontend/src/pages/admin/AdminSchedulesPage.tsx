import { ArrowLeft, CheckCircle2, Download, FileSpreadsheet, Info, Pencil, Plus, Trash2, Users } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { DateInput } from '../../components/DateInput';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { SelectDropdown } from '../../components/SelectDropdown';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import { formatDate, formatVND, toIsoDateInput } from '../../lib/format';
import { BOOKING_STATUS, SCHEDULE_STATUS } from '../../lib/status';
import { schedulesService, toursService } from '../../services/tours-schedules.service';
import type {
  PassengerType,
  SchedulePassengerManifest,
  Tour,
  TourSchedule,
  TourScheduleStatus,
} from '../../types';

const PASSENGER_TYPE_LABEL: Record<PassengerType, string> = {
  ADULT: 'Người lớn',
  CHILD: 'Trẻ em',
  INFANT: 'Em bé',
};

export const AdminSchedulesPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: editId } = useParams<{ id?: string }>();
  const isCreateMode = location.pathname.endsWith('/new');
  const isEditMode = Boolean(editId);
  const isFormPage = isCreateMode || isEditMode;

  const [schedules, setSchedules] = useState<TourSchedule[]>([]);
  const [tours, setTours] = useState<Tour[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<TourScheduleStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editing, setEditing] = useState<TourSchedule | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [tourId, setTourId] = useState<number>(1);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [price, setPrice] = useState('4500000');
  const [childPrice, setChildPrice] = useState('');
  const [infantPrice, setInfantPrice] = useState('');
  const [maxParticipants, setMaxParticipants] = useState('20');
  const [status, setStatus] = useState<TourScheduleStatus>('OPEN');
  const [saving, setSaving] = useState(false);

  // Passenger manifest modal
  const [manifestOpen, setManifestOpen] = useState(false);
  const [manifestLoading, setManifestLoading] = useState(false);
  const [manifest, setManifest] = useState<SchedulePassengerManifest | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'xlsx' | 'pdf' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, tRes] = await Promise.all([
        schedulesService.listAdmin({ page, limit: 10, status: statusFilter }),
        toursService.listAdmin({ page: 1, limit: 100 }),
      ]);
      setSchedules(sRes.data);
      setTotalPages(sRes.meta.totalPages || 1);
      setTours(tRes.data);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const toDateInput = (iso?: string) => toIsoDateInput(iso);

  const populateForm = useCallback((sch: TourSchedule) => {
    setEditing(sch);
    setTourId(Number(sch.tourId));
    setStartDate(toDateInput(sch.startDate));
    setEndDate(toDateInput(sch.endDate));
    setPrice(String(Number(sch.price)));
    setChildPrice(
      sch.childPrice !== null && sch.childPrice !== undefined ? String(Number(sch.childPrice)) : '',
    );
    setInfantPrice(
      sch.infantPrice !== null && sch.infantPrice !== undefined
        ? String(Number(sch.infantPrice))
        : '',
    );
    setMaxParticipants(String(sch.maxParticipants));
    setStatus(sch.status);
  }, []);

  useEffect(() => {
    if (isCreateMode) {
      setEditing(null);
      setTourId(Number(tours[0]?.id ?? 1));
      setStartDate('');
      setEndDate('');
      setPrice('4500000');
      setChildPrice('');
      setInfantPrice('');
      setMaxParticipants('20');
      setStatus('OPEN');
      setNotice(null);
      return;
    }

    if (isEditMode && editId) {
      const targetId = Number(editId);
      const localMatch = schedules.find((s) => Number(s.id) === targetId);
      if (localMatch) {
        populateForm(localMatch);
        return;
      }
      setFormLoading(true);
      schedulesService
        .listAdmin({ page: 1, limit: 100 })
        .then((res) => {
          const found = res.data.find((s) => Number(s.id) === targetId);
          if (found) {
            populateForm(found);
          } else {
            setNotice({ type: 'error', text: `Không tìm thấy đợt khởi hành #${targetId}.` });
          }
        })
        .catch((err) => setNotice({ type: 'error', text: getErrorMessage(err) }))
        .finally(() => setFormLoading(false));
    }
  }, [isCreateMode, isEditMode, editId, tours, schedules, populateForm]);

  const openCreate = () => {
    navigate('/admin/schedules/new');
  };

  const openEdit = (sch: TourSchedule) => {
    navigate(`/admin/schedules/${sch.id}/edit`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const startIso = `${startDate}T07:00:00.000Z`;
      const endIso = `${endDate}T18:00:00.000Z`;
      const parsedChildPrice = childPrice.trim() !== '' ? Number(childPrice) : null;
      const parsedInfantPrice = infantPrice.trim() !== '' ? Number(infantPrice) : null;
      if (editing) {
        await schedulesService.update(Number(editing.id), {
          startDate: startIso,
          endDate: endIso,
          price: Number(price),
          childPrice: parsedChildPrice,
          infantPrice: parsedInfantPrice,
          maxParticipants: Number(maxParticipants),
          status,
        });
        setNotice({ type: 'success', text: 'Đã cập nhật đợt khởi hành.' });
      } else {
        await schedulesService.create({
          tourId: Number(tourId),
          startDate: startIso,
          endDate: endIso,
          price: Number(price),
          childPrice: parsedChildPrice,
          infantPrice: parsedInfantPrice,
          maxParticipants: Number(maxParticipants),
          status,
        });
        setNotice({ type: 'success', text: 'Đã tạo đợt khởi hành mới.' });
      }
      await load();
      navigate('/admin/schedules');
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (id: number) => {
    setNotice(null);
    try {
      const res = await schedulesService.complete(id);
      setNotice({
        type: 'success',
        text: `Đã hoàn thành chuyến #${id} (${res.completedBookingsCount} đơn chuyển sang Hoàn thành).`,
      });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    }
  };

  const handleDelete = async (id: number) => {
    setNotice(null);
    try {
      await schedulesService.remove(id);
      setNotice({ type: 'success', text: `Đã xóa đợt khởi hành #${id}.` });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    }
  };

  const openManifest = async (scheduleId: number) => {
    setManifestOpen(true);
    setManifestLoading(true);
    setManifest(null);
    try {
      const data = await schedulesService.getPassengersManifest(scheduleId);
      setManifest(data);
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
      setManifestOpen(false);
    } finally {
      setManifestLoading(false);
    }
  };

  const handleExportManifest = async (format: 'xlsx' | 'pdf') => {
    if (!manifest) return;
    setExportingFormat(format);
    try {
      await schedulesService.exportPassengersManifest(Number(manifest.schedule.id), format);
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setExportingFormat(null);
    }
  };

  if (isFormPage) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => navigate('/admin/schedules')}
              className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-teal-800 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Quay lại danh sách Đợt khởi hành
            </button>
            <h1 className="font-heading text-2xl font-bold text-navy-900">
              {isEditMode ? 'Chỉnh sửa đợt khởi hành' : 'Thêm đợt khởi hành mới'}
            </h1>
            <p className="mt-1 text-sm text-body">
              {isEditMode
                ? `Cập nhật lịch khởi hành, mức giá theo độ tuổi và số chỗ mở bán${editing?.tour?.title ? ` — ${editing.tour.title}` : ''}.`
                : 'Chọn Tour, thiết lập ngày khởi hành, mức giá Người lớn / Trẻ em / Em bé và số chỗ tối đa.'}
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
            <p className="py-10 text-center text-sm text-body">Đang tải thông tin đợt khởi hành...</p>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              {!isEditMode && (
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Chọn Tour</label>
                  <SelectDropdown
                    value={String(tourId)}
                    onChange={(val) => setTourId(Number(val))}
                    options={tours.map((t) => ({ value: String(t.id), label: t.title }))}
                    placeholder="Chọn Tour..."
                    ariaLabel="Chọn Tour"
                  />
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Ngày khởi hành</label>
                  <DateInput
                    required
                    value={startDate}
                    onChange={setStartDate}
                    ariaLabel="Ngày khởi hành"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Ngày kết thúc</label>
                  <DateInput
                    required
                    value={endDate}
                    onChange={setEndDate}
                    minDate={startDate || undefined}
                    ariaLabel="Ngày kết thúc"
                    align="right"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Giá Người lớn (VNĐ)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="input-base tabular"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Số chỗ tối đa</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={maxParticipants}
                    onChange={(e) => setMaxParticipants(e.target.value)}
                    className="input-base tabular"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Giá Trẻ em (tùy chọn)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={childPrice}
                    onChange={(e) => setChildPrice(e.target.value)}
                    placeholder="Mặc định 70% giá người lớn"
                    className="input-base tabular"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Giá Em bé (tùy chọn)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={infantPrice}
                    onChange={(e) => setInfantPrice(e.target.value)}
                    placeholder="Mặc định 0đ (Miễn phí)"
                    className="input-base tabular"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">Trạng thái</label>
                <SelectDropdown
                  value={status}
                  onChange={(val) => setStatus(val as TourScheduleStatus)}
                  options={[
                    { value: 'OPEN', label: 'Đang mở bán' },
                    { value: 'FULL', label: 'Hết chỗ' },
                    { value: 'CLOSED', label: 'Đã đóng' },
                    { value: 'COMPLETED', label: 'Đã hoàn thành' },
                  ]}
                  direction="up"
                  ariaLabel="Trạng thái đợt khởi hành"
                />
              </div>
              <div className="flex justify-end gap-2.5 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => navigate('/admin/schedules')}
                  className="btn-outline"
                >
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="btn-cta">
                  {saving ? 'Đang lưu...' : isEditMode ? 'Lưu thay đổi' : 'Tạo đợt khởi hành'}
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
          <h1 className="font-heading text-2xl font-bold text-navy-900">Đợt khởi hành</h1>
          <p className="mt-1 text-sm text-body">
            Quản lý lịch khởi hành, số chỗ mở bán và xác nhận hoàn thành chuyến đi.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-cta">
          <Plus className="h-4 w-4" />
          Thêm đợt khởi hành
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

      <div className="card-base flex flex-wrap gap-3 p-4">
        <SelectDropdown
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val as TourScheduleStatus | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'Trạng thái: Tất cả' },
            { value: 'OPEN', label: 'Đang mở bán' },
            { value: 'FULL', label: 'Hết chỗ' },
            { value: 'CLOSED', label: 'Đã đóng' },
            { value: 'COMPLETED', label: 'Đã hoàn thành' },
          ]}
          ariaLabel="Lọc trạng thái đợt khởi hành"
          className="w-56"
        />
      </div>

      <div className="card-base overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
              <tr>
                <th className="px-5 py-3">Tour</th>
                <th className="px-5 py-3">Ngày đi → Ngày về</th>
                <th className="px-5 py-3 text-right">Giá đợt</th>
                <th className="px-5 py-3 text-right">Đã đặt / Tối đa</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-body">
                    Đang tải đợt khởi hành...
                  </td>
                </tr>
              ) : (
                schedules.map((sch) => (
                  <tr key={sch.id}>
                    <td className="px-5 py-3.5 font-semibold text-navy-900">
                      {sch.tour?.title || `Tour #${sch.tourId}`}
                    </td>
                    <td className="tabular px-5 py-3.5 text-body">
                      {formatDate(sch.startDate)} → {formatDate(sch.endDate)}
                    </td>
                    <td className="tabular px-5 py-3.5 text-right">
                      <p className="font-semibold text-navy-900">{formatVND(sch.price)}</p>
                      <p className="text-[11px] text-muted">
                        TE:{' '}
                        {formatVND(
                          sch.effectiveChildPrice ??
                            sch.childPrice ??
                            Math.round(Number(sch.price) * 0.7),
                        )}{' '}
                        · EB:{' '}
                        {Number(sch.effectiveInfantPrice ?? sch.infantPrice ?? 0) === 0
                          ? 'Miễn phí'
                          : formatVND(sch.effectiveInfantPrice ?? sch.infantPrice ?? 0)}
                      </p>
                    </td>
                    <td className="tabular px-5 py-3.5 text-right font-medium text-navy-900">
                      {sch.bookedCount} / {sch.maxParticipants}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge config={SCHEDULE_STATUS[sch.status]} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openManifest(Number(sch.id))}
                          title="Xuất danh sách đoàn hành khách"
                          className="btn-outline h-8 px-2.5 text-xs"
                        >
                          <Users className="h-3.5 w-3.5" />
                          Đoàn
                        </button>
                        {sch.status !== 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={() => void handleComplete(Number(sch.id))}
                            className="btn-primary h-8 px-2.5 text-xs"
                          >
                            Hoàn thành
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(sch)}
                          className="btn-outline h-8 px-2.5 text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(Number(sch.id))}
                          className="btn-danger-outline h-8 px-2.5 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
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

      {/* Passenger Manifest Modal */}
      <Modal
        open={manifestOpen}
        onClose={() => setManifestOpen(false)}
        title={
          manifest
            ? `Danh sách đoàn — ${manifest.schedule.tour?.title || `Đợt #${manifest.schedule.id}`}`
            : 'Danh sách đoàn hành khách'
        }
        subtitle={
          manifest
            ? `Khởi hành ${formatDate(manifest.schedule.startDate)} → ${formatDate(manifest.schedule.endDate)} · Tổng ${manifest.totalPassengers} hành khách`
            : 'Dùng cho mua bảo hiểm du lịch và kiểm soát đoàn.'
        }
        maxWidthClass="max-w-4xl"
      >
        {manifestLoading ? (
          <p className="py-8 text-center text-sm text-body">Đang tải danh sách hành khách...</p>
        ) : !manifest ? (
          <p className="rounded-md border border-border bg-ivory p-6 text-center text-sm text-body">
            Không có dữ liệu đợt khởi hành.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => void handleExportManifest('xlsx')}
                className="btn-outline h-9 px-3 text-xs"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-teal-800" />
                {exportingFormat === 'xlsx' ? 'Đang xuất Excel...' : 'Xuất Excel (.xlsx)'}
              </button>
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => void handleExportManifest('pdf')}
                className="btn-primary h-9 px-3 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                {exportingFormat === 'pdf' ? 'Đang xuất PDF...' : 'Xuất PDF danh sách đoàn'}
              </button>
            </div>

            {manifest.passengers.length === 0 ? (
              <p className="rounded-md border border-border bg-ivory p-6 text-center text-sm text-body">
                Chưa có hành khách nào đăng ký chi tiết trong đợt khởi hành này.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-ivory font-medium text-navy-900">
                    <tr>
                      <th className="px-3 py-2.5">#</th>
                      <th className="px-3 py-2.5">Họ tên</th>
                      <th className="px-3 py-2.5">Loại khách</th>
                      <th className="px-3 py-2.5">Ngày sinh</th>
                      <th className="px-3 py-2.5">CCCD / Passport</th>
                      <th className="px-3 py-2.5">Mã đơn</th>
                      <th className="px-3 py-2.5">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {manifest.passengers.map((p, idx) => (
                      <tr key={p.passengerId}>
                        <td className="tabular px-3 py-2 text-muted">{idx + 1}</td>
                        <td className="px-3 py-2 font-medium text-navy-900">{p.fullName}</td>
                        <td className="px-3 py-2 text-body">
                          {PASSENGER_TYPE_LABEL[p.passengerType]}
                        </td>
                        <td className="tabular px-3 py-2 text-body">
                          {p.dateOfBirth ? formatDate(p.dateOfBirth) : '—'}
                        </td>
                        <td className="tabular px-3 py-2 text-body">{p.idNumber || '—'}</td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-1.5">
                            <span className="tabular font-semibold text-navy-900">
                              {p.bookingCode}
                            </span>
                            <StatusBadge config={BOOKING_STATUS[p.bookingStatus]} />
                          </div>
                        </td>
                        <td className="px-3 py-2 text-body">{p.specialNote || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

