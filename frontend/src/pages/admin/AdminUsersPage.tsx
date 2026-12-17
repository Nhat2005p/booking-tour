import {
  CheckCircle2,
  Eye,
  Info,
  Lock,
  Mail,
  Phone,
  Search,
  Unlock,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { ConfirmModal } from '../../components/ConfirmModal';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { SelectDropdown } from '../../components/SelectDropdown';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/format';
import { USER_STATUS } from '../../lib/status';
import { usersService } from '../../services/users-categories.service';
import type { User, UserRole, UserStatus } from '../../types';

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [keywordInput, setKeywordInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // User detail modal (GET /admin/users/:id)
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailUser, setDetailUser] = useState<User | null>(null);

  // Confirm lock/unlock modal
  const [lockTarget, setLockTarget] = useState<User | null>(null);
  const [locking, setLocking] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(keywordInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [keywordInput]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await usersService.adminList({
        keyword: debouncedKeyword || undefined,
        role: roleFilter,
        status: statusFilter,
        page,
        size: 15,
      });
      setUsers(res.data);
      setTotalPages(res.meta.totalPages || 1);
    } catch (err) {
      setNotice({
        type: 'error',
        text: getErrorMessage(err, 'Không thể tải danh sách người dùng.'),
      });
    } finally {
      setLoading(false);
    }
  }, [debouncedKeyword, roleFilter, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (userId: number) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailUser(null);
    try {
      const user = await usersService.adminGetById(userId);
      setDetailUser(user);
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Không thể tải chi tiết người dùng.') });
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleConfirmToggleLock = async () => {
    if (!lockTarget) return;
    const nextStatus = lockTarget.status === 'LOCKED' ? 'ACTIVE' : 'LOCKED';
    setLocking(true);
    setNotice(null);
    try {
      const updated = await usersService.adminUpdateStatus(Number(lockTarget.id), nextStatus);
      setNotice({
        type: 'success',
        text:
          nextStatus === 'LOCKED'
            ? `Đã khóa tài khoản ${lockTarget.email} và thu hồi phiên đăng nhập.`
            : `Đã mở khóa tài khoản ${lockTarget.email}.`,
      });
      if (detailUser && Number(detailUser.id) === Number(lockTarget.id)) {
        setDetailUser({ ...detailUser, status: updated.status });
      }
      setLockTarget(null);
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
      setLockTarget(null);
    } finally {
      setLocking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-navy-900">Quản lý người dùng</h1>
        <p className="mt-1 text-sm text-body">
          Tra cứu tài khoản khách hàng, khóa hoặc mở khóa quyền truy cập hệ thống.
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

      <div className="card-base flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            placeholder="Tìm theo họ tên hoặc email..."
            className="input-base pl-10"
          />
        </div>
        <SelectDropdown
          value={roleFilter}
          onChange={(val) => {
            setRoleFilter(val as UserRole | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'Vai trò: Tất cả' },
            { value: 'USER', label: 'Khách hàng' },
            { value: 'ADMIN', label: 'Quản trị viên' },
          ]}
          ariaLabel="Lọc vai trò người dùng"
          className="w-48"
        />
        <SelectDropdown
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val as UserStatus | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'Trạng thái: Tất cả' },
            { value: 'ACTIVE', label: 'Đang hoạt động' },
            { value: 'INACTIVE', label: 'Chưa kích hoạt' },
            { value: 'LOCKED', label: 'Đã khóa' },
          ]}
          ariaLabel="Lọc trạng thái người dùng"
          className="w-52"
        />
        {(keywordInput || roleFilter || statusFilter) && (
          <button
            type="button"
            onClick={() => {
              setKeywordInput('');
              setDebouncedKeyword('');
              setRoleFilter('');
              setStatusFilter('');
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
                <th className="px-5 py-3">Người dùng</th>
                <th className="px-5 py-3">Số điện thoại</th>
                <th className="px-5 py-3">Vai trò</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3">Ngày tham gia</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-body">
                    Đang tải danh sách người dùng...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-body">
                      <Users className="h-8 w-8 text-muted" />
                      <p className="font-medium text-navy-900">Không tìm thấy người dùng phù hợp</p>
                      <p className="text-xs text-muted">
                        {keywordInput || roleFilter || statusFilter
                          ? 'Thử thay đổi từ khóa hoặc xóa bộ lọc đang áp dụng.'
                          : 'Chưa có tài khoản người dùng nào trong hệ thống.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-navy-900">{u.fullName}</p>
                      <p className="text-xs text-muted">{u.email}</p>
                    </td>
                    <td className="tabular px-5 py-3.5 text-body">{u.phone || '—'}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`badge-base ${
                          u.role === 'ADMIN'
                            ? 'bg-navy-900 text-ivory'
                            : 'bg-navy-100 text-navy-900'
                        }`}
                      >
                        {u.role === 'ADMIN' ? 'Quản trị viên' : 'Khách hàng'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge config={USER_STATUS[u.status]} />
                    </td>
                    <td className="tabular px-5 py-3.5 text-xs text-body">
                      {formatDate(u.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openDetail(Number(u.id))}
                          className="btn-outline h-8 px-2.5 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Chi tiết
                        </button>
                        {u.role !== 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() => setLockTarget(u)}
                            className={
                              u.status === 'LOCKED'
                                ? 'btn-outline h-8 px-3 text-xs'
                                : 'btn-danger-outline h-8 px-3 text-xs'
                            }
                          >
                            {u.status === 'LOCKED' ? (
                              <>
                                <Unlock className="h-3.5 w-3.5" />
                                Mở khóa
                              </>
                            ) : (
                              <>
                                <Lock className="h-3.5 w-3.5" />
                                Khóa
                              </>
                            )}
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

      {/* User Detail Modal (GET /admin/users/:id) */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="Hồ sơ chi tiết người dùng"
        maxWidthClass="max-w-lg"
      >
        {detailLoading ? (
          <p className="py-8 text-center text-sm text-body">Đang tải hồ sơ người dùng...</p>
        ) : !detailUser ? (
          <p className="rounded-md border border-border bg-ivory p-6 text-center text-sm text-body">
            Không có dữ liệu người dùng.
          </p>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              {detailUser.avatarUrl ? (
                <img
                  src={detailUser.avatarUrl}
                  alt={detailUser.fullName}
                  className="h-14 w-14 rounded-full border border-border object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-navy-100 text-navy-900">
                  <UserIcon className="h-6 w-6" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-heading text-lg font-bold text-navy-900">
                  {detailUser.fullName}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span
                    className={`badge-base ${
                      detailUser.role === 'ADMIN'
                        ? 'bg-navy-900 text-ivory'
                        : 'bg-navy-100 text-navy-900'
                    }`}
                  >
                    {detailUser.role === 'ADMIN' ? 'Quản trị viên' : 'Khách hàng'}
                  </span>
                  <StatusBadge config={USER_STATUS[detailUser.status]} />
                </div>
              </div>
            </div>

            <div className="divide-y divide-border rounded-md border border-border bg-ivory/60 text-sm">
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="text-muted">ID tài khoản</span>
                <span className="tabular font-mono font-semibold text-navy-900">
                  #{detailUser.id}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <Mail className="h-3.5 w-3.5" />
                  Email
                </span>
                <span className="font-medium text-navy-900">{detailUser.email}</span>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <Phone className="h-3.5 w-3.5" />
                  Số điện thoại
                </span>
                <span className="tabular font-medium text-navy-900">
                  {detailUser.phone || 'Chưa cập nhật'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="text-muted">Ngày tham gia</span>
                <span className="tabular text-navy-900">
                  {detailUser.createdAt ? formatDateTime(detailUser.createdAt) : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="text-muted">Cập nhật lần cuối</span>
                <span className="tabular text-navy-900">
                  {detailUser.updatedAt ? formatDateTime(detailUser.updatedAt) : '—'}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-border pt-4">
              {detailUser.role !== 'ADMIN' && (
                <button
                  type="button"
                  onClick={() => setLockTarget(detailUser)}
                  className={
                    detailUser.status === 'LOCKED' ? 'btn-primary' : 'btn-danger-outline'
                  }
                >
                  {detailUser.status === 'LOCKED' ? (
                    <>
                      <Unlock className="h-4 w-4" />
                      Mở khóa tài khoản
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      Khóa tài khoản
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                className="btn-outline"
              >
                Đóng
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(lockTarget)}
        title={
          lockTarget?.status === 'LOCKED' ? 'Xác nhận mở khóa tài khoản' : 'Xác nhận khóa tài khoản'
        }
        description={
          lockTarget ? (
            lockTarget.status === 'LOCKED' ? (
              <span>
                Mở khóa tài khoản <strong>{lockTarget.fullName}</strong> ({lockTarget.email}) để
                người dùng có thể đăng nhập và đặt tour trở lại?
              </span>
            ) : (
              <span>
                Khóa tài khoản <strong>{lockTarget.fullName}</strong> ({lockTarget.email})? Hệ thống
                sẽ lập tức thu hồi toàn bộ phiên đăng nhập hiện tại của người dùng này.
              </span>
            )
          ) : null
        }
        confirmLabel={lockTarget?.status === 'LOCKED' ? 'Mở khóa' : 'Khóa tài khoản'}
        variant={lockTarget?.status === 'LOCKED' ? 'primary' : 'danger'}
        loading={locking}
        onConfirm={handleConfirmToggleLock}
        onClose={() => setLockTarget(null)}
      />
    </div>
  );
};

