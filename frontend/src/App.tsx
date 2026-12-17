import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { AccountLayout } from './layouts/AccountLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { MainLayout } from './layouts/MainLayout';
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage';
import { AdminReviewsPage } from './pages/admin/AdminReviewsPage';
import { AdminSchedulesPage } from './pages/admin/AdminSchedulesPage';
import { AdminToursPage } from './pages/admin/AdminToursPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminVouchersPage } from './pages/admin/AdminVouchersPage';
import { AuthPage } from './pages/public/AuthPage';
import { CheckoutPage } from './pages/public/CheckoutPage';
import { HomePage } from './pages/public/HomePage';
import { PoliciesPage } from './pages/public/PoliciesPage';
import { TourDetailPage } from './pages/public/TourDetailPage';
import { ToursPage } from './pages/public/ToursPage';
import { VnpayReturnPage } from './pages/public/VnpayReturnPage';
import { FavoritesPage } from './pages/user/FavoritesPage';
import { MyBookingsPage } from './pages/user/MyBookingsPage';
import { ProfilePage } from './pages/user/ProfilePage';

const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-body">
        Đang tải thông tin tài khoản...
      </div>
    );
  }
  if (!user) {
    const target = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/auth/login?redirect=${encodeURIComponent(target)}`} replace />;
  }
  return children;
};

const RequireAdmin: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory text-sm text-body">
        Đang xác thực quyền Quản trị viên...
      </div>
    );
  }
  if (!user) return <Navigate to="/auth/login" replace />;
  if (user.role !== 'ADMIN') return <Navigate to="/" replace />;
  return children;
};

const RedirectToTours: React.FC = () => {
  const location = useLocation();
  return <Navigate to={`/tours${location.search}${location.hash}`} replace />;
};

const RedirectLegacyAuth: React.FC = () => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const tab = params.get('tab');
  params.delete('tab');
  const nextQuery = params.toString();
  const suffix = nextQuery ? `?${nextQuery}` : '';
  if (tab === 'register') return <Navigate to={`/auth/register${suffix}`} replace />;
  if (tab === 'forgot') return <Navigate to={`/auth/forgot-password${suffix}`} replace />;
  if (tab === 'activate') return <Navigate to={`/auth/verify${suffix}`} replace />;
  return <Navigate to={`/auth/login${suffix}`} replace />;
};

const ScrollToTop: React.FC = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <NotificationProvider>
          <Routes>
          <Route path="/auth" element={<RedirectLegacyAuth />} />
          <Route path="/auth/login" element={<AuthPage view="login" />} />
          <Route path="/auth/register" element={<AuthPage view="register" />} />
          <Route path="/auth/forgot-password" element={<AuthPage view="forgot" />} />
          <Route path="/auth/verify" element={<AuthPage view="verify" />} />

          <Route element={<MainLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/tours" element={<ToursPage />} />
            <Route path="/tour" element={<RedirectToTours />} />
            <Route path="/tours/:slug" element={<TourDetailPage />} />
            <Route
              path="/checkout"
              element={
                <RequireAuth>
                  <CheckoutPage />
                </RequireAuth>
              }
            />
            <Route path="/policies" element={<PoliciesPage />} />
            <Route path="/chinh-sach" element={<Navigate to="/policies" replace />} />
            <Route path="/payment/vnpay-return" element={<VnpayReturnPage />} />

            <Route
              path="/account"
              element={
                <RequireAuth>
                  <AccountLayout />
                </RequireAuth>
              }
            >
              <Route index element={<Navigate to="/account/bookings" replace />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="bookings" element={<MyBookingsPage />} />
              <Route path="favorites" element={<FavoritesPage />} />
            </Route>
          </Route>

          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="categories/new" element={<AdminCategoriesPage />} />
            <Route path="categories/:id/edit" element={<AdminCategoriesPage />} />
            <Route path="tours" element={<AdminToursPage />} />
            <Route path="tours/new" element={<AdminToursPage />} />
            <Route path="tours/:id/edit" element={<AdminToursPage />} />
            <Route path="schedules" element={<AdminSchedulesPage />} />
            <Route path="schedules/new" element={<AdminSchedulesPage />} />
            <Route path="schedules/:id/edit" element={<AdminSchedulesPage />} />
            <Route path="vouchers" element={<AdminVouchersPage />} />
            <Route path="vouchers/new" element={<AdminVouchersPage />} />
            <Route path="vouchers/:id/edit" element={<AdminVouchersPage />} />
            <Route path="bookings" element={<AdminBookingsPage />} />
            <Route path="payments" element={<AdminPaymentsPage />} />
            <Route path="reviews" element={<AdminReviewsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;

