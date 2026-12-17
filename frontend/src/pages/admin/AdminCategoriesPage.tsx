import { AlertTriangle, ArrowLeft, CheckCircle2, FolderOpen, Info, Pencil, Plus, Trash2 } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ConfirmModal } from '../../components/ConfirmModal';
import { getErrorMessage } from '../../lib/api';
import { categoriesService } from '../../services/users-categories.service';
import type { Category } from '../../types';

export const AdminCategoriesPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: editId } = useParams<{ id?: string }>();
  const isCreateRoute = location.pathname.endsWith('/new');
  const isEditRoute = Boolean(editId);
  const isFormPage = isCreateRoute || isEditRoute;

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editing, setEditing] = useState<Category | null>(null);
  const [formNotFound, setFormNotFound] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);
  const loadedEditIdRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCategories(await categoriesService.listAdmin());
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Không thể tải danh sách danh mục.') });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Reset tracking when leaving form view so reopening /edit always loads fresh data
  useEffect(() => {
    if (!isFormPage) {
      loadedEditIdRef.current = null;
      setFormNotFound(false);
    }
  }, [isFormPage]);

  // Reset form ONLY when entering /new (never wipe while user is typing when background data loads)
  useEffect(() => {
    if (isCreateRoute) {
      loadedEditIdRef.current = null;
      setEditing(null);
      setFormNotFound(false);
      setName('');
      setSlug('');
      setDescription('');
      setNotice(null);
    }
  }, [isCreateRoute]);

  // Populate form for /edit once categories are available; flag not found if ID doesn't exist
  useEffect(() => {
    if (!isEditRoute || !editId) return;
    const numericId = Number(editId);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setEditing(null);
      setFormNotFound(true);
      return;
    }
    if (loading) return;

    const found = categories.find((c) => Number(c.id) === numericId);
    if (found) {
      if (loadedEditIdRef.current !== String(found.id)) {
        loadedEditIdRef.current = String(found.id);
        setEditing(found);
        setFormNotFound(false);
        setName(found.name);
        setSlug(found.slug);
        setDescription(found.description || '');
      }
    } else {
      setEditing(null);
      setFormNotFound(true);
    }
  }, [isEditRoute, editId, loading, categories]);

  const openCreate = () => {
    setNotice(null);
    navigate('/admin/categories/new');
  };

  const openEdit = (cat: Category) => {
    setNotice(null);
    loadedEditIdRef.current = String(cat.id);
    setEditing(cat);
    setFormNotFound(false);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description || '');
    navigate(`/admin/categories/${cat.id}/edit`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      if (editing) {
        await categoriesService.update(Number(editing.id), {
          name: name.trim(),
          slug: slug.trim() || undefined,
          description: description.trim() || undefined,
        });
        setNotice({ type: 'success', text: 'Đã cập nhật danh mục thành công.' });
      } else {
        await categoriesService.create({
          name: name.trim(),
          slug: slug.trim() || undefined,
          description: description.trim() || undefined,
        });
        setNotice({ type: 'success', text: 'Đã tạo danh mục mới thành công.' });
      }
      await load();
      navigate('/admin/categories');
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setNotice(null);
    try {
      await categoriesService.remove(Number(deleteTarget.id));
      setNotice({ type: 'success', text: `Đã xóa danh mục "${deleteTarget.name}".` });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setNotice({
        type: 'error',
        text: getErrorMessage(err, 'Không thể xóa danh mục vì vẫn còn tour thuộc danh mục này.'),
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  if (isFormPage) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/admin/categories')}
            className="btn-outline h-9 px-3 text-xs"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại danh sách
          </button>
        </div>

        <div>
          <h1 className="font-heading text-2xl font-bold text-navy-900">
            {editing ? 'Chỉnh sửa danh mục Tour' : 'Thêm danh mục Tour mới'}
          </h1>
          <p className="mt-1 text-sm text-body">
            Điền thông tin chi tiết cho nhóm danh mục tour du lịch.
          </p>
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

        <div className="card-base p-6 lg:p-8">
          {isEditRoute && loading && !editing ? (
            <p className="py-10 text-center text-sm text-body">Đang tải thông tin danh mục...</p>
          ) : isEditRoute && formNotFound ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <AlertTriangle className="h-10 w-10 text-amber-600" />
              <h2 className="font-heading text-lg font-semibold text-navy-900">
                Không tìm thấy danh mục #{editId}
              </h2>
              <p className="max-w-md text-sm text-body">
                Danh mục này không tồn tại hoặc đã bị xóa khỏi hệ thống.
              </p>
              <button
                type="button"
                onClick={() => navigate('/admin/categories')}
                className="btn-primary mt-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Quay lại danh sách danh mục
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">Tên danh mục</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Tour Ẩm Thực Miền Tây"
                  className="input-base"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Đường dẫn (tự động tạo nếu để trống)
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="tour-am-thuc-mien-tay"
                  className="input-base"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">Mô tả</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả ngắn gọn về nhóm danh mục tour..."
                  className="w-full rounded-md border border-border bg-white p-3 text-sm text-navy-900 focus:border-navy-900 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2.5 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => navigate('/admin/categories')}
                  className="btn-outline"
                >
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="btn-cta">
                  {saving ? 'Đang lưu...' : 'Lưu danh mục'}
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
          <h1 className="font-heading text-2xl font-bold text-navy-900">Danh mục Tour</h1>
          <p className="mt-1 text-sm text-body">
            Quản lý các nhóm danh mục tour du lịch.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-cta">
          <Plus className="h-4 w-4" />
          Thêm danh mục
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

      <div className="card-base overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
              <tr>
                <th className="px-5 py-3">Tên danh mục</th>
                <th className="px-5 py-3">Đường dẫn</th>
                <th className="px-5 py-3">Mô tả</th>
                <th className="px-5 py-3 text-right">Số tour</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-body">
                    Đang tải danh mục...
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-body">
                      <FolderOpen className="h-8 w-8 text-muted" />
                      <p className="font-medium text-navy-900">Chưa có danh mục tour nào</p>
                      <p className="text-xs text-muted">
                        Nhấn &ldquo;Thêm danh mục&rdquo; để tạo nhóm tour đầu tiên.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat.id}>
                    <td className="px-5 py-3.5 font-semibold text-navy-900">{cat.name}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-teal-800">{cat.slug}</td>
                    <td className="max-w-md truncate px-5 py-3.5 text-body">
                      {cat.description || '—'}
                    </td>
                    <td className="tabular px-5 py-3.5 text-right font-semibold text-navy-900">
                      {cat.tourCount ?? 0}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="btn-outline h-8 px-3 text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cat)}
                          className="btn-danger-outline h-8 px-3 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa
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

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa danh mục"
        description={
          deleteTarget ? (
            <span>
              Bạn có chắc chắn muốn xóa danh mục <strong>{deleteTarget.name}</strong>? Hành động này
              không thể hoàn tác.
            </span>
          ) : null
        }
        confirmLabel="Xóa danh mục"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};

