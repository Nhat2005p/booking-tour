import { Heart, LayoutDashboard, LogOut, Receipt, User as UserIcon } from 'lucide-react';
import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { NotificationBell } from '../components/NotificationBell';
import { useAuth } from '../contexts/AuthContext';

export const MainLayout: React.FC = () => {
  const { user, favoriteIds, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/');
  };

  const handleGoHome = (e: React.MouseEvent) => {
    if (location.pathname === '/') {
      e.preventDefault();
      if (location.hash) {
        navigate('/', { replace: true });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleGoDestinations = (e: React.MouseEvent) => {
    if (location.pathname === '/') {
      e.preventDefault();
      if (location.hash !== '#danh-muc') {
        navigate('/#danh-muc', { replace: true });
      }
      const el = document.getElementById('danh-muc');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  const isHomeRootActive = location.pathname === '/' && location.hash !== '#danh-muc';
  const isDestinationsActive = location.pathname === '/' && location.hash === '#danh-muc';

  return (
    <div className="flex min-h-screen flex-col bg-ivory">
      <header className="sticky top-0 z-40 border-b border-border bg-white">
        <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between px-6">
          <div className="flex items-center gap-10">
            <Logo variant="light" />
            <nav className="hidden items-center gap-6 md:flex">
              <Link
                to="/"
                onClick={handleGoHome}
                className={`py-1 text-sm font-medium transition-colors ${
                  isHomeRootActive
                    ? 'border-b-2 border-navy-900 text-navy-900'
                    : 'text-body hover:text-navy-900'
                }`}
              >
                Khám phá Tour
              </Link>
              <Link
                to="/#danh-muc"
                onClick={handleGoDestinations}
                className={`py-1 text-sm font-medium transition-colors ${
                  isDestinationsActive
                    ? 'border-b-2 border-navy-900 text-navy-900'
                    : 'text-body hover:text-navy-900'
                }`}
              >
                Điểm đến
              </Link>
              <NavLink
                to="/chinh-sach"
                className={({ isActive }) =>
                  `py-1 text-sm font-medium transition-colors ${
                    isActive
                      ? 'border-b-2 border-navy-900 text-navy-900'
                      : 'text-body hover:text-navy-900'
                  }`
                }
              >
                Chính sách & Hỗ trợ
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user && <NotificationBell />}
            <Link
              to={user ? '/account/favorites' : '/auth'}
              aria-label="Tour yêu thích"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-navy-900 transition-colors hover:bg-ivory"
            >
              <Heart className="h-4 w-4" />
              {favoriteIds.size > 0 && (
                <span className="tabular absolute -right-1 -top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-gold-500 px-1 text-[11px] font-bold text-navy-900">
                  {favoriteIds.size}
                </span>
              )}
            </Link>

            {!user ? (
              <>
                <Link
                  to="/auth?tab=register"
                  className="hidden rounded-md px-4 py-2 text-sm font-medium text-navy-900 transition-colors hover:bg-navy-100 sm:inline-flex"
                >
                  Đăng ký
                </Link>
                <Link to="/auth" className="btn-primary h-10 px-5">
                  Đăng nhập
                </Link>
              </>
            ) : (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  className="inline-flex h-10 items-center gap-2.5 rounded-full border border-border bg-white pl-1.5 pr-4 text-sm font-medium text-navy-900 transition-colors hover:bg-ivory"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.fullName}
                      className="h-7 w-7 rounded-full object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-ivory">
                      {user.fullName.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="max-w-[140px] truncate">{user.fullName}</span>
                </button>

                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                    <div className="shadow-popover absolute right-0 z-50 mt-2 w-60 rounded-md border border-border bg-white p-2">
                      <div className="border-b border-border px-3 py-2">
                        <p className="truncate text-sm font-semibold text-navy-900">
                          {user.fullName}
                        </p>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>

                      {user.role === 'ADMIN' && (
                        <Link
                          to="/admin"
                          onClick={() => setMenuOpen(false)}
                          className="mt-1 flex items-center gap-2.5 rounded-sm px-3 py-2 text-sm font-medium text-navy-900 hover:bg-navy-100"
                        >
                          <LayoutDashboard className="h-4 w-4" />
                          Bảng điều khiển Quản trị
                        </Link>
                      )}

                      <Link
                        to="/account/profile"
                        onClick={() => setMenuOpen(false)}
                        className="mt-1 flex items-center gap-2.5 rounded-sm px-3 py-2 text-sm text-navy-900 hover:bg-ivory"
                      >
                        <UserIcon className="h-4 w-4" />
                        Hồ sơ cá nhân
                      </Link>
                      {user.role === 'USER' && (
                        <Link
                          to="/account/bookings"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-sm px-3 py-2 text-sm text-navy-900 hover:bg-ivory"
                        >
                          <Receipt className="h-4 w-4" />
                          Đơn đặt tour của tôi
                        </Link>
                      )}
                      <Link
                        to="/account/favorites"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-sm px-3 py-2 text-sm text-navy-900 hover:bg-ivory"
                      >
                        <Heart className="h-4 w-4" />
                        Tour yêu thích
                      </Link>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-1 flex w-full items-center gap-2.5 rounded-sm border-t border-border px-3 py-2 pt-2.5 text-sm font-medium text-red-600 hover:bg-red-100"
                      >
                        <LogOut className="h-4 w-4" />
                        Đăng xuất
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-border bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-6 px-6 py-10 md:flex-row md:items-center">
          <div>
            <Logo variant="light" />
            <p className="mt-2 text-sm text-body">
              Khám phá những hành trình chọn lọc khắp Việt Nam cùng TourNow.
            </p>
            <p className="tabular mt-1.5 text-xs text-muted">
              Hotline: 1900 6868 (08:00 – 21:00) · Email: hotro@tournow.vn
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm font-medium text-navy-900">
            <Link to="/chinh-sach#dat-coc" className="transition-colors hover:text-teal-800 hover:underline">
              Chính sách đặt cọc
            </Link>
            <Link to="/chinh-sach#hoan-huy" className="transition-colors hover:text-teal-800 hover:underline">
              Chính sách hoàn hủy
            </Link>
            <Link to="/chinh-sach#ho-tro" className="transition-colors hover:text-teal-800 hover:underline">
              Hỗ trợ khách hàng
            </Link>
            <Link to="/chinh-sach#dieu-khoan" className="transition-colors hover:text-teal-800 hover:underline">
              Điều khoản & Bảo mật
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

