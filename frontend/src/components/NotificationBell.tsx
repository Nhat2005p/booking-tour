import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { useNotifications } from '../contexts/NotificationContext';
import { formatDateTime } from '../lib/format';

export const NotificationBell: React.FC = () => {
  const { connected, notifications, unreadCount, markAllRead, clearAll } = useNotifications();
  const [open, setOpen] = useState(false);

  const toggleOpen = () => {
    setOpen((prev) => {
      if (!prev && unreadCount > 0) {
        markAllRead();
      }
      return !prev;
    });
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label="Thông báo thời gian thực"
        title={connected ? 'Thông báo Realtime (Đã kết nối)' : 'Thông báo Realtime'}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-navy-900 transition-colors hover:bg-ivory"
      >
        <Bell className="h-4 w-4" />
        <span
          className={`absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
            connected ? 'bg-teal-500' : 'bg-stone-400'
          }`}
        />
        {unreadCount > 0 && (
          <span className="tabular absolute -right-1 -top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="shadow-popover absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-md border border-border bg-white">
            <div className="flex items-center justify-between border-b border-border bg-ivory px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="font-heading text-sm font-semibold text-navy-900">
                  Thông báo Realtime
                </span>
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    connected ? 'bg-teal-500' : 'bg-stone-400'
                  }`}
                />
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={markAllRead}
                  title="Đánh dấu đã đọc"
                  className="inline-flex h-7 w-7 items-center justify-center rounded text-body hover:bg-white hover:text-navy-900"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={clearAll}
                  title="Xóa danh sách"
                  className="inline-flex h-7 w-7 items-center justify-center rounded text-body hover:bg-white hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="max-h-80 divide-y divide-border overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-muted">
                  Chưa có thông báo mới. Hệ thống sẽ cập nhật trực tiếp khi có đơn đặt tour hoặc xác
                  nhận thanh toán.
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`px-4 py-3 text-xs ${n.read ? 'bg-white' : 'bg-gold-100/40'}`}
                  >
                    <p className="font-semibold text-navy-900">{n.title}</p>
                    <p className="mt-0.5 leading-relaxed text-body">{n.message}</p>
                    <p className="tabular mt-1 text-[11px] text-muted">
                      {formatDateTime(n.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
