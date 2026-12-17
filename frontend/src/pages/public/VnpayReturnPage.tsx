import { CheckCircle2, Info, Loader2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getErrorMessage } from '../../lib/api';
import { paymentsService } from '../../services/commerce.service';

export const VnpayReturnPage: React.FC = () => {
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    success: boolean;
    message: string;
    paymentCode?: string;
    transactionRef?: string;
    bookingCode?: string;
    bookingStatus?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      try {
        const res = await paymentsService.verifyVnpayReturn(location.search);
        if (active) setResult(res);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Không thể xác thực giao dịch VNPay.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [location.search]);

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <div className="rounded-xl border border-border bg-white p-8 text-center shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <Loader2 className="h-10 w-10 animate-spin text-navy-900" />
            <p className="text-sm font-medium text-body">
              Đang xác thực kết quả giao dịch từ VNPay Sandbox...
            </p>
          </div>
        ) : error || !result?.success ? (
          <div className="space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600">
              <Info className="h-7 w-7" />
            </div>
            <h1 className="font-heading text-xl font-bold text-navy-900">
              Thanh toán VNPay chưa thành công
            </h1>
            <p className="text-sm text-body">
              {error || result?.message || 'Giao dịch đã bị hủy hoặc không hợp lệ.'}
            </p>
            {result?.bookingCode && (
              <p className="text-xs text-muted">Mã đơn: {result.bookingCode}</p>
            )}
            <div className="pt-2">
              <Link to="/account/bookings" className="btn-cta inline-flex">
                Quay lại đơn đặt tour
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-100 text-teal-800">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h1 className="font-heading text-xl font-bold text-navy-900">
              Thanh toán VNPay thành công!
            </h1>
            <p className="text-sm text-body">
              Đơn <strong>{result.bookingCode}</strong> đã được tự động xác nhận với trạng thái{' '}
              <strong>{result.bookingStatus}</strong>.
            </p>
            <div className="rounded-md border border-border bg-ivory p-3 text-left text-xs text-body space-y-1">
              <div>
                Mã thanh toán: <strong className="text-navy-900">{result.paymentCode}</strong>
              </div>
              {result.transactionRef && (
                <div>
                  Mã giao dịch VNPay:{' '}
                  <strong className="text-navy-900">{result.transactionRef}</strong>
                </div>
              )}
            </div>
            <div className="pt-2">
              <Link to="/account/bookings" className="btn-cta inline-flex">
                Xem đơn đặt tour của tôi
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
