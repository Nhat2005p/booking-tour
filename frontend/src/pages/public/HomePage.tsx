import { Calendar, Compass, Search, SlidersHorizontal, X } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Pagination } from '../../components/Pagination';
import { TourCard } from '../../components/TourCard';
import { formatVND } from '../../lib/format';
import { toursService, type PublicToursParams } from '../../services/tours-schedules.service';
import { categoriesService } from '../../services/users-categories.service';
import type { Category, Tour } from '../../types';

const PRICE_PRESETS = [
  { label: 'Tất cả mức giá', max: '' },
  { label: 'Dưới 3.500.000 ₫', max: '3500000' },
  { label: 'Dưới 5.500.000 ₫', max: '5500000' },
  { label: 'Dưới 8.000.000 ₫', max: '8000000' },
];

export const HomePage: React.FC = () => {
  const location = useLocation();
  const [categories, setCategories] = useState<Category[]>([]);
  const [departureOptions, setDepartureOptions] = useState<string[]>([]);
  const [destinationOptions, setDestinationOptions] = useState<string[]>([]);
  const [tours, setTours] = useState<Tour[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 9, totalItems: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [departureLocation, setDepartureLocation] = useState('');
  const [destination, setDestination] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [departureDateFrom, setDepartureDateFrom] = useState('');
  const [departureDateTo, setDepartureDateTo] = useState('');
  const [sortOption, setSortOption] = useState<'newest' | 'price_asc' | 'price_desc' | 'duration'>(
    'newest',
  );
  const [page, setPage] = useState(1);

  const loadCategories = useCallback(async () => {
    try {
      const data = await categoriesService.listPublic();
      setCategories(data);
    } catch {
      // Categories list stays empty on failure
    }
  }, []);

  const loadFilterOptions = useCallback(async () => {
    try {
      const filters = await toursService.getPublicFilters();
      setDepartureOptions(filters.departureLocations);
      setDestinationOptions(filters.destinations);
    } catch {
      // Fallback handled from loaded tours
    }
  }, []);

  const loadTours = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: PublicToursParams = {
        page,
        limit: 9,
      };
      if (searchInput.trim()) params.search = searchInput.trim();
      if (categoryId) params.categoryId = categoryId;
      if (departureLocation.trim()) params.departureLocation = departureLocation.trim();
      if (destination.trim()) params.destination = destination.trim();
      if (minPrice) params.minPrice = Number(minPrice);
      if (maxPrice) params.maxPrice = Number(maxPrice);
      if (departureDateFrom) params.departureDateFrom = departureDateFrom;
      if (departureDateTo) params.departureDateTo = departureDateTo;

      if (sortOption === 'newest') {
        params.sortBy = 'createdAt';
        params.sortOrder = 'DESC';
      } else if (sortOption === 'price_asc') {
        params.sortBy = 'basePrice';
        params.sortOrder = 'ASC';
      } else if (sortOption === 'price_desc') {
        params.sortBy = 'basePrice';
        params.sortOrder = 'DESC';
      } else {
        params.sortBy = 'durationDays';
        params.sortOrder = 'ASC';
      }

      const res = await toursService.searchPublic(params);
      setTours(res.data);
      setMeta({
        page: res.meta.page,
        limit: res.meta.limit,
        totalItems: res.meta.totalItems,
        totalPages: res.meta.totalPages,
      });
    } catch {
      setError('Không thể tải danh sách tour. Vui lòng kiểm tra kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }, [
    page,
    searchInput,
    categoryId,
    departureLocation,
    destination,
    minPrice,
    maxPrice,
    departureDateFrom,
    departureDateTo,
    sortOption,
  ]);

  useEffect(() => {
    void loadCategories();
    void loadFilterOptions();
  }, [loadCategories, loadFilterOptions]);

  useEffect(() => {
    if (location.hash === '#danh-muc') {
      const el = document.getElementById('danh-muc');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [location.hash]);

  useEffect(() => {
    void loadTours();
  }, [loadTours]);

  const effectiveDepartureOptions =
    departureOptions.length > 0
      ? departureOptions
      : Array.from(new Set(tours.map((t) => t.departureLocation).filter(Boolean))).sort((a, b) =>
          a.localeCompare(b, 'vi'),
        );

  const totalCatalogCount = categories.reduce((sum, c) => sum + Number(c.tourCount ?? 0), 0);

  const handleResetFilters = () => {
    setSearchInput('');
    setCategoryId(undefined);
    setDepartureLocation('');
    setDestination('');
    setMinPrice('');
    setMaxPrice('');
    setDepartureDateFrom('');
    setDepartureDateTo('');
    setSortOption('newest');
    setPage(1);
  };

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadTours();
  };

  return (
    <div>
      {/* Editorial Hero Section matching Stitch Screen 1 */}
      <section className="relative overflow-hidden bg-navy-900">
        <img
          src="/images/home-1.jpg"
          alt="Vịnh Hạ Long — TourNow"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="hero-scrim absolute inset-0" />

        <div className="relative mx-auto max-w-[1280px] px-6 pb-16 pt-16 md:pb-20 md:pt-24">
          <div className="max-w-2xl">
            <h1 className="font-heading text-4xl font-bold leading-tight text-ivory md:text-5xl">
              Khám phá Việt Nam theo cách trọn vẹn nhất
            </h1>
            <p className="mt-4 text-base text-navy-100 md:text-lg">
              Trải nghiệm các tour chọn lọc từ biển đảo đến vùng cao, lịch khởi hành đa dạng và đặt
              chỗ linh hoạt.
            </p>
          </div>

          {/* Floating Multi-criteria Search Bar */}
          <form
            onSubmit={handleHeroSubmit}
            className="mt-10 rounded-lg border border-border bg-white p-4"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
              <div className="md:col-span-4">
                <label className="mb-1.5 block text-xs font-medium text-navy-900">
                  Điểm đến / Từ khóa
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Phú Quốc, Hạ Long, Sapa..."
                    className="input-base pl-10"
                  />
                </div>
              </div>

              <div className="md:col-span-3">
                <label className="mb-1.5 block text-xs font-medium text-navy-900">
                  Khởi hành từ
                </label>
                <select
                  value={departureLocation}
                  onChange={(e) => {
                    setDepartureLocation(e.target.value);
                    setPage(1);
                  }}
                  className="input-base"
                >
                  <option value="">Tất cả điểm đi</option>
                  {effectiveDepartureOptions.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="mb-1.5 block text-xs font-medium text-navy-900">Khoảng giá</label>
                <select
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value);
                    setPage(1);
                  }}
                  className="input-base"
                >
                  {PRICE_PRESETS.map((p) => (
                    <option key={p.label} value={p.max}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <button type="submit" className="btn-cta w-full">
                  <Search className="h-4 w-4" />
                  Tìm kiếm
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Horizontal Category Pills */}
      <section id="danh-muc" className="mx-auto max-w-[1280px] scroll-mt-24 px-6 pt-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setCategoryId(undefined);
              setPage(1);
            }}
            className={`tabular rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              categoryId === undefined
                ? 'bg-navy-900 text-ivory'
                : 'border border-border bg-white text-navy-900 hover:bg-navy-100'
            }`}
          >
            Tất cả {totalCatalogCount > 0 ? `(${totalCatalogCount})` : ''}
          </button>
          {categories.map((cat) => {
            const active = categoryId === Number(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryId(active ? undefined : Number(cat.id));
                  setPage(1);
                }}
                className={`tabular rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-navy-900 text-ivory'
                    : 'border border-border bg-white text-navy-900 hover:bg-navy-100'
                }`}
              >
                {cat.name} ({cat.tourCount ?? 0})
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Discovery Grid: Left Filter Sidebar + Right Tour Grid */}
      <section className="mx-auto max-w-[1280px] px-6 py-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <div className="card-base p-5">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <span className="inline-flex items-center gap-2 font-heading text-base font-semibold text-navy-900">
                  <SlidersHorizontal className="h-4 w-4" />
                  Bộ lọc
                </span>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-medium text-navy-900 hover:underline"
                >
                  Xóa bộ lọc
                </button>
              </div>

              <div className="mt-5 space-y-5">
                <div>
                  <p className="mb-2.5 text-sm font-medium text-navy-900">Danh mục</p>
                  <div className="space-y-2">
                    {categories.map((cat) => (
                      <label
                        key={cat.id}
                        className="flex cursor-pointer items-center justify-between gap-2 text-sm text-body"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="sidebarCategory"
                            checked={categoryId === Number(cat.id)}
                            onChange={() => {
                              setCategoryId(Number(cat.id));
                              setPage(1);
                            }}
                            className="h-4 w-4 accent-navy-900"
                          />
                          <span className="text-navy-900">{cat.name}</span>
                        </span>
                        <span className="tabular text-xs text-muted">{cat.tourCount ?? 0}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">Điểm đến</label>
                  <input
                    type="text"
                    list="tour-destinations-list"
                    value={destination}
                    onChange={(e) => {
                      setDestination(e.target.value);
                      setPage(1);
                    }}
                    placeholder="VD: Phú Quốc, Sapa, Huế..."
                    className="input-base"
                  />
                  {destinationOptions.length > 0 && (
                    <datalist id="tour-destinations-list">
                      {destinationOptions.map((dest) => (
                        <option key={dest} value={dest} />
                      ))}
                    </datalist>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Khoảng giá (VNĐ)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      step={500000}
                      value={minPrice}
                      onChange={(e) => {
                        setMinPrice(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Từ"
                      className="input-base tabular px-3"
                    />
                    <input
                      type="number"
                      min={0}
                      step={500000}
                      value={maxPrice}
                      onChange={(e) => {
                        setMaxPrice(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Đến"
                      className="input-base tabular px-3"
                    />
                  </div>
                  {(minPrice || maxPrice) && (
                    <p className="tabular mt-1.5 text-xs text-body">
                      {minPrice ? formatVND(minPrice) : '0 ₫'} —{' '}
                      {maxPrice ? formatVND(maxPrice) : 'Không giới hạn'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-navy-900">
                    <Calendar className="h-4 w-4" />
                    Ngày khởi hành còn chỗ
                  </label>
                  <div className="space-y-2">
                    <input
                      type="date"
                      value={departureDateFrom}
                      onChange={(e) => {
                        setDepartureDateFrom(e.target.value);
                        setPage(1);
                      }}
                      aria-label="Từ ngày"
                      className="input-base"
                    />
                    <input
                      type="date"
                      value={departureDateTo}
                      onChange={(e) => {
                        setDepartureDateTo(e.target.value);
                        setPage(1);
                      }}
                      aria-label="Đến ngày"
                      className="input-base"
                    />
                  </div>
                </div>
              </div>
            </div>
          </aside>

          <div className="lg:col-span-9">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="tabular text-sm font-medium text-navy-900">
                Hiển thị <span className="font-semibold">{meta.totalItems}</span> tour đang mở bán
              </p>

              <div className="flex items-center gap-2.5">
                <label htmlFor="tour-sort" className="text-sm text-body">
                  Sắp xếp theo:
                </label>
                <select
                  id="tour-sort"
                  value={sortOption}
                  onChange={(e) => {
                    setSortOption(e.target.value as typeof sortOption);
                    setPage(1);
                  }}
                  className="input-base h-10 w-auto pr-8"
                >
                  <option value="newest">Mới nhất</option>
                  <option value="price_asc">Giá thấp đến cao</option>
                  <option value="price_desc">Giá cao đến thấp</option>
                  <option value="duration">Thời lượng ngắn nhất</option>
                </select>
              </div>
            </div>

            {error && (
              <div className="mb-6 flex items-center justify-between rounded-md border border-red-600 bg-red-100 px-4 py-3 text-sm text-red-800">
                <span>{error}</span>
                <button type="button" onClick={() => setError('')} aria-label="Đóng thông báo">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-[360px] animate-pulse rounded-md border border-border bg-white"
                  />
                ))}
              </div>
            ) : tours.length === 0 ? (
              <div className="card-base flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-100 text-navy-900">
                  <Compass className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-heading text-lg font-semibold text-navy-900">
                  Chưa tìm thấy tour phù hợp
                </h3>
                <p className="mt-1.5 max-w-md text-sm text-body">
                  Hãy thử mở rộng khoảng giá, chọn khoảng ngày khác hoặc xóa bớt bộ lọc đang áp
                  dụng.
                </p>
                <button type="button" onClick={handleResetFilters} className="btn-primary mt-5">
                  Xem tất cả tour
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  {tours.map((tour) => (
                    <TourCard key={tour.id} tour={tour} />
                  ))}
                </div>
                <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

