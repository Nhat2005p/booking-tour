import {
  ArrowLeft,
  Calendar,
  Compass,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Receipt,
  Tag,
  Users,
} from 'lucide-react';
import React from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { NotificationBell } from '../components/NotificationBell';
import { useAuth } from '../contexts/AuthContext';

const ADMIN_NAV = [
  { to: '/admin', label: 'Tổng quan & Thống kê', icon: LayoutDashboard, end: true },
  { to: '/admin/categories', label: 'Danh mục Tour', icon: FolderTree },
  { to: '/admin/tours', label: 'Quản lý Tour & Ảnh', icon: Compass },
  { to: '/admin/schedules', label: 'Đợt khởi hành', icon: Calendar },
  { to: '/admin/vouchers', label: 'Mã giảm giá (Voucher)', icon: Tag },
  { to: '/admin/bookings', label: 'Đơn đặt tour', icon: Receipt },
  { to: '/admin/payments', label: 'Thanh toán & Hoàn tiền', icon: CreditCard },
  { to: '/admin/reviews', label: 'Kiểm duyệt đánh giá', icon: MessageSquare },
  { to: '/admin/users', label: 'Quản lý người dùng', icon: Users },
];

export const AdminLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isDashboard = pathname === '/admin' || pathname === '/admin/';

  const handleLogout = async () => {
    await logout();
    navigate('/auth/login');
  };

  return (
    <div className="flex min-h-screen bg-ivory">
      <aside className="sticky top-0 flex h-screen w-[264px] shrink-0 flex-col bg-navy-900 text-ivory">
        <div className="flex items-center justify-between gap-2 px-6 py-6">
          <Logo variant="dark" showAdminTag to="/admin" />
          {!isDashboard && <NotificationBell />}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex items-center gap-3 rounded-md px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-navy-700 text-ivory'
                      : 'text-navy-100 hover:bg-navy-700 hover:text-ivory'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gold-500" />
                    )}
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-navy-700 p-4">
          <Link
            to="/"
            className="mb-3 flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-navy-100 transition-colors hover:bg-navy-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Về trang Khách hàng
          </Link>
          <div className="flex items-center justify-between gap-2 rounded-md bg-navy-700 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ivory">
                {user?.fullName || 'Quản trị viên'}
              </p>
              <p className="truncate text-xs text-navy-100">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-navy-100 hover:bg-navy-900"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-[1320px] flex-1 p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

