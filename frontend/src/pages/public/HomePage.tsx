import {
  ArrowRight,
  Compass,
  Headphones,
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Combobox } from "../../components/Combobox";
import { DateInput } from "../../components/DateInput";
import {
  SelectDropdown,
  type SelectOption,
} from "../../components/SelectDropdown";
import { TourCard } from "../../components/TourCard";
import { formatVND, getTourCoverImage } from "../../lib/format";
import { toursService } from "../../services/tours-schedules.service";
import { categoriesService } from "../../services/users-categories.service";
import type { Category, Tour } from "../../types";

const PRICE_PRESETS: (SelectOption & { min: string; max: string })[] = [
  { label: "Tất cả mức giá", value: "", min: "", max: "" },
  { label: "Dưới 3.500.000 ₫", value: "0-3500000", min: "", max: "3500000" },
  {
    label: "3.5 – 6.000.000 ₫",
    value: "3500000-6000000",
    min: "3500000",
    max: "6000000",
  },
  { label: "Trên 6.000.000 ₫", value: "6000000-", min: "6000000", max: "" },
];

interface DestinationHighlight {
  name: string;
  tourCount: number;
  minPrice: number;
  coverImage: string;
}

export const HomePage: React.FC = () => {
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [departureOptions, setDepartureOptions] = useState<string[]>([]);
  const [destinationOptions, setDestinationOptions] = useState<string[]>([]);
  const [catalogTours, setCatalogTours] = useState<Tour[]>([]);
  const [totalToursCount, setTotalToursCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Hero search form state (submitting navigates to /tours with query params)
  const [searchInput, setSearchInput] = useState("");
  const [departureLocation, setDepartureLocation] = useState("");
  const [priceRangeKey, setPriceRangeKey] = useState("");
  const [departureDate, setDepartureDate] = useState("");

  const loadLandingData = useCallback(async () => {
    setLoading(true);
    try {
      const [catsRes, filtersRes, toursRes] = await Promise.allSettled([
        categoriesService.listPublic(),
        toursService.getPublicFilters(),
        toursService.searchPublic({
          page: 1,
          limit: 60,
          sortBy: "createdAt",
          sortOrder: "DESC",
        }),
      ]);

      if (catsRes.status === "fulfilled") {
        setCategories(catsRes.value);
      }
      if (filtersRes.status === "fulfilled") {
        setDepartureOptions(filtersRes.value.departureLocations);
        setDestinationOptions(filtersRes.value.destinations);
      }
      if (toursRes.status === "fulfilled") {
        setCatalogTours(toursRes.value.data);
        setTotalToursCount(toursRes.value.meta.totalItems);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLandingData();
  }, [loadLandingData]);

  const effectiveDepartureOptions = useMemo(() => {
    if (departureOptions.length > 0) return departureOptions;
    return Array.from(
      new Set(catalogTours.map((t) => t.departureLocation).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, "vi"));
  }, [departureOptions, catalogTours]);

  const destinationHighlights = useMemo<DestinationHighlight[]>(() => {
    const grouped = new Map<
      string,
      { count: number; minPrice: number; coverImage: string }
    >();
    for (const tour of catalogTours) {
      const dest = tour.destination?.trim();
      if (!dest) continue;
      const price = Number(tour.basePrice || 0);
      const existing = grouped.get(dest);
      if (!existing) {
        grouped.set(dest, {
          count: 1,
          minPrice: price,
          coverImage: getTourCoverImage(tour),
        });
      } else {
        existing.count += 1;
        if (
          price > 0 &&
          (existing.minPrice === 0 || price < existing.minPrice)
        ) {
          existing.minPrice = price;
        }
        // Prefer an uploaded real tour image when available
        if (tour.images && tour.images.length > 0 && tour.images[0].url) {
          existing.coverImage = tour.images[0].url;
        }
      }
    }

    return Array.from(grouped.entries())
      .map(([name, info]) => ({
        name,
        tourCount: info.count,
        minPrice: info.minPrice,
        coverImage: info.coverImage,
      }))
      .sort(
        (a, b) =>
          b.tourCount - a.tourCount || a.name.localeCompare(b.name, "vi"),
      )
      .slice(0, 6);
  }, [catalogTours]);

  const featuredTours = useMemo(() => {
    const sorted = [...catalogTours].sort((a, b) => {
      const ratingDiff =
        Number(b.reviewSummary?.averageRating ?? 0) -
        Number(a.reviewSummary?.averageRating ?? 0);
      if (ratingDiff !== 0) return ratingDiff;
      const reviewDiff =
        Number(b.reviewSummary?.totalReviews ?? 0) -
        Number(a.reviewSummary?.totalReviews ?? 0);
      if (reviewDiff !== 0) return reviewDiff;
      return Number(b.id) - Number(a.id);
    });
    return sorted.slice(0, 6);
  }, [catalogTours]);

  const quickDestinations = useMemo(() => {
    const list =
      destinationHighlights.length > 0
        ? destinationHighlights.map((d) => d.name)
        : destinationOptions;
    return list.slice(0, 5);
  }, [destinationHighlights, destinationOptions]);

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    const trimmedSearch = searchInput.trim();
    if (trimmedSearch) {
      const matchedDest = destinationOptions.find(
        (d) => d.toLowerCase() === trimmedSearch.toLowerCase(),
      );
      if (matchedDest) {
        params.set("destination", matchedDest);
      } else {
        params.set("search", trimmedSearch);
      }
    }
    if (departureLocation.trim())
      params.set("departureLocation", departureLocation.trim());
    const selectedPreset = PRICE_PRESETS.find((p) => p.value === priceRangeKey);
    if (selectedPreset?.min) params.set("minPrice", selectedPreset.min);
    if (selectedPreset?.max) params.set("maxPrice", selectedPreset.max);
    if (departureDate) params.set("departureDateFrom", departureDate);

    const qs = params.toString();
    navigate(qs ? `/tours?${qs}` : "/tours");
  };

  return (
    <div>
      {/* 1. Editorial Hero Section + Search Redirect to /tours */}
      <section className="relative z-20 bg-navy-900">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src="/images/home-1.jpg"
            alt="Vịnh Hạ Long — TourNow"
            className="h-full w-full object-cover"
          />
          <div className="hero-scrim absolute inset-0" />
        </div>

        <div className="relative mx-auto max-w-[1280px] px-6 pb-16 pt-16 md:pb-24 md:pt-28">
          <div className="max-w-2xl">
            <h1 className="mt-5 font-heading text-4xl font-bold leading-tight text-ivory md:text-5xl">
              Khám phá Việt Nam theo cách trọn vẹn nhất
            </h1>
            <p className="mt-4 text-base text-navy-100 md:text-lg">
              Lịch khởi hành đa dạng từ biển đảo đến vùng cao, đặt chỗ minh bạch
              và đồng hành trọn vẹn trên từng chặng đường.
            </p>
          </div>

          {/* Floating Search Bar -> navigates to /tours with query filters */}
          <form
            onSubmit={handleHeroSubmit}
            className="mt-10 rounded-lg border border-border bg-white p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1.15fr)_minmax(0,1.05fr)_minmax(0,1fr)_136px] lg:items-end">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-navy-900">
                  Điểm đến
                </label>
                <Combobox
                  value={searchInput}
                  onChange={setSearchInput}
                  options={destinationOptions}
                  sectionLabel="Điểm đến nổi bật"
                  placeholder="Chọn điểm đến hoặc tên tour..."
                  icon={<Search className="h-4 w-4" />}
                  ariaLabel="Điểm đến"
                  emptyText="Nhấn Tìm kiếm để tìm tour theo từ khóa này"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-navy-900">
                  Khởi hành từ
                </label>
                <Combobox
                  value={departureLocation}
                  onChange={setDepartureLocation}
                  options={effectiveDepartureOptions}
                  allLabel="Tất cả điểm đi"
                  sectionLabel="Điểm khởi hành"
                  placeholder="Tất cả điểm đi"
                  icon={<Navigation className="h-4 w-4" />}
                  optionIcon={<Navigation className="h-3.5 w-3.5" />}
                  ariaLabel="Khởi hành từ"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-navy-900">
                  Khoảng giá
                </label>
                <SelectDropdown
                  value={priceRangeKey}
                  onChange={setPriceRangeKey}
                  options={PRICE_PRESETS}
                  icon={<Wallet className="h-4 w-4" />}
                  ariaLabel="Khoảng giá"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-navy-900">
                  Ngày khởi hành
                </label>
                <DateInput
                  value={departureDate}
                  onChange={setDepartureDate}
                  ariaLabel="Ngày khởi hành"
                  align="right"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-1">
                <button
                  type="submit"
                  className="btn-cta w-full whitespace-nowrap"
                >
                  <Search className="h-4 w-4" />
                  Tìm kiếm
                </button>
              </div>
            </div>

            {quickDestinations.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <span className="text-xs font-medium text-muted">
                  Điểm đến được tìm nhiều:
                </span>
                {quickDestinations.map((dest) => (
                  <Link
                    key={dest}
                    to={`/tours?destination=${encodeURIComponent(dest)}`}
                    className="rounded-full border border-border bg-ivory px-3 py-1 text-xs font-medium text-navy-900 transition-colors hover:bg-navy-100"
                  >
                    {dest}
                  </Link>
                ))}
              </div>
            )}
          </form>
        </div>
      </section>

      {/* 2. Featured Destinations Showcase */}
      <section className="mx-auto max-w-[1280px] px-6 pt-14">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
              Điểm đến nổi bật
            </p>
            <h2 className="mt-1 font-heading text-2xl font-bold text-navy-900 md:text-3xl">
              Những vùng đất đáng ghé thăm nhất
            </h2>
            <p className="mt-1.5 text-sm text-body">
              Chọn điểm đến bạn yêu thích để xem ngay các lịch khởi hành đang mở
              bán.
            </p>
          </div>
          <Link to="/tours" className="btn-outline shrink-0">
            Xem tất cả điểm đến
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-[260px] animate-pulse rounded-md border border-border bg-white"
              />
            ))}
          </div>
        ) : destinationHighlights.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {destinationHighlights.map((dest) => (
              <Link
                key={dest.name}
                to={`/tours?destination=${encodeURIComponent(dest.name)}`}
                className="group overflow-hidden rounded-md border border-border bg-white transition-colors hover:border-navy-900"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-stone-100">
                  <img
                    src={dest.coverImage}
                    alt={dest.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="tabular absolute left-3 top-3 rounded-sm bg-white px-2.5 py-1 text-xs font-semibold text-navy-900">
                    {dest.tourCount} hành trình
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <h3 className="flex items-center gap-1.5 truncate font-heading text-lg font-semibold text-navy-900">
                      <MapPin className="h-4 w-4 shrink-0 text-teal-800" />
                      <span className="truncate">{dest.name}</span>
                    </h3>
                    {dest.minPrice > 0 && (
                      <p className="tabular mt-1 text-xs text-body">
                        Giá từ{" "}
                        <span className="font-semibold text-navy-900">
                          {formatVND(dest.minPrice)}
                        </span>
                      </p>
                    )}
                  </div>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-ivory text-navy-900 transition-colors group-hover:bg-navy-900 group-hover:text-ivory">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card-base mt-8 p-8 text-center text-sm text-body">
            Đang cập nhật danh sách điểm đến nổi bật.
          </div>
        )}
      </section>

      {/* 3. Featured Tours Curated Strip */}
      <section className="mx-auto max-w-[1280px] px-6 pt-16">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
              Được yêu thích
            </p>
            <h2 className="mt-1 font-heading text-2xl font-bold text-navy-900 md:text-3xl">
              Hành trình nổi bật trên TourNow
            </h2>
            <p className="mt-1.5 text-sm text-body">
              Các tour được khách hàng đánh giá cao và khởi hành đều đặn mỗi
              tuần.
            </p>
          </div>
          <Link to="/tours" className="btn-primary shrink-0">
            Khám phá {totalToursCount > 0 ? `${totalToursCount} ` : ""}tour
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-[360px] animate-pulse rounded-md border border-border bg-white"
              />
            ))}
          </div>
        ) : featuredTours.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredTours.map((tour) => (
              <TourCard key={tour.id} tour={tour} />
            ))}
          </div>
        ) : (
          <div className="card-base mt-8 flex flex-col items-center p-10 text-center">
            <p className="text-sm text-body">
              Hiện chưa có hành trình nào được mở bán.
            </p>
          </div>
        )}
      </section>

      {/* 4. Travel Styles / Categories Section */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-[1280px] px-6 pt-16">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                Danh mục hành trình
              </p>
              <h2 className="mt-1 font-heading text-2xl font-bold text-navy-900 md:text-3xl">
                Chọn chuyến đi theo phong cách của bạn
              </h2>
            </div>
            <Link
              to="/tours"
              className="text-sm font-semibold text-navy-900 hover:underline"
            >
              Mở bộ lọc đầy đủ →
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/tours?categoryId=${cat.id}`}
                className="group flex flex-col justify-between rounded-md border border-border bg-white p-5 transition-colors hover:border-navy-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-heading text-base font-semibold text-navy-900 group-hover:text-navy-700">
                      {cat.name}
                    </h3>
                    <span className="tabular shrink-0 rounded-sm bg-navy-100 px-2 py-0.5 text-xs font-semibold text-navy-900">
                      {cat.tourCount ?? 0} tour
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-body">
                    {cat.description ||
                      "Khám phá các lịch trình được thiết kế trọn gói, khởi hành linh hoạt."}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-teal-800">
                  Xem hành trình
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 5. Trust Pillars & Bottom CTA */}
      <section className="mx-auto max-w-[1280px] px-6 pt-16">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="card-base p-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-teal-100 text-teal-800">
              <Compass className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-heading text-lg font-semibold text-navy-900">
              Lịch trình chọn lọc, rõ ràng
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-body">
              Thông tin điểm tham quan, dịch vụ bao gồm và số chỗ còn lại của
              từng đợt khởi hành đều được cập nhật theo thời gian thực.
            </p>
          </div>

          <div className="card-base p-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-teal-100 text-teal-800">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-heading text-lg font-semibold text-navy-900">
              Thanh toán linh hoạt & minh bạch
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-body">
              Chủ động chọn đặt cọc trước hoặc thanh toán toàn bộ, hỗ trợ VietQR
              và cổng thanh toán trực tuyến với hóa đơn điện tử đầy đủ.
            </p>
          </div>

          <div className="card-base p-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-teal-100 text-teal-800">
              <Headphones className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-heading text-lg font-semibold text-navy-900">
              Đồng hành suốt chuyến đi
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-body">
              Đội ngũ tư vấn hoạt động từ 08:00 đến 21:00 mỗi ngày, sẵn sàng hỗ
              trợ đổi lịch, xuất danh sách đoàn và xử lý yêu cầu hoàn hủy.
            </p>
          </div>
        </div>

        {/* Bottom Navy CTA Banner (uses non-gold buttons to obey max-1-gold-CTA rule) */}
        <div className="mt-10 flex flex-col items-start justify-between gap-6 rounded-lg bg-navy-900 p-8 text-ivory md:flex-row md:items-center md:p-10">
          <div className="max-w-xl">
            <h2 className="font-heading text-2xl font-bold text-ivory">
              Sẵn sàng lên kế hoạch cho kỳ nghỉ tiếp theo?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-navy-100">
              Duyệt toàn bộ bộ lọc theo ngày khởi hành, ngân sách và điểm đến,
              hoặc xem chi tiết chính sách hoàn hủy trước khi đặt chỗ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/tours"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-white px-5 font-body text-sm font-semibold text-navy-900 transition-colors hover:bg-ivory"
            >
              Khám phá tất cả Tour
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/policies"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-ivory px-5 font-body text-sm font-medium text-ivory transition-colors hover:bg-navy-700"
            >
              Xem chính sách & hỗ trợ
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
