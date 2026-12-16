import {
  ArrowLeft,
  Calendar,
  ChevronRight,
  Compass,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Receipt,
  Tag,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { NotificationBell } from '../components/NotificationBell';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { analyticsService } from '../services/commerce.service';
import type { AdminOverviewKpis } from '../types';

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

  const { unreadCount } = useNotifications();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [overview, setOverview] = useState<AdminOverviewKpis | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    let active = true;
    analyticsService
      .getOverview()
      .then((res) => {
        if (active) setOverview(res);
      })
      .catch(() => {
        // Non-blocking badge fetch; page-level views handle their own errors
      });
    return () => {
      active = false;
    };
  }, [pathname, unreadCount]);

  const activeSection = useMemo(() => {
    if (isDashboard) {
      return { label: 'Tổng quan & Thống kê', to: '/admin', subLabel: null as string | null };
    }
    const match = ADMIN_NAV.find((item) => !item.end && pathname.startsWith(item.to));
    const subLabel = pathname.endsWith('/new')
      ? 'Thêm mới'
      : pathname.endsWith('/edit')
        ? 'Chỉnh sửa'
        : null;
    return {
      label: match?.label || 'Quản trị hệ thống',
      to: match?.to || '/admin',
      subLabel,
    };
  }, [isDashboard, pathname]);

  const getNavBadgeCount = (to: string): number => {
    if (!overview) return 0;
    if (to === '/admin/payments') {
      return overview.pendingPaymentsCount + overview.pendingRefundsCount;
    }
    if (to === '/admin/reviews') {
      return overview.pendingReviewsCount;
    }
    return 0;
  };

  return (
    <div className="flex min-h-screen bg-ivory">
      {mobileMenuOpen && (
        <div
          className="overlay-backdrop fixed inset-0 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-[272px] shrink-0 flex-col bg-navy-900 text-ivory transition-transform duration-200 lg:sticky lg:top-0 lg:z-20 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-6 py-6">
          <Logo variant="dark" showAdminTag to="/admin" />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Đóng menu quản trị"
            className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-navy-100 hover:bg-navy-700 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const badgeCount = getNavBadgeCount(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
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
                    <span className="flex-1 truncate">{item.label}</span>
                    {badgeCount > 0 && (
                      <span className="tabular inline-flex min-w-[22px] items-center justify-center rounded-full bg-gold-500 px-1.5 py-0.5 text-[11px] font-bold text-navy-900">
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </span>
                    )}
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
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu quản trị"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-white text-navy-900 transition-colors hover:bg-ivory lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <nav
              aria-label="Điều hướng quản trị"
              className="flex min-w-0 items-center gap-1.5 text-xs"
            >
              <Link to="/admin" className="shrink-0 font-medium text-muted hover:text-navy-900">
                Quản trị
              </Link>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted" />
              {activeSection.subLabel ? (
                <>
                  <Link
                    to={activeSection.to}
                    className="truncate font-medium text-muted hover:text-navy-900"
                  >
                    {activeSection.label}
                  </Link>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted" />
                  <span className="shrink-0 font-semibold text-navy-900">
                    {activeSection.subLabel}
                  </span>
                </>
              ) : (
                <span className="truncate font-semibold text-navy-900">{activeSection.label}</span>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <NotificationBell />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

