import { CheckCircle2, EyeOff, Info, Star } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { Pagination } from '../../components/Pagination';
import { SelectDropdown } from '../../components/SelectDropdown';
import { StatusBadge } from '../../components/StatusBadge';
import { getErrorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { REVIEW_STATUS } from '../../lib/status';
import { reviewsService } from '../../services/commerce.service';
import type { Review, ReviewStatus } from '../../types';

export const AdminReviewsPage: React.FC = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [statusFilter, setStatusFilter] = useState<ReviewStatus | ''>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reviewsService.listAdmin({ page, limit: 12, status: statusFilter });
      setReviews(res.data);
      setTotalPages(res.meta.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleModerate = async (id: number, status: 'APPROVED' | 'HIDDEN') => {
    setNotice(null);
    try {
      await reviewsService.adminModerate(id, status);
      setNotice({
        type: 'success',
        text:
          status === 'APPROVED'
            ? 'Đã duyệt hiển thị đánh giá trên trang Tour.'
            : 'Đã ẩn đánh giá khỏi trang công khai.',
      });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err) });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-navy-900">Kiểm duyệt đánh giá</h1>
        <p className="mt-1 text-sm text-body">
          Duyệt hoặc ẩn đánh giá từ khách hàng đã hoàn thành chuyến đi.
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

      <div className="card-base p-4">
        <SelectDropdown
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val as ReviewStatus | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'Trạng thái: Tất cả' },
            { value: 'PENDING', label: 'Chờ duyệt' },
            { value: 'APPROVED', label: 'Đã hiển thị' },
            { value: 'HIDDEN', label: 'Đã ẩn' },
          ]}
          ariaLabel="Lọc trạng thái đánh giá"
          className="w-56"
        />
      </div>

      <div className="card-base overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-ivory text-xs font-medium text-navy-900">
              <tr>
                <th className="px-5 py-3">Khách hàng</th>
                <th className="px-5 py-3">Tour</th>
                <th className="px-5 py-3">Đánh giá</th>
                <th className="px-5 py-3">Nội dung</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Kiểm duyệt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-body">
                    Đang tải đánh giá...
                  </td>
                </tr>
              ) : reviews.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-body">
                    Chưa có đánh giá nào.
                  </td>
                </tr>
              ) : (
                reviews.map((rev) => (
                  <tr key={rev.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-navy-900">{rev.user?.fullName || '—'}</p>
                      <p className="tabular text-xs text-muted">{formatDate(rev.createdAt)}</p>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-navy-900">
                      {rev.tour?.title || `Tour #${rev.tourId}`}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="tabular inline-flex items-center gap-1 font-semibold text-navy-900">
                        <Star className="h-4 w-4 fill-current text-gold-star" />
                        {rev.rating}/5
                      </span>
                    </td>
                    <td className="max-w-md px-5 py-3.5 text-body">{rev.comment}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge config={REVIEW_STATUS[rev.status]} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {rev.status !== 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => void handleModerate(Number(rev.id), 'APPROVED')}
                            className="btn-primary h-8 px-3 text-xs"
                          >
                            Duyệt hiển thị
                          </button>
                        )}
                        {rev.status !== 'HIDDEN' && (
                          <button
                            type="button"
                            onClick={() => void handleModerate(Number(rev.id), 'HIDDEN')}
                            className="btn-outline h-8 px-3 text-xs"
                          >
                            <EyeOff className="h-3.5 w-3.5" />
                            Ẩn
                          </button>
                        )}
                      </div>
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

