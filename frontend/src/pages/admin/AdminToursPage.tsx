import {
  ArrowLeft,
  CheckCircle2,
  Image as ImageIcon,
  Info,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { SelectDropdown } from '../../components/SelectDropdown';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import { formatDuration, formatVND } from '../../lib/format';
import { TOUR_STATUS } from '../../lib/status';
import { toursService } from '../../services/tours-schedules.service';
import { categoriesService } from '../../services/users-categories.service';
import type { Attachment, Category, Tour, TourStatus } from '../../types';

export const AdminToursPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: editId } = useParams<{ id?: string }>();
  const isCreateMode = location.pathname.endsWith('/new');
  const isEditMode = Boolean(editId);
  const isFormPage = isCreateMode || isEditMode;

  const [tours, setTours] = useState<Tour[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TourStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editing, setEditing] = useState<Tour | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [categoryId, setCategoryId] = useState<number>(1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [itinerary, setItinerary] = useState('');
  const [includedServices, setIncludedServices] = useState('');
  const [excludedServices, setExcludedServices] = useState('');
  const [basePrice, setBasePrice] = useState('4500000');
  const [durationDays, setDurationDays] = useState('3');
  const [departureLocation, setDepartureLocation] = useState('TP. Hồ Chí Minh');
  const [destination, setDestination] = useState('');
  const [maxAdvanceBookingDays, setMaxAdvanceBookingDays] = useState('');
  const [status, setStatus] = useState<TourStatus>('PUBLISHED');

  // Album images modal (N01)
  const [albumTour, setAlbumTour] = useState<Tour | null>(null);
  const [albumImages, setAlbumImages] = useState<Attachment[]>([]);
  const [albumLoading, setAlbumLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, cRes] = await Promise.all([
        toursService.listAdmin({
          page,
          limit: 10,
          search: search.trim() || undefined,
          status: statusFilter,
        }),
        categoriesService.listAdmin(),
      ]);
      setTours(tRes.data);
      setTotalPages(tRes.meta.totalPages || 1);
      setCategories(cRes);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const populateForm = useCallback((t: Tour) => {
    setEditing(t);
    setCategoryId(Number(t.categoryId));
    setTitle(t.title);
    setDescription(t.description);
    setItinerary(t.itinerary);
    setIncludedServices(t.includedServices || '');
    setExcludedServices(t.excludedServices || '');
    setBasePrice(String(Number(t.basePrice)));
    setDurationDays(String(t.durationDays));
    setDepartureLocation(t.departureLocation);
    setDestination(t.destination);
    setMaxAdvanceBookingDays(
      t.maxAdvanceBookingDays !== null && t.maxAdvanceBookingDays !== undefined
        ? String(t.maxAdvanceBookingDays)
        : '',
    );
    setStatus(t.status);
  }, []);

  useEffect(() => {
    if (isCreateMode) {
      setEditing(null);
      setCategoryId(Number(categories[0]?.id ?? 1));
      setTitle('');
      setDescription('');
      setItinerary('');
      setIncludedServices('');
      setExcludedServices('');
      setBasePrice('4500000');
      setDurationDays('3');
      setDepartureLocation('TP. Hồ Chí Minh');
      setDestination('');
      setMaxAdvanceBookingDays('');
      setStatus('PUBLISHED');
      setNotice(null);
      return;
    }

    if (isEditMode && editId) {
      const targetId = Number(editId);
      const localMatch = tours.find((t) => Number(t.id) === targetId);
      if (localMatch) {
        populateForm(localMatch);
        return;
      }
      setFormLoading(true);
      toursService
        .getAdminById(targetId)
        .then((t) => populateForm(t))
        .catch((err) => setNotice({ type: 'error', text: getErrorMessage(err) }))
        .finally(() => setFormLoading(false));
    }
  }, [isCreateMode, isEditMode, editId, categories, tours, populateForm]);

  const openCreate = () => {
    navigate('/admin/tours/new');
  };

  const openEdit = (t: Tour) => {
    navigate(`/admin/tours/${t.id}/edit`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        categoryId: Number(categoryId),
        title: title.trim(),
        description: description.trim(),
        itinerary: itinerary.trim(),
        includedServices: includedServices.trim() ? includedServices.trim() : null,
        excludedServices: excludedServices.trim() ? excludedServices.trim() : null,
        basePrice: Number(basePrice),
        durationDays: Number(durationDays),
        departureLocation: departureLocation.trim(),
        destination: destination.trim(),
        maxAdvanceBookingDays: maxAdvanceBookingDays.trim() ? Number(maxAdvanceBookingDays) : null,
        status,
      };
      if (editing) {
        await toursService.update(Number(editing.id), payload);
        setNotice({ type: 'success', text: 'Đã cập nhật thông tin Tour thành công.' });
      } else {
        await toursService.create(payload);
        setNotice({ type: 'success', text: 'Đã tạo tour mới thành công.' });
      }
      await load();
      navigate('/admin/tours');
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: Tour) => {
    setNotice(null);
    try {
      await toursService.remove(Number(t.id));
      setNotice({ type: 'success', text: `Đã xóa tour "${t.title}".` });
      await load();
    } catch (err) {
      setNotice({
        type: 'error',
        text: getErrorMessage(err, 'Không thể xóa tour vì vẫn còn đơn đặt hiệu lực.'),
      });
    }
  };

  const openAlbum = async (t: Tour) => {
    setAlbumTour(t);
    setAlbumLoading(true);
    try {
      setAlbumImages(await toursService.listImages(Number(t.id)));
    } catch (err) {
      setAlbumImages([]);
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setAlbumLoading(false);
    }
  };

  const handleUploadAlbum = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!albumTour || !e.target.files?.length) return;
    setUploading(true);
    try {
      await toursService.uploadImages(Number(albumTour.id), Array.from(e.target.files));
      setAlbumImages(await toursService.listImages(Number(albumTour.id)));
      setNotice({ type: 'success', text: 'Đã tải ảnh lên album Tour thành công.' });
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDeleteImage = async (attachmentId: string) => {
    if (!albumTour) return;
    try {
      await toursService.deleteImage(Number(albumTour.id), attachmentId);
      setAlbumImages((prev) => prev.filter((img) => img.id !== attachmentId));
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    }
  };

  if (isFormPage) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => navigate('/admin/tours')}
              className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-teal-800 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Quay lại danh sách Tour
            </button>
            <h1 className="font-heading text-2xl font-bold text-navy-900">
              {isEditMode ? 'Chỉnh sửa Tour du lịch' : 'Tạo Tour du lịch mới'}
            </h1>
            <p className="mt-1 text-sm text-body">
              {isEditMode
                ? 'Cập nhật thông tin hành trình, giá cơ bản, giới hạn ngày đặt trước và dịch vụ đi kèm.'
                : 'Điền đầy đủ thông tin Tour, lịch trình từng ngày và dịch vụ để mở bán trên hệ thống.'}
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

        <div className="card-base max-w-4xl p-6">
          {formLoading ? (
            <p className="py-10 text-center text-sm text-body">Đang tải thông tin Tour...</p>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Danh mục</label>
                  <SelectDropdown
                    value={String(categoryId)}
                    onChange={(val) => setCategoryId(Number(val))}
                    options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
                    placeholder="Chọn danh mục..."
                    ariaLabel="Danh mục tour"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Trạng thái</label>
                  <SelectDropdown
                    value={status}
                    onChange={(val) => setStatus(val as TourStatus)}
                    options={[
                      { value: 'DRAFT', label: 'Bản nháp' },
                      { value: 'PUBLISHED', label: 'Đang mở bán' },
                      { value: 'CLOSED', label: 'Ngừng mở bán' },
                    ]}
                    ariaLabel="Trạng thái tour"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">Tên Tour</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="input-base"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Điểm khởi hành</label>
                  <input
                    type="text"
                    required
                    value={departureLocation}
                    onChange={(e) => setDepartureLocation(e.target.value)}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Điểm đến</label>
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Giá cơ bản (VNĐ)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={basePrice}
                    onChange={(e) => setBasePrice(e.target.value)}
                    className="input-base tabular"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Thời lượng (số ngày)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    className="input-base tabular"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Giới hạn ngày đặt trước (tùy chọn, 1–365 ngày)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={maxAdvanceBookingDays}
                    onChange={(e) => setMaxAdvanceBookingDays(e.target.value)}
                    placeholder="Để trống nếu không giới hạn ngày đặt trước (VD: 30 hoặc 60)"
                    className="input-base tabular"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">Mô tả chi tiết</label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-md border border-border bg-white p-3 text-sm text-navy-900 focus:border-navy-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Lịch trình từng ngày (mỗi ngày 1 dòng)
                </label>
                <textarea
                  required
                  rows={6}
                  value={itinerary}
                  onChange={(e) => setItinerary(e.target.value)}
                  placeholder="Ngày 1: Đón sân bay...&#10;Ngày 2: Khám phá đảo..."
                  className="w-full rounded-md border border-border bg-white p-3 text-sm text-navy-900 focus:border-navy-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Dịch vụ bao gồm (mỗi mục 1 dòng, tùy chọn)
                  </label>
                  <textarea
                    rows={5}
                    value={includedServices}
                    onChange={(e) => setIncludedServices(e.target.value)}
                    placeholder="Xe du lịch đời mới đưa đón theo lịch trình&#10;Khách sạn 4 sao tiêu chuẩn (2 khách/phòng)&#10;Hướng dẫn viên suốt tuyến&#10;Bảo hiểm du lịch trọn gói"
                    className="w-full rounded-md border border-border bg-white p-3 text-sm text-navy-900 focus:border-navy-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Dịch vụ không bao gồm (mỗi mục 1 dòng, tùy chọn)
                  </label>
                  <textarea
                    rows={5}
                    value={excludedServices}
                    onChange={(e) => setExcludedServices(e.target.value)}
                    placeholder="Vé máy bay / tàu xe đến điểm khởi hành&#10;Chi phí cá nhân, đồ uống ngoài chương trình&#10;Phụ thu phòng đơn&#10;Thuế VAT (nếu xuất hóa đơn)"
                    className="w-full rounded-md border border-border bg-white p-3 text-sm text-navy-900 focus:border-navy-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => navigate('/admin/tours')}
                  className="btn-outline"
                >
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="btn-cta">
                  {saving ? 'Đang lưu...' : isEditMode ? 'Lưu thay đổi' : 'Tạo Tour'}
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
          <h1 className="font-heading text-2xl font-bold text-navy-900">Quản lý Tour & Album ảnh</h1>
          <p className="mt-1 text-sm text-body">
            Tạo mới, cập nhật lịch trình, quản lý album ảnh và kiểm soát trạng thái mở bán.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-cta">
          <Plus className="h-4 w-4" />
          Tạo Tour mới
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
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo tên tour, điểm đến..."
            className="input-base pl-10"
          />
        </div>
        <SelectDropdown
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val as TourStatus | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'Trạng thái: Tất cả' },
            { value: 'PUBLISHED', label: 'Đang mở bán' },
            { value: 'DRAFT', label: 'Bản nháp' },
            { value: 'CLOSED', label: 'Ngừng mở bán' },
          ]}
          ariaLabel="Lọc trạng thái tour"
          className="w-52"
        />
      </div>

      <div className="card-base overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
              <tr>
                <th className="px-5 py-3">Tour</th>
                <th className="px-5 py-3">Danh mục</th>
                <th className="px-5 py-3">Hành trình</th>
                <th className="px-5 py-3 text-right">Giá cơ bản</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-body">
                    Đang tải danh sách tour...
                  </td>
                </tr>
              ) : (
                tours.map((t) => (
                  <tr key={t.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-navy-900">{t.title}</p>
                      <p className="text-xs text-muted">
                        {t.slug}
                        {t.maxAdvanceBookingDays ? (
                          <span className="ml-2 inline-flex rounded bg-navy-100 px-1.5 py-0.5 text-[11px] font-medium text-navy-900">
                            Đặt trước ≤ {t.maxAdvanceBookingDays} ngày
                          </span>
                        ) : null}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-body">{t.category?.name || '—'}</td>
                    <td className="px-5 py-3.5 text-body">
                      {t.departureLocation} → {t.destination} ({formatDuration(t.durationDays)})
                    </td>
                    <td className="tabular px-5 py-3.5 text-right font-semibold text-navy-900">
                      {formatVND(t.basePrice)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge config={TOUR_STATUS[t.status]} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openAlbum(t)}
                          className="btn-outline h-8 px-2.5 text-xs"
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                          Ảnh
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="btn-outline h-8 px-2.5 text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(t)}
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

      {/* Tour Album Modal (N01) */}
      <Modal
        open={!!albumTour}
        onClose={() => setAlbumTour(null)}
        title={albumTour ? `Album ảnh — ${albumTour.title}` : 'Album ảnh Tour'}
        subtitle="Hỗ trợ JPG, PNG, WEBP tối đa 5MB mỗi ảnh (tối đa 10 ảnh/lần)."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <label className="btn-outline w-full cursor-pointer">
            <Upload className="h-4 w-4" />
            {uploading ? 'Đang tải ảnh lên...' : 'Chọn nhiều ảnh để tải lên'}
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleUploadAlbum}
              disabled={uploading}
              className="hidden"
            />
          </label>

          {albumLoading ? (
            <p className="py-8 text-center text-sm text-body">Đang tải album ảnh...</p>
          ) : albumImages.length === 0 ? (
            <p className="rounded-md border border-border bg-ivory p-6 text-center text-sm text-body">
              Tour này chưa có ảnh nào trong album.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {albumImages.map((img) => (
                <div
                  key={img.id}
                  className="group relative overflow-hidden rounded-md border border-border"
                >
                  <img
                    src={img.url}
                    alt={img.fileName}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => void handleDeleteImage(img.id)}
                    aria-label="Xóa ảnh"
                    className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-sm bg-red-600 text-ivory opacity-90 hover:bg-red-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

