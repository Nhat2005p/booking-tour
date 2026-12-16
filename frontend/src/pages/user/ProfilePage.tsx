import { Camera, CheckCircle2, Eye, EyeOff, Info, Lock } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getErrorMessage } from '../../lib/api';
import { usersService } from '../../services/users-categories.service';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setFullName(user?.fullName || '');
    setPhone(user?.phone || '');
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setProfileSaving(true);
    try {
      await usersService.updateMe({ fullName: fullName.trim(), phone: phone.trim() });
      await refreshUser();
      setNotice({ type: 'success', text: 'Đã lưu thay đổi thông tin hồ sơ.' });
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNotice(null);
    setAvatarUploading(true);
    try {
      await usersService.uploadAvatar(file);
      await refreshUser();
      setNotice({ type: 'success', text: 'Đã cập nhật ảnh đại diện thành công.' });
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Ảnh phải là JPG/PNG/WEBP ≤ 5MB.') });
    } finally {
      setAvatarUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (newPassword !== confirmPassword) {
      setNotice({ type: 'error', text: 'Mật khẩu xác nhận không khớp với mật khẩu mới.' });
      return;
    }
    setPasswordSaving(true);
    try {
      await usersService.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setNotice({ type: 'success', text: 'Đã cập nhật mật khẩu thành công.' });
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setPasswordSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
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

      {/* Profile Card matching Stitch Screen 5 */}
      <div className="card-base p-6">
        <h1 className="font-heading text-2xl font-bold text-navy-900">Hồ sơ cá nhân</h1>
        <p className="mt-1 text-sm text-body">
          Quản lý thông tin tài khoản để việc đặt tour và liên hệ nhanh hơn.
        </p>

        {/* Avatar Row */}
        <div className="mt-6 flex flex-wrap items-center gap-5 border-b border-border pb-6">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              className="h-20 w-20 rounded-full border border-border object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-navy-900 font-heading text-2xl font-bold text-ivory">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
          )}

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleUploadAvatar}
              className="hidden"
            />
            <button
              type="button"
              disabled={avatarUploading}
              onClick={() => fileInputRef.current?.click()}
              className="btn-outline h-10 px-4"
            >
              <Camera className="h-4 w-4" />
              {avatarUploading ? 'Đang tải lên...' : 'Tải ảnh lên'}
            </button>
            <p className="mt-2 text-xs text-muted">Định dạng JPG, PNG hoặc WEBP, tối đa 5MB.</p>
          </div>
        </div>

        {/* Personal Details Form */}
        <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-900">Họ và tên</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-base"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-900">Email</label>
              <div className="relative">
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="input-base bg-ivory text-body"
                />
                <span className="badge-base absolute right-2.5 top-1/2 -translate-y-1/2 bg-teal-100 text-teal-800">
                  Đã xác minh
                </span>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-900">
                Số điện thoại
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0901234567"
                className="input-base"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={profileSaving} className="btn-cta">
              {profileSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
            <button
              type="button"
              onClick={() => {
                setFullName(user.fullName);
                setPhone(user.phone || '');
              }}
              className="btn-outline"
            >
              Hủy
            </button>
          </div>
        </form>
      </div>

      {/* Change Password Card */}
      <div className="card-base p-6">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-navy-900" />
          <h2 className="font-heading text-xl font-semibold text-navy-900">Đổi mật khẩu</h2>
        </div>

        <form onSubmit={handleChangePassword} className="mt-5 max-w-lg space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-900">
              Mật khẩu hiện tại
            </label>
            <div className="relative">
              <input
                type={showCurrentPw ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="input-base pr-11"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((s) => !s)}
                aria-label={showCurrentPw ? 'Ẩn mật khẩu hiện tại' : 'Hiện mật khẩu hiện tại'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-navy-900"
              >
                {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-900">Mật khẩu mới</label>
            <div className="relative">
              <input
                type={showNewPw ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự"
                className="input-base pr-11"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((s) => !s)}
                aria-label={showNewPw ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-navy-900"
              >
                {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-900">
              Nhập lại mật khẩu mới
            </label>
            <div className="relative">
              <input
                type={showConfirmPw ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input-base pr-11"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw((s) => !s)}
                aria-label={showConfirmPw ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-navy-900"
              >
                {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={passwordSaving} className="btn-primary">
            {passwordSaving ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
          </button>
        </form>
      </div>
    </div>
  );
};

