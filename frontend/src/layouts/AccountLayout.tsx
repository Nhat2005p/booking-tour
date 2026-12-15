import { Heart, LogOut, Receipt, User as UserIcon } from 'lucide-react';
import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export const AccountLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  if (!user) return null;

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-md px-4 py-3 text-sm font-medium transition-colors ${
      isActive ? 'bg-navy-900 text-ivory' : 'text-navy-900 hover:bg-ivory'
    }`;

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-10">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="card-base p-5">
            <div className="flex items-center gap-3 border-b border-border pb-5">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-12 w-12 rounded-full border border-border object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-900 font-heading text-base font-bold text-ivory">
                  {user.fullName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate font-heading text-base font-semibold text-navy-900">
                  {user.fullName}
                </p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
            </div>

            <nav className="mt-4 space-y-1.5">
              <NavLink to="/account/profile" className={navLinkClass}>
                <UserIcon className="h-4 w-4" />
                Hồ sơ & Đổi mật khẩu
              </NavLink>
              {user.role === 'USER' && (
                <NavLink to="/account/bookings" className={navLinkClass}>
                  <Receipt className="h-4 w-4" />
                  Đơn đặt tour của tôi
                </NavLink>
              )}
              <NavLink to="/account/favorites" className={navLinkClass}>
                <Heart className="h-4 w-4" />
                Tour yêu thích
              </NavLink>
            </nav>

            <div className="mt-6 border-t border-border pt-4">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-md px-4 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-100"
              >
                <LogOut className="h-4 w-4" />
                Đăng xuất
              </button>
            </div>
          </div>
        </aside>

        <section className="lg:col-span-9">
          <Outlet />
        </section>
      </div>
    </div>
  );
};

