import { Heart } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pagination } from '../../components/Pagination';
import { TourCard } from '../../components/TourCard';
import { useAuth } from '../../contexts/AuthContext';
import { favoritesService } from '../../services/commerce.service';
import type { FavoriteItem } from '../../types';

export const FavoritesPage: React.FC = () => {
  const { favoriteIds } = useAuth();
  const [items, setItems] = useState<FavoriteItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadFavorites = useCallback(async () => {
    setLoading(true);
    try {
      const res = await favoritesService.listMe({ page, limit: 9 });
      setItems(res.data);
      setTotalPages(res.meta.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadFavorites();
  }, [loadFavorites]);

  const visibleItems = useMemo(
    () => items.filter((fav) => favoriteIds.has(Number(fav.tourId))),
    [items, favoriteIds],
  );

  useEffect(() => {
    if (!loading && items.length > 0 && visibleItems.length === 0 && page > 1) {
      setPage((p) => Math.max(1, p - 1));
    }
  }, [loading, items.length, visibleItems.length, page]);

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold text-navy-900">Tour yêu thích</h1>
        <p className="mt-1 text-sm text-body">
          Danh sách những hành trình bạn đã lưu để dễ dàng xem lại sau.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-md border border-border bg-white" />
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="card-base flex flex-col items-center justify-center px-6 py-16 text-center">
          <Heart className="h-10 w-10 text-muted" />
          <h3 className="mt-4 font-heading text-lg font-semibold text-navy-900">
            Bạn chưa lưu tour yêu thích nào
          </h3>
          <p className="mt-1 text-sm text-body">
            Bấm biểu tượng trái tim trên bất kỳ tour nào để thêm vào danh sách yêu thích.
          </p>
          <Link to="/tours" className="btn-cta mt-5">
            Khám phá Tour
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems.map((fav) => (
              <TourCard key={fav.tourId} tour={fav.tour} />
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
};

