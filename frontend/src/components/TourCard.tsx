import { Clock, Heart, MapPin, Star } from 'lucide-react';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { formatDuration, formatVND, getTourCoverImage } from '../lib/format';
import type { Tour } from '../types';

interface TourCardProps {
  tour: Tour;
}

export const TourCard: React.FC<TourCardProps> = ({ tour }) => {
  const { user, favoriteIds, toggleFavorite } = useAuth();
  const navigate = useNavigate();
  const [toggling, setToggling] = useState(false);

  const isFavorited = favoriteIds.has(Number(tour.id));
  const coverUrl = getTourCoverImage(tour);

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/auth/login');
      return;
    }
    if (toggling) return;
    setToggling(true);
    try {
      await toggleFavorite(Number(tour.id));
    } finally {
      setToggling(false);
    }
  };

  return (
    <Link
      to={`/tours/${tour.slug}`}
      className="group flex flex-col overflow-hidden rounded-md border border-border bg-white transition-colors hover:border-navy-900"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-100">
        <img
          src={coverUrl}
          alt={tour.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        {tour.category?.name && (
          <span className="absolute left-3 top-3 rounded-sm bg-white px-2.5 py-1 text-xs font-medium text-navy-900 border border-border">
            {tour.category.name}
          </span>
        )}
        <button
          type="button"
          onClick={handleToggleFavorite}
          disabled={toggling}
          aria-label={isFavorited ? 'Bỏ lưu tour yêu thích' : 'Lưu vào tour yêu thích'}
          className={`absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-white transition-colors hover:bg-ivory ${
            isFavorited ? 'text-red-600' : 'text-navy-900'
          }`}
        >
          <Heart className={`h-4 w-4 ${isFavorited ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 font-heading text-lg font-semibold leading-snug text-navy-900 group-hover:text-navy-700">
          {tour.title}
        </h3>

        <div className="mt-3 space-y-1.5 text-sm text-body">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 shrink-0 text-teal-800" />
            <span className="truncate">
              {tour.departureLocation} → {tour.destination}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 shrink-0 text-navy-700" />
              {formatDuration(tour.durationDays)}
            </span>
            {tour.reviewSummary && tour.reviewSummary.totalReviews > 0 ? (
              <span className="tabular inline-flex items-center gap-1 text-sm font-medium text-navy-900">
                <Star className="h-4 w-4 fill-current text-gold-star" />
                {tour.reviewSummary.averageRating.toFixed(1)}
              </span>
            ) : (
              <span className="text-xs font-medium text-muted">Mới ra mắt</span>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-end justify-between border-t border-border pt-4">
          <div>
            <p className="text-xs text-muted">Giá từ</p>
            <p className="tabular font-heading text-lg font-bold text-navy-900">
              {formatVND(tour.basePrice)}
            </p>
          </div>
          <span className="text-sm font-medium text-teal-800 group-hover:underline">
            Xem chi tiết →
          </span>
        </div>
      </div>
    </Link>
  );
};

