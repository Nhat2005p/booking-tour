import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ConfirmModal } from '../../components/ConfirmModal';
import { DateInput } from '../../components/DateInput';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { SelectDropdown } from '../../components/SelectDropdown';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import { formatDate, formatDuration, formatVND, toIsoDateInput } from '../../lib/format';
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

const addDaysIso = (isoDate: string, daysToAdd: number): string => {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return '';
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + daysToAdd));
  return dt.toISOString().slice(0, 10);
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
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [tourFilter, setTourFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<TourScheduleStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editing, setEditing] = useState<TourSchedule | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formNotFound, setFormNotFound] = useState(false);
  const [tourId, setTourId] = useState<number>(0);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [price, setPrice] = useState('4500000');
  const [childPrice, setChildPrice] = useState('');
  const [infantPrice, setInfantPrice] = useState('');
  const [maxParticipants, setMaxParticipants] = useState('20');
  const [status, setStatus] = useState<TourScheduleStatus>('OPEN');
  const [saving, setSaving] = useState(false);

  // Confirm modals for delete & complete
  const [deleteTarget, setDeleteTarget] = useState<TourSchedule | null>(null);
  const [completeTarget, setCompleteTarget] = useState<TourSchedule | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Passenger manifest modal
  const [manifestOpen, setManifestOpen] = useState(false);
  const [manifestLoading, setManifestLoading] = useState(false);
  const [manifest, setManifest] = useState<SchedulePassengerManifest | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'xlsx' | 'pdf' | null>(null);

  const loadedEditIdRef = useRef<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, tRes] = await Promise.all([
        schedulesService.listAdmin({
          page,
          limit: 10,
          status: statusFilter,
          tourId: tourFilter ? Number(tourFilter) : undefined,
          search: debouncedSearch || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        toursService.listAdmin({ page: 1, limit: 100 }),
      ]);
      setSchedules(sRes.data);
      setTotalPages(sRes.meta.totalPages || 1);
      setTours(tRes.data);
    } catch (err) {
      setNotice({
        type: 'error',
        text: getErrorMessage(err, 'Không thể tải danh sách đợt khởi hành.'),
      });
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, tourFilter, debouncedSearch, fromDate, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  const toDateInput = (iso?: string) => toIsoDateInput(iso);

  const selectedTour = tours.find((t) => Number(t.id) === Number(tourId));

  const populateForm = useCallback((sch: TourSchedule) => {
    loadedEditIdRef.current = String(sch.id);
    setEditing(sch);
    setFormNotFound(false);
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

  // Reset tracking when leaving form view so reopening /edit always fetches fresh data
  useEffect(() => {
    if (!isFormPage) {
      loadedEditIdRef.current = null;
      setFormNotFound(false);
    }
  }, [isFormPage]);

  // Reset form ONLY when entering /new (never wipe while user is typing when background data loads)
  useEffect(() => {
    if (isCreateMode) {
      loadedEditIdRef.current = null;
      setEditing(null);
      setFormNotFound(false);
      setTourId(0);
      setStartDate('');
      setEndDate('');
      setPrice('');
      setChildPrice('');
      setInfantPrice('');
      setMaxParticipants('20');
      setStatus('OPEN');
      setNotice(null);
    }
  }, [isCreateMode]);

  // Default tour & basePrice once tours load in create mode (only when tourId is unset)
  useEffect(() => {
    if (isCreateMode && tourId === 0 && tours.length > 0) {
      const firstTour = tours[0];
      setTourId(Number(firstTour.id));
      setPrice((prev) => (prev === '' ? String(Number(firstTour.basePrice)) : prev));
    }
  }, [isCreateMode, tourId, tours]);

  // Load schedule via GET /admin/schedules/:id when in /edit; show not found if invalid or 404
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

    let cancelled = false;
    setFormLoading(true);
    setFormNotFound(false);
    setNotice(null);

    schedulesService
      .getAdminById(targetId)
      .then((sch) => {
        if (!cancelled) populateForm(sch);
      })
      .catch((err) => {
        if (!cancelled) {
          setEditing(null);
          setFormNotFound(true);
          setNotice({
            type: 'error',
            text: getErrorMessage(err, `Không tìm thấy đợt khởi hành #${targetId}.`),
          });
        }
      })
      .finally(() => {
        if (!cancelled) setFormLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isEditMode, editId, populateForm]);

  const handleTourChange = (nextTourId: number) => {
    setTourId(nextTourId);
    if (!isCreateMode) return;
    const matched = tours.find((t) => Number(t.id) === nextTourId);
    if (!matched) return;
    setPrice(String(Number(matched.basePrice)));
    if (startDate) {
      setEndDate(addDaysIso(startDate, Math.max(0, (matched.durationDays || 1) - 1)));
    }
  };

  const handleStartDateChange = (nextStartDate: string) => {
    setStartDate(nextStartDate);
    if (isCreateMode && nextStartDate && selectedTour) {
      setEndDate(addDaysIso(nextStartDate, Math.max(0, (selectedTour.durationDays || 1) - 1)));
    }
  };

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

  const handleConfirmComplete = async () => {
    if (!completeTarget) return;
    setActionLoading(true);
    setNotice(null);
    try {
      const id = Number(completeTarget.id);
      const res = await schedulesService.complete(id);
      setNotice({
        type: 'success',
        text: `Đã hoàn thành chuyến #${id} (${res.completedBookingsCount} đơn chuyển sang Hoàn thành).`,
      });
      setCompleteTarget(null);
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
      setCompleteTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    setNotice(null);
    try {
      const id = Number(deleteTarget.id);
      await schedulesService.remove(id);
      setNotice({ type: 'success', text: `Đã xóa đợt khởi hành #${id}.` });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
      setDeleteTarget(null);
    } finally {
      setActionLoading(false);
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
          ) : isEditMode && formNotFound ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <AlertTriangle className="h-10 w-10 text-amber-600" />
              <h2 className="font-heading text-lg font-semibold text-navy-900">
                Không tìm thấy đợt khởi hành #{editId}
              </h2>
              <p className="max-w-md text-sm text-body">
                Đợt khởi hành này không tồn tại hoặc đã bị xóa khỏi hệ thống.
              </p>
              <button
                type="button"
                onClick={() => navigate('/admin/schedules')}
                className="btn-primary mt-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Quay lại danh sách Đợt khởi hành
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              {!isEditMode && (
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Chọn Tour</label>
                  <SelectDropdown
                    value={tourId ? String(tourId) : ''}
                    onChange={(val) => handleTourChange(Number(val))}
                    options={tours.map((t) => ({ value: String(t.id), label: t.title }))}
                    placeholder="Chọn Tour..."
                    ariaLabel="Chọn Tour"
                  />
                  {selectedTour && (
                    <p className="mt-1.5 text-xs text-muted">
                      Gợi ý theo Tour: Thời lượng{' '}
                      <strong className="text-navy-900">
                        {formatDuration(selectedTour.durationDays)}
                      </strong>{' '}
                      · Giá cơ bản{' '}
                      <strong className="tabular text-navy-900">
                        {formatVND(selectedTour.basePrice)}
                      </strong>{' '}
                      (tự điền giá đợt và ngày kết thúc khi chọn ngày khởi hành).
                    </p>
                  )}
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Ngày khởi hành</label>
                  <DateInput
                    required
                    value={startDate}
                    onChange={handleStartDateChange}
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

      <div className="card-base flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên tour, điểm đến..."
            className="input-base pl-10"
          />
        </div>
        <SelectDropdown
          value={tourFilter}
          onChange={(val) => {
            setTourFilter(val);
            setPage(1);
          }}
          options={[
            { value: '', label: 'Tour: Tất cả' },
            ...tours.map((t) => ({ value: String(t.id), label: t.title })),
          ]}
          ariaLabel="Lọc theo Tour"
          className="w-60"
        />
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
          className="w-48"
        />
        <div className="w-40">
          <DateInput
            value={fromDate}
            onChange={(val) => {
              setFromDate(val);
              setPage(1);
            }}
            placeholder="Từ ngày"
            ariaLabel="Từ ngày khởi hành"
          />
        </div>
        <div className="w-40">
          <DateInput
            value={toDate}
            onChange={(val) => {
              setToDate(val);
              setPage(1);
            }}
            minDate={fromDate || undefined}
            placeholder="Đến ngày"
            ariaLabel="Đến ngày khởi hành"
            align="right"
          />
        </div>
        {(searchInput || tourFilter || statusFilter || fromDate || toDate) && (
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setDebouncedSearch('');
              setTourFilter('');
              setStatusFilter('');
              setFromDate('');
              setToDate('');
              setPage(1);
            }}
            className="btn-outline h-10 px-3 text-xs"
          >
            <X className="h-3.5 w-3.5" />
            Xóa lọc
          </button>
        )}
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
              ) : schedules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-body">
                      <CalendarDays className="h-8 w-8 text-muted" />
                      <p className="font-medium text-navy-900">Không tìm thấy đợt khởi hành nào</p>
                      <p className="text-xs text-muted">
                        {searchInput || tourFilter || statusFilter || fromDate || toDate
                          ? 'Thử điều chỉnh bộ lọc hoặc khoảng ngày tìm kiếm.'
                          : 'Nhấn "Thêm đợt khởi hành" để mở bán lịch khởi hành mới.'}
                      </p>
                    </div>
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
                            onClick={() => setCompleteTarget(sch)}
                            className="btn-primary h-8 px-2.5 text-xs"
                          >
                            Hoàn thành
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(sch)}
                          className="btn-outline h-8 px-2.5 text-xs"
                          aria-label={`Sửa đợt khởi hành #${sch.id}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(sch)}
                          className="btn-danger-outline h-8 px-2.5 text-xs"
                          aria-label={`Xóa đợt khởi hành #${sch.id}`}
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

      <ConfirmModal
        open={Boolean(completeTarget)}
        title="Xác nhận hoàn thành chuyến đi"
        description={
          completeTarget ? (
            <span>
              Đánh dấu đợt khởi hành{' '}
              <strong>
                {completeTarget.tour?.title || `Tour #${completeTarget.tourId}`} (
                {formatDate(completeTarget.startDate)})
              </strong>{' '}
              là <strong>Đã hoàn thành</strong>? Tất cả các đơn đã thanh toán đủ trong đợt này sẽ
              chuyển sang Hoàn thành và cho phép khách viết đánh giá.
            </span>
          ) : null
        }
        confirmLabel="Xác nhận hoàn thành"
        variant="primary"
        loading={actionLoading}
        onConfirm={handleConfirmComplete}
        onClose={() => setCompleteTarget(null)}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa đợt khởi hành"
        description={
          deleteTarget ? (
            <span>
              Bạn có chắc chắn muốn xóa đợt khởi hành{' '}
              <strong>
                {deleteTarget.tour?.title || `Tour #${deleteTarget.tourId}`} (
                {formatDate(deleteTarget.startDate)} → {formatDate(deleteTarget.endDate)})
              </strong>
              ? Hành động này không thể hoàn tác.
            </span>
          ) : null
        }
        confirmLabel="Xóa đợt khởi hành"
        variant="danger"
        loading={actionLoading}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />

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

