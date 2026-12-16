import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import React from 'react';
import { Modal } from './Modal';

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  variant = 'danger',
  loading = false,
  onConfirm,
  onClose,
}) => {
  const handleClose = () => {
    if (loading) return;
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title={title} maxWidthClass="max-w-md">
      <div className="space-y-5">
        <div
          className={`flex items-start gap-3 rounded-md border p-4 text-sm leading-relaxed ${
            variant === 'danger'
              ? 'border-red-600 bg-red-100 text-red-800'
              : 'border-border bg-ivory text-navy-900'
          }`}
        >
          {variant === 'danger' ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-800" />
          )}
          <div className="min-w-0 flex-1">{description}</div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-border pt-4">
          <button
            type="button"
            disabled={loading}
            onClick={handleClose}
            className="btn-outline"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onConfirm()}
            className={variant === 'danger' ? 'btn-danger-solid' : 'btn-primary'}
          >
            {loading ? 'Đang xử lý...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
};

