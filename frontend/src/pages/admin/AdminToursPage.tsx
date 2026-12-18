import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Compass,
  ExternalLink,
  Image as ImageIcon,
  Info,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ConfirmModal } from "../../components/ConfirmModal";
import { Modal } from "../../components/Modal";
import { Pagination } from "../../components/Pagination";
import { SelectDropdown } from "../../components/SelectDropdown";
import { StatusBadge } from "../../components/StatusBadge";
import { getErrorMessage } from "../../lib/api";
import { formatDuration, formatVND } from "../../lib/format";
import { TOUR_STATUS } from "../../lib/status";
import { toursService } from "../../services/tours-schedules.service";
import { categoriesService } from "../../services/users-categories.service";
import type { Attachment, Category, Tour, TourStatus } from "../../types";

export const AdminToursPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: editId } = useParams<{ id?: string }>();
  const isCreateMode = location.pathname.endsWith("/new");
  const isEditMode = Boolean(editId);
  const isFormPage = isCreateMode || isEditMode;

  const [tours, setTours] = useState<Tour[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<TourStatus | "">("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [editing, setEditing] = useState<Tour | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formNotFound, setFormNotFound] = useState(false);
  const [saving, setSaving] = useState(false);

  const [categoryId, setCategoryId] = useState<number>(0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [itinerary, setItinerary] = useState("");
  const [includedServices, setIncludedServices] = useState("");
  const [excludedServices, setExcludedServices] = useState("");
  const [basePrice, setBasePrice] = useState("4500000");
  const [durationDays, setDurationDays] = useState("3");
  const [departureLocation, setDepartureLocation] = useState("TP. Hồ Chí Minh");
  const [destination, setDestination] = useState("");
  const [maxAdvanceBookingDays, setMaxAdvanceBookingDays] = useState("");
  const [status, setStatus] = useState<TourStatus>("PUBLISHED");

  // Confirm delete modal
  const [deleteTarget, setDeleteTarget] = useState<Tour | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Album images modal (N01)
  const [albumTour, setAlbumTour] = useState<Tour | null>(null);
  const [albumImages, setAlbumImages] = useState<Attachment[]>([]);
  const [albumLoading, setAlbumLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadedEditIdRef = useRef<string | null>(null);

  // Debounce search input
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
      const [tRes, cRes] = await Promise.all([
        toursService.listAdmin({
          page,
          limit: 10,
          search: debouncedSearch || undefined,
          categoryId: categoryFilter ? Number(categoryFilter) : undefined,
          status: statusFilter,
        }),
        categoriesService.listAdmin(),
      ]);
      setTours(tRes.data);
      setTotalPages(tRes.meta.totalPages || 1);
      setCategories(cRes);
    } catch (err) {
      setNotice({
        type: "error",
        text: getErrorMessage(err, "Không thể tải danh sách Tour."),
      });
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, categoryFilter, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const populateForm = useCallback((t: Tour) => {
    loadedEditIdRef.current = String(t.id);
    setEditing(t);
    setFormNotFound(false);
    setCategoryId(Number(t.categoryId));
    setTitle(t.title);
    setDescription(t.description);
    setItinerary(t.itinerary);
    setIncludedServices(t.includedServices || "");
    setExcludedServices(t.excludedServices || "");
    setBasePrice(String(Number(t.basePrice)));
    setDurationDays(String(t.durationDays));
    setDepartureLocation(t.departureLocation);
    setDestination(t.destination);
    setMaxAdvanceBookingDays(
      t.maxAdvanceBookingDays !== null && t.maxAdvanceBookingDays !== undefined
        ? String(t.maxAdvanceBookingDays)
        : "",
    );
    setStatus(t.status);
  }, []);

  // Reset tracking when leaving form view so reopening /edit always fetches fresh data
  useEffect(() => {
    if (!isFormPage) {
      loadedEditIdRef.current = null;
      setFormNotFound(false);
    }
  }, [isFormPage]);

  // Reset form ONLY when entering /new (never wipe user input when background data arrives)
  useEffect(() => {
    if (isCreateMode) {
      loadedEditIdRef.current = null;
      setEditing(null);
      setFormNotFound(false);
      setCategoryId(0);
      setTitle("");
      setDescription("");
      setItinerary("");
      setIncludedServices("");
      setExcludedServices("");
      setBasePrice("4500000");
      setDurationDays("3");
      setDepartureLocation("TP. Hồ Chí Minh");
      setDestination("");
      setMaxAdvanceBookingDays("");
      setStatus("PUBLISHED");
      setNotice(null);
    }
  }, [isCreateMode]);

  // Default categoryId once categories load in create mode without touching other fields
  useEffect(() => {
    if (isCreateMode && categoryId === 0 && categories.length > 0) {
      setCategoryId(Number(categories[0].id));
    }
  }, [isCreateMode, categoryId, categories]);

  // Load Tour for /edit via GET /admin/tours/:id; flag not found if invalid or 404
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

    toursService
      .getAdminById(targetId)
      .then((t) => {
        if (!cancelled) populateForm(t);
      })
      .catch((err) => {
        if (!cancelled) {
          setEditing(null);
          setFormNotFound(true);
          setNotice({
            type: "error",
            text: getErrorMessage(err, `Không tìm thấy Tour #${targetId}.`),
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

  const openCreate = () => {
    navigate("/admin/tours/new");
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
        includedServices: includedServices.trim()
          ? includedServices.trim()
          : null,
        excludedServices: excludedServices.trim()
          ? excludedServices.trim()
          : null,
        basePrice: Number(basePrice),
        durationDays: Number(durationDays),
        departureLocation: departureLocation.trim(),
        destination: destination.trim(),
        maxAdvanceBookingDays: maxAdvanceBookingDays.trim()
          ? Number(maxAdvanceBookingDays)
          : null,
        status,
      };
      if (editing) {
        await toursService.update(Number(editing.id), payload);
        setNotice({
          type: "success",
          text: "Đã cập nhật thông tin Tour thành công.",
        });
      } else {
        await toursService.create(payload);
        setNotice({ type: "success", text: "Đã tạo tour mới thành công." });
      }
      await load();
      navigate("/admin/tours");
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setNotice(null);
    try {
      await toursService.remove(Number(deleteTarget.id));
      setNotice({
        type: "success",
        text: `Đã xóa tour "${deleteTarget.title}".`,
      });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setNotice({
        type: "error",
        text: getErrorMessage(
          err,
          "Không thể xóa tour vì vẫn còn đơn đặt hiệu lực.",
        ),
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const openAlbum = async (t: Tour) => {
    setAlbumTour(t);
    setAlbumLoading(true);
    try {
      setAlbumImages(await toursService.listImages(Number(t.id)));
    } catch (err) {
      setAlbumImages([]);
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setAlbumLoading(false);
    }
  };

  const handleUploadAlbum = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!albumTour || !e.target.files?.length) return;
    setUploading(true);
    try {
      await toursService.uploadImages(
        Number(albumTour.id),
        Array.from(e.target.files),
      );
      setAlbumImages(await toursService.listImages(Number(albumTour.id)));
      setNotice({
        type: "success",
        text: "Đã tải ảnh lên album Tour thành công.",
      });
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDeleteImage = async (attachmentId: string) => {
    if (!albumTour) return;
    try {
      await toursService.deleteImage(Number(albumTour.id), attachmentId);
      setAlbumImages((prev) => prev.filter((img) => img.id !== attachmentId));
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    }
  };

  if (isFormPage) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => navigate("/admin/tours")}
              className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-teal-800 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Quay lại danh sách Tour
            </button>
            <h1 className="font-heading text-2xl font-bold text-navy-900">
              {isEditMode ? "Chỉnh sửa Tour du lịch" : "Tạo Tour du lịch mới"}
            </h1>
            <p className="mt-1 text-sm text-body">
              {isEditMode
                ? "Cập nhật thông tin hành trình, giá cơ bản, giới hạn ngày đặt trước và dịch vụ đi kèm."
                : "Điền đầy đủ thông tin Tour, lịch trình từng ngày và dịch vụ để mở bán trên hệ thống."}
            </p>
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

        <div className="card-base max-w-4xl p-6">
          {formLoading ? (
            <p className="py-10 text-center text-sm text-body">
              Đang tải thông tin Tour...
            </p>
          ) : isEditMode && formNotFound ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <AlertTriangle className="h-10 w-10 text-amber-600" />
              <h2 className="font-heading text-lg font-semibold text-navy-900">
                Không tìm thấy Tour #{editId}
              </h2>
              <p className="max-w-md text-sm text-body">
                Tour này không tồn tại hoặc đã bị xóa khỏi hệ thống.
              </p>
              <button
                type="button"
                onClick={() => navigate("/admin/tours")}
                className="btn-primary mt-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Quay lại danh sách Tour
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Danh mục
                  </label>
                  <SelectDropdown
                    value={String(categoryId)}
                    onChange={(val) => setCategoryId(Number(val))}
                    options={categories.map((c) => ({
                      value: String(c.id),
                      label: c.name,
                    }))}
                    placeholder="Chọn danh mục..."
                    ariaLabel="Danh mục tour"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Trạng thái
                  </label>
                  <SelectDropdown
                    value={status}
                    onChange={(val) => setStatus(val as TourStatus)}
                    options={[
                      { value: "DRAFT", label: "Bản nháp" },
                      { value: "PUBLISHED", label: "Đang mở bán" },
                      { value: "CLOSED", label: "Ngừng mở bán" },
                    ]}
                    ariaLabel="Trạng thái tour"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Tên Tour
                </label>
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
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Điểm khởi hành
                  </label>
                  <input
                    type="text"
                    required
                    value={departureLocation}
                    onChange={(e) => setDepartureLocation(e.target.value)}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Điểm đến
                  </label>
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
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Mô tả chi tiết
                </label>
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
                  onClick={() => navigate("/admin/tours")}
                  className="btn-outline"
                >
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="btn-cta">
                  {saving
                    ? "Đang lưu..."
                    : isEditMode
                      ? "Lưu thay đổi"
                      : "Tạo Tour"}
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
          <h1 className="font-heading text-2xl font-bold text-navy-900">
            Quản lý Tour & Album ảnh
          </h1>
          <p className="mt-1 text-sm text-body">
            Tạo mới, cập nhật lịch trình, quản lý album ảnh và kiểm soát trạng
            thái mở bán.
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

      <div className="card-base flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên tour, điểm khởi hành, điểm đến..."
            className="input-base pl-10"
          />
        </div>
        <SelectDropdown
          value={categoryFilter}
          onChange={(val) => {
            setCategoryFilter(val);
            setPage(1);
          }}
          options={[
            { value: "", label: "Danh mục: Tất cả" },
            ...categories.map((c) => ({ value: String(c.id), label: c.name })),
          ]}
          ariaLabel="Lọc danh mục tour"
          className="w-56"
        />
        <SelectDropdown
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val as TourStatus | "");
            setPage(1);
          }}
          options={[
            { value: "", label: "Trạng thái: Tất cả" },
            { value: "PUBLISHED", label: "Đang mở bán" },
            { value: "DRAFT", label: "Bản nháp" },
            { value: "CLOSED", label: "Ngừng mở bán" },
          ]}
          ariaLabel="Lọc trạng thái tour"
          className="w-52"
        />
        {(searchInput || categoryFilter || statusFilter) && (
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              setDebouncedSearch("");
              setCategoryFilter("");
              setStatusFilter("");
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
          <table className="w-full table-fixed text-left text-sm">
            <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
              <tr>
                <th className="w-[32%] px-4 py-3 whitespace-nowrap">Tour</th>
                <th className="w-[15%] px-4 py-3 whitespace-nowrap">
                  Danh mục
                </th>
                <th className="w-[18%] px-4 py-3 whitespace-nowrap">
                  Hành trình
                </th>
                <th className="w-[120px] px-3 py-3 text-right whitespace-nowrap">
                  Giá cơ bản
                </th>
                <th className="w-[115px] px-3 py-3 text-center whitespace-nowrap">
                  Trạng thái
                </th>
                <th className="w-[185px] px-4 py-3 text-right whitespace-nowrap">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-body">
                    Đang tải danh sách tour...
                  </td>
                </tr>
              ) : tours.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-body">
                      <Compass className="h-8 w-8 text-muted" />
                      <p className="font-medium text-navy-900">
                        Không tìm thấy Tour phù hợp
                      </p>
                      <p className="text-xs text-muted">
                        {searchInput || categoryFilter || statusFilter
                          ? "Thử thay đổi từ khóa hoặc xóa bộ lọc đang áp dụng."
                          : 'Nhấn "Tạo Tour mới" để thêm sản phẩm du lịch đầu tiên.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                tours.map((t) => {
                  const thumbUrl = t.images?.[0]?.url;
                  return (
                    <tr
                      key={t.id}
                      className="transition-colors hover:bg-ivory/40"
                    >
                      <td className="px-4 py-3.5 align-middle">
                        <div className="flex items-center gap-3">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={t.title}
                              className="h-11 w-14 shrink-0 rounded-md border border-border object-cover"
                            />
                          ) : (
                            <div className="flex h-11 w-14 shrink-0 items-center justify-center rounded-md border border-border bg-ivory text-muted">
                              <ImageIcon className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p
                                className="truncate font-semibold text-navy-900"
                                title={t.title}
                              >
                                {t.title}
                              </p>
                              {t.status === "PUBLISHED" && (
                                <a
                                  href={`/tours/${t.slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Xem trang công khai"
                                  className="inline-flex shrink-0 items-center text-teal-800 hover:text-navy-900"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              )}
                            </div>
                            {t.maxAdvanceBookingDays ? (
                              <div className="mt-1">
                                <span className="inline-flex rounded bg-navy-100 px-1.5 py-0.5 text-[11px] font-medium text-navy-900 whitespace-nowrap">
                                  Đặt trước ≤ {t.maxAdvanceBookingDays} ngày
                                </span>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-middle text-body">
                        <span className="line-clamp-2">
                          {t.category?.name || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-middle text-body">
                        <p className="line-clamp-2 font-medium text-navy-900/90">
                          {t.departureLocation} → {t.destination}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {formatDuration(t.durationDays)}
                        </p>
                      </td>
                      <td className="tabular px-3 py-3.5 align-middle text-right font-semibold text-navy-900 whitespace-nowrap">
                        {formatVND(t.basePrice)}
                      </td>
                      <td className="px-3 py-3.5 align-middle text-center whitespace-nowrap">
                        <StatusBadge config={TOUR_STATUS[t.status]} />
                      </td>
                      <td className="px-4 py-3.5 align-middle text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openAlbum(t)}
                            className="btn-outline inline-flex h-8 shrink-0 items-center gap-1 px-2.5 text-xs"
                            title="Quản lý ảnh"
                          >
                            <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>Ảnh</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            className="btn-outline inline-flex h-8 shrink-0 items-center gap-1 px-2.5 text-xs"
                            title="Chỉnh sửa tour"
                          >
                            <Pencil className="h-3.5 w-3.5 shrink-0" />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(t)}
                            className="btn-danger-outline inline-flex h-8 w-8 shrink-0 items-center justify-center !px-0 text-xs"
                            aria-label={`Xóa tour ${t.title}`}
                            title="Xóa tour"
                          >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" />
                          </button>
                        </div>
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

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa Tour"
        description={
          deleteTarget ? (
            <span>
              Bạn có chắc chắn muốn xóa tour{" "}
              <strong>{deleteTarget.title}</strong>? Các đợt khởi hành chưa có
              đơn đặt cũng sẽ bị ảnh hưởng.
            </span>
          ) : null
        }
        confirmLabel="Xóa Tour"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />

      {/* Tour Album Modal (N01) */}
      <Modal
        open={!!albumTour}
        onClose={() => setAlbumTour(null)}
        title={albumTour ? `Album ảnh — ${albumTour.title}` : "Album ảnh Tour"}
        subtitle="Hỗ trợ JPG, PNG, WEBP tối đa 5MB mỗi ảnh (tối đa 10 ảnh/lần)."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <label className="btn-outline w-full cursor-pointer">
            <Upload className="h-4 w-4" />
            {uploading ? "Đang tải ảnh lên..." : "Chọn nhiều ảnh để tải lên"}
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
            <p className="py-8 text-center text-sm text-body">
              Đang tải album ảnh...
            </p>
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
