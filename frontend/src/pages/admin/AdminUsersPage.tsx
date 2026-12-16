import { CheckCircle2, Info, Lock, Search, Unlock } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { Pagination } from '../../components/Pagination';
import { SelectDropdown } from '../../components/SelectDropdown';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { USER_STATUS } from '../../lib/status';
import { usersService } from '../../services/users-categories.service';
import type { User, UserStatus } from '../../types';

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await usersService.adminList({
        keyword: keyword.trim() || undefined,
        status: statusFilter,
        page,
        size: 15,
      });
      setUsers(res.data);
      setTotalPages(res.meta.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [keyword, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleLock = async (u: User) => {
    const nextStatus = u.status === 'LOCKED' ? 'ACTIVE' : 'LOCKED';
    setNotice(null);
    try {
      await usersService.adminUpdateStatus(Number(u.id), nextStatus);
      setNotice({
        type: 'success',
        text:
          nextStatus === 'LOCKED'
            ? `Đã khóa tài khoản ${u.email} và thu hồi phiên đăng nhập.`
            : `Đã mở khóa tài khoản ${u.email}.`,
      });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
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

      <div className="card-base flex flex-wrap gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo họ tên hoặc email..."
            className="input-base pl-10"
          />
        </div>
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
          className="w-56"
        />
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
                      {u.role !== 'ADMIN' && (
                        <button
                          type="button"
                          onClick={() => void handleToggleLock(u)}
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
                              Khóa tài khoản
                            </>
                          )}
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

