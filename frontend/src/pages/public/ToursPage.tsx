import {
  ArrowUpDown,
  Calendar,
  ChevronDown,
  ChevronUp,
  Compass,
  Navigation,
  Search,
  SlidersHorizontal,
  Wallet,
  X,
} from "lucide-react";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Combobox } from "../../components/Combobox";
import { DateInput } from "../../components/DateInput";
import { Pagination } from "../../components/Pagination";
import {
  SelectDropdown,
  type SelectOption,
} from "../../components/SelectDropdown";
import { TourCard } from "../../components/TourCard";
import { getErrorMessage } from "../../lib/api";
import { formatDate, formatVND } from "../../lib/format";
import {
  toursService,
  type PublicToursParams,
} from "../../services/tours-schedules.service";
import { categoriesService } from "../../services/users-categories.service";
import type { Category, Tour } from "../../types";

type SortOption = "newest" | "price_asc" | "price_desc" | "duration";
type QueryMode = "search" | "destination";

const PRICE_PRESETS: (SelectOption & {
  shortLabel: string;
  min: string;
  max: string;
})[] = [
  { value: "", label: "Tất cả mức giá", shortLabel: "Tất cả", min: "", max: "" },
  {
    value: "0-3500000",
    label: "Dưới 3.500.000 ₫",
    shortLabel: "Dưới 3,5 tr",
    min: "",
    max: "3500000",
  },
  {
    value: "3500000-6000000",
    label: "3.5 – 6.000.000 ₫",
    shortLabel: "3,5 – 6 tr",
    min: "3500000",
    max: "6000000",
  },
  {
    value: "6000000-",
    label: "Trên 6.000.000 ₫",
    shortLabel: "Trên 6 tr",
    min: "6000000",
    max: "",
  },
];

const SORT_OPTIONS: SelectOption<SortOption>[] = [
  { value: "newest", label: "Mới nhất" },
  { value: "price_asc", label: "Giá thấp đến cao" },
  { value: "price_desc", label: "Giá cao đến thấp" },
  { value: "duration", label: "Thời lượng ngắn nhất" },
];

const parseSortOption = (raw: string | null): SortOption => {
  if (raw === "price_asc" || raw === "price_desc" || raw === "duration")
    return raw;
  return "newest";
};

const parsePositiveInt = (raw: string | null): number | undefined => {
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : undefined;
};

export const ToursPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [departureOptions, setDepartureOptions] = useState<string[]>([]);
  const [destinationOptions, setDestinationOptions] = useState<string[]>([]);
  const [tours, setTours] = useState<Tour[]>([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 9,
    totalItems: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);

  // Unified destination / keyword search state
  const initialDest = searchParams.get("destination") || "";
  const initialSearch = searchParams.get("search") || "";
  const [queryInput, setQueryInput] = useState(
    () => initialDest || initialSearch,
  );
  const [queryMode, setQueryMode] = useState<QueryMode>(() =>
    initialDest ? "destination" : "search",
  );
  const [categoryId, setCategoryId] = useState<number | undefined>(() =>
    parsePositiveInt(searchParams.get("categoryId")),
  );
  const [departureLocation, setDepartureLocation] = useState(
    () => searchParams.get("departureLocation") || "",
  );
  const [minPrice, setMinPrice] = useState(
    () => searchParams.get("minPrice") || "",
  );
  const [maxPrice, setMaxPrice] = useState(
    () => searchParams.get("maxPrice") || "",
  );
  const [departureDateFrom, setDepartureDateFrom] = useState(
    () => searchParams.get("departureDateFrom") || "",
  );
  const [departureDateTo, setDepartureDateTo] = useState(
    () => searchParams.get("departureDateTo") || "",
  );
  const [sortOption, setSortOption] = useState<SortOption>(() =>
    parseSortOption(searchParams.get("sort")),
  );
  const [page, setPage] = useState<number>(
    () => parsePositiveInt(searchParams.get("page")) || 1,
  );

  // Debounced values for free typing
  const [debouncedQuery, setDebouncedQuery] = useState(queryInput);
  const [debouncedDeparture, setDebouncedDeparture] =
    useState(departureLocation);
  const [debouncedMinPrice, setDebouncedMinPrice] = useState(minPrice);
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState(maxPrice);

  const isFirstUrlSync = useRef(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(queryInput), 300);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedDeparture(departureLocation),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [departureLocation]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedMinPrice(minPrice), 350);
    return () => window.clearTimeout(timer);
  }, [minPrice]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedMaxPrice(maxPrice), 350);
    return () => window.clearTimeout(timer);
  }, [maxPrice]);

  // Sync URL -> state if user navigates to /tours with new query params
  const rawParamsString = searchParams.toString();
  const lastWrittenParamsRef = useRef(rawParamsString);

  useEffect(() => {
    if (rawParamsString === lastWrittenParamsRef.current) return;
    lastWrittenParamsRef.current = rawParamsString;

    const nextDest = searchParams.get("destination") || "";
    const nextSearch = searchParams.get("search") || "";
    const nextQuery = nextDest || nextSearch;
    const nextMode: QueryMode = nextDest ? "destination" : "search";
    const nextCategory = parsePositiveInt(searchParams.get("categoryId"));
    const nextDeparture = searchParams.get("departureLocation") || "";
    const nextMinPrice = searchParams.get("minPrice") || "";
    const nextMaxPrice = searchParams.get("maxPrice") || "";
    const nextDateFrom = searchParams.get("departureDateFrom") || "";
    const nextDateTo = searchParams.get("departureDateTo") || "";
    const nextSort = parseSortOption(searchParams.get("sort"));
    const nextPage = parsePositiveInt(searchParams.get("page")) || 1;

    setQueryInput(nextQuery);
    setDebouncedQuery(nextQuery);
    setQueryMode(nextMode);
    setCategoryId(nextCategory);
    setDepartureLocation(nextDeparture);
    setDebouncedDeparture(nextDeparture);
    setMinPrice(nextMinPrice);
    setDebouncedMinPrice(nextMinPrice);
    setMaxPrice(nextMaxPrice);
    setDebouncedMaxPrice(nextMaxPrice);
    setDepartureDateFrom(nextDateFrom);
    setDepartureDateTo(nextDateTo);
    setSortOption(nextSort);
    setPage(nextPage);
  }, [rawParamsString, searchParams]);

  // Sync active filters -> URL query string so reloads and shared links preserve state
  useEffect(() => {
    if (isFirstUrlSync.current) {
      isFirstUrlSync.current = false;
      return;
    }

    const next = new URLSearchParams();
    if (debouncedQuery.trim()) {
      next.set(
        queryMode === "destination" ? "destination" : "search",
        debouncedQuery.trim(),
      );
    }
    if (categoryId) next.set("categoryId", String(categoryId));
    if (debouncedDeparture.trim())
      next.set("departureLocation", debouncedDeparture.trim());
    if (debouncedMinPrice) next.set("minPrice", debouncedMinPrice);
    if (debouncedMaxPrice) next.set("maxPrice", debouncedMaxPrice);
    if (departureDateFrom) next.set("departureDateFrom", departureDateFrom);
    if (departureDateTo) next.set("departureDateTo", departureDateTo);
    if (sortOption !== "newest") next.set("sort", sortOption);
    if (page > 1) next.set("page", String(page));

    const nextStr = next.toString();
    if (nextStr !== lastWrittenParamsRef.current) {
      lastWrittenParamsRef.current = nextStr;
      setSearchParams(next, { replace: true });
    }
  }, [
    debouncedQuery,
    queryMode,
    categoryId,
    debouncedDeparture,
    debouncedMinPrice,
    debouncedMaxPrice,
    departureDateFrom,
    departureDateTo,
    sortOption,
    page,
    setSearchParams,
  ]);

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

  const hasInvalidDateRange = Boolean(
    departureDateFrom &&
      departureDateTo &&
      departureDateFrom > departureDateTo,
  );
  const hasInvalidPriceRange = Boolean(
    minPrice && maxPrice && Number(minPrice) > Number(maxPrice),
  );

  const loadTours = useCallback(async () => {
    if (
      departureDateFrom &&
      departureDateTo &&
      departureDateFrom > departureDateTo
    ) {
      setLoading(false);
      setError(
        "Ngày bắt đầu không được sau ngày kết thúc. Vui lòng chọn lại khoảng ngày hợp lệ.",
      );
      return;
    }

    if (
      debouncedMinPrice &&
      debouncedMaxPrice &&
      Number(debouncedMinPrice) > Number(debouncedMaxPrice)
    ) {
      setLoading(false);
      setError(
        "Giá tối thiểu không được lớn hơn giá tối đa. Vui lòng kiểm tra lại khoảng giá.",
      );
      return;
    }

    setLoading(true);
    setError("");
    try {
      const params: PublicToursParams = {
        page,
        limit: 9,
      };
      if (debouncedQuery.trim()) {
        if (queryMode === "destination") {
          params.destination = debouncedQuery.trim();
        } else {
          params.search = debouncedQuery.trim();
        }
      }
      if (categoryId) params.categoryId = categoryId;
      if (debouncedDeparture.trim())
        params.departureLocation = debouncedDeparture.trim();
      if (debouncedMinPrice) params.minPrice = Number(debouncedMinPrice);
      if (debouncedMaxPrice) params.maxPrice = Number(debouncedMaxPrice);
      if (departureDateFrom) params.departureDateFrom = departureDateFrom;
      if (departureDateTo) params.departureDateTo = departureDateTo;

      if (sortOption === "newest") {
        params.sortBy = "createdAt";
        params.sortOrder = "DESC";
      } else if (sortOption === "price_asc") {
        params.sortBy = "basePrice";
        params.sortOrder = "ASC";
      } else if (sortOption === "price_desc") {
        params.sortBy = "basePrice";
        params.sortOrder = "DESC";
      } else {
        params.sortBy = "durationDays";
        params.sortOrder = "ASC";
      }

      const res = await toursService.searchPublic(params);
      setTours(res.data);
      setMeta({
        page: res.meta.page,
        limit: res.meta.limit,
        totalItems: res.meta.totalItems,
        totalPages: res.meta.totalPages,
      });
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Không thể tải danh sách tour. Vui lòng thử lại sau.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [
    page,
    debouncedQuery,
    queryMode,
    categoryId,
    debouncedDeparture,
    debouncedMinPrice,
    debouncedMaxPrice,
    departureDateFrom,
    departureDateTo,
    sortOption,
  ]);

  useEffect(() => {
    void loadCategories();
    void loadFilterOptions();
  }, [loadCategories, loadFilterOptions]);

  useEffect(() => {
    void loadTours();
  }, [loadTours]);

  const effectiveDepartureOptions = useMemo(() => {
    const base =
      departureOptions.length > 0
        ? [...departureOptions]
        : Array.from(
            new Set(tours.map((t) => t.departureLocation).filter(Boolean)),
          ).sort((a, b) => a.localeCompare(b, "vi"));
    if (departureLocation && !base.includes(departureLocation)) {
      base.unshift(departureLocation);
    }
    return base;
  }, [departureOptions, tours, departureLocation]);

  const effectiveDestinationOptions = useMemo(() => {
    if (destinationOptions.length > 0) return destinationOptions;
    return Array.from(
      new Set(tours.map((t) => t.destination).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, "vi"));
  }, [destinationOptions, tours]);

  const totalCatalogCount = useMemo(
    () => categories.reduce((sum, c) => sum + Number(c.tourCount ?? 0), 0),
    [categories],
  );

  const selectedCategoryName = useMemo(
    () => categories.find((c) => Number(c.id) === categoryId)?.name,
    [categories, categoryId],
  );

  const visibleCategories = useMemo(() => {
    const selectedIndex = categories.findIndex(
      (c) => Number(c.id) === categoryId,
    );
    if (showAllCategories || selectedIndex >= 6 || categories.length <= 6) {
      return categories;
    }
    return categories.slice(0, 6);
  }, [categories, categoryId, showAllCategories]);

  const hiddenCategoryCount = Math.max(
    0,
    categories.length - visibleCategories.length,
  );

  const activePricePresetKey = useMemo(() => {
    const matched = PRICE_PRESETS.find(
      (p) => p.min === minPrice && p.max === maxPrice,
    );
    if (matched) return matched.value;
    return "custom";
  }, [minPrice, maxPrice]);

  const priceDropdownOptions = useMemo<SelectOption[]>(() => {
    if (activePricePresetKey === "custom") {
      return [...PRICE_PRESETS, { value: "custom", label: "Mức giá tùy chọn" }];
    }
    return PRICE_PRESETS;
  }, [activePricePresetKey]);

  const handleSelectPricePreset = (key: string) => {
    const preset = PRICE_PRESETS.find((p) => p.value === key);
    if (!preset) return;
    setMinPrice(preset.min);
    setMaxPrice(preset.max);
    setDebouncedMinPrice(preset.min);
    setDebouncedMaxPrice(preset.max);
    setPage(1);
  };

  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; onClear: () => void }[] = [];
    if (debouncedQuery.trim()) {
      chips.push({
        key: "query",
        label:
          queryMode === "destination"
            ? `Điểm đến: ${debouncedQuery.trim()}`
            : `Tìm kiếm: "${debouncedQuery.trim()}"`,
        onClear: () => {
          setQueryInput("");
          setDebouncedQuery("");
          setQueryMode("search");
          setPage(1);
        },
      });
    }
    if (categoryId) {
      chips.push({
        key: "category",
        label: `Danh mục: ${selectedCategoryName || `#${categoryId}`}`,
        onClear: () => {
          setCategoryId(undefined);
          setPage(1);
        },
      });
    }
    if (debouncedDeparture.trim()) {
      chips.push({
        key: "departure",
        label: `Khởi hành: ${debouncedDeparture.trim()}`,
        onClear: () => {
          setDepartureLocation("");
          setDebouncedDeparture("");
          setPage(1);
        },
      });
    }
    if (debouncedMinPrice || debouncedMaxPrice) {
      const priceText = `${debouncedMinPrice ? formatVND(debouncedMinPrice) : "0 ₫"} – ${
        debouncedMaxPrice ? formatVND(debouncedMaxPrice) : "Không giới hạn"
      }`;
      chips.push({
        key: "price",
        label: `Giá: ${priceText}`,
        onClear: () => {
          setMinPrice("");
          setMaxPrice("");
          setDebouncedMinPrice("");
          setDebouncedMaxPrice("");
          setPage(1);
        },
      });
    }
    if (departureDateFrom || departureDateTo) {
      chips.push({
        key: "date",
        label: `Ngày đi: ${departureDateFrom ? formatDate(departureDateFrom) : "..."} → ${departureDateTo ? formatDate(departureDateTo) : "..."}`,
        onClear: () => {
          setDepartureDateFrom("");
          setDepartureDateTo("");
          setPage(1);
        },
      });
    }
    return chips;
  }, [
    debouncedQuery,
    queryMode,
    categoryId,
    selectedCategoryName,
    debouncedDeparture,
    debouncedMinPrice,
    debouncedMaxPrice,
    departureDateFrom,
    departureDateTo,
  ]);

  const handleResetFilters = () => {
    setQueryInput("");
    setDebouncedQuery("");
    setQueryMode("search");
    setCategoryId(undefined);
    setDepartureLocation("");
    setDebouncedDeparture("");
    setMinPrice("");
    setMaxPrice("");
    setDebouncedMinPrice("");
    setDebouncedMaxPrice("");
    setDepartureDateFrom("");
    setDepartureDateTo("");
    setSortOption("newest");
    setPage(1);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDebouncedQuery(queryInput);
    setDebouncedDeparture(departureLocation);
    setDebouncedMinPrice(minPrice);
    setDebouncedMaxPrice(maxPrice);
    setPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div>
      {/* Compact Catalog Header + Unified Search Bar */}
      <section className="relative z-20 border-b border-border bg-white">
        <div className="mx-auto max-w-[1280px] px-6 py-8">
          <nav className="mb-3 flex items-center gap-2 text-xs text-muted">
            <Link to="/" className="hover:text-navy-900">
              Trang chủ
            </Link>
            <span>/</span>
            <span className="font-medium text-navy-900">Khám phá Tour</span>
          </nav>

          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="font-heading text-3xl font-bold text-navy-900">
                Khám phá Tour
              </h1>
              <p className="mt-1.5 text-sm text-body">
                Chọn điểm đến, điểm khởi hành hoặc tên tour để tìm lịch trình
                phù hợp nhất.
              </p>
            </div>
            <p className="tabular text-sm font-medium text-navy-900">
              {totalCatalogCount > 0
                ? `${totalCatalogCount} hành trình đang mở bán`
                : ""}
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="mt-6 rounded-lg border border-border bg-ivory p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1.15fr)_minmax(0,1.05fr)_minmax(0,1fr)_136px] lg:items-end">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-navy-900">
                  Điểm đến
                </label>
                <Combobox
                  value={queryInput}
                  onChange={(val) => {
                    setQueryInput(val);
                    setQueryMode("search");
                    setPage(1);
                  }}
                  onSelectOption={(val) => {
                    setQueryInput(val);
                    setDebouncedQuery(val);
                    setQueryMode(val ? "destination" : "search");
                    setPage(1);
                  }}
                  options={effectiveDestinationOptions}
                  allLabel="Tất cả điểm đến"
                  sectionLabel="Điểm đến nổi bật"
                  placeholder="Chọn điểm đến hoặc tên tour..."
                  icon={<Search className="h-4 w-4" />}
                  ariaLabel="Điểm đến"
                  emptyText="Gõ tiếp từ khóa hoặc nhấn Tìm kiếm để tìm theo tên tour"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-navy-900">
                  Khởi hành từ
                </label>
                <Combobox
                  value={departureLocation}
                  onChange={(val) => {
                    setDepartureLocation(val);
                    setPage(1);
                  }}
                  onSelectOption={(val) => {
                    setDepartureLocation(val);
                    setDebouncedDeparture(val);
                    setPage(1);
                  }}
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
                  value={activePricePresetKey}
                  onChange={handleSelectPricePreset}
                  options={priceDropdownOptions}
                  icon={<Wallet className="h-4 w-4" />}
                  ariaLabel="Khoảng giá"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-navy-900">
                  Ngày khởi hành
                </label>
                <DateInput
                  value={departureDateFrom}
                  onChange={(val) => {
                    setDepartureDateFrom(val);
                    if (val && departureDateTo && val > departureDateTo) {
                      setDepartureDateTo("");
                    }
                    setPage(1);
                  }}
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
          </form>
        </div>
      </section>

      {/* Main Catalog Grid: Left Filter Sidebar + Right Tour List */}
      <section className="mx-auto max-w-[1280px] px-6 py-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Sidebar */}
          <aside className="lg:col-span-3">
            <div className="card-base p-5 lg:sticky lg:top-[96px]">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((o) => !o)}
                  className="inline-flex items-center gap-2 font-heading text-base font-semibold text-navy-900 lg:cursor-default"
                >
                  <SlidersHorizontal className="h-4 w-4 text-teal-800" />
                  <span>Bộ lọc chi tiết</span>
                  {activeFilterChips.length > 0 && (
                    <span className="tabular inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-navy-900 px-1.5 text-[11px] font-semibold text-ivory">
                      {activeFilterChips.length}
                    </span>
                  )}
                  <span className="lg:hidden">
                    {mobileFiltersOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </span>
                </button>
                {activeFilterChips.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-xs font-semibold text-teal-800 hover:underline"
                  >
                    Đặt lại
                  </button>
                )}
              </div>

              <div
                className={`mt-5 space-y-6 ${mobileFiltersOpen ? "block" : "hidden lg:block"}`}
              >
                {/* Section 1: Categories (clean pill rows instead of raw radios) */}
                <div>
                  <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted">
                    Danh mục hành trình
                  </p>
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryId(undefined);
                        setPage(1);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                        categoryId === undefined
                          ? "bg-navy-100 font-semibold text-navy-900"
                          : "text-navy-900 hover:bg-ivory"
                      }`}
                    >
                      <span className="truncate">Tất cả danh mục</span>
                      <span
                        className={`tabular shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          categoryId === undefined
                            ? "bg-navy-900 text-ivory"
                            : "bg-ivory text-muted"
                        }`}
                      >
                        {totalCatalogCount}
                      </span>
                    </button>

                    {visibleCategories.map((cat) => {
                      const active = categoryId === Number(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setCategoryId(active ? undefined : Number(cat.id));
                            setPage(1);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                            active
                              ? "bg-navy-100 font-semibold text-navy-900"
                              : "text-navy-900 hover:bg-ivory"
                          }`}
                        >
                          <span className="truncate">{cat.name}</span>
                          <span
                            className={`tabular shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              active
                                ? "bg-navy-900 text-ivory"
                                : "bg-ivory text-muted"
                            }`}
                          >
                            {cat.tourCount ?? 0}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {categories.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setShowAllCategories((s) => !s)}
                      className="mt-2 inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-teal-800 hover:underline"
                    >
                      {hiddenCategoryCount > 0 ? (
                        <>
                          Xem thêm {hiddenCategoryCount} danh mục
                          <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          Thu gọn danh mục
                          <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Section 2: Price Presets (clean 2x2 grid) + Custom Range */}
                <div className="border-t border-border pt-5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                      Ngân sách (VNĐ)
                    </p>
                    {(minPrice || maxPrice) && (
                      <button
                        type="button"
                        onClick={() => {
                          setMinPrice("");
                          setMaxPrice("");
                          setDebouncedMinPrice("");
                          setDebouncedMaxPrice("");
                          setPage(1);
                        }}
                        className="text-xs font-medium text-teal-800 hover:underline"
                      >
                        Xóa giá
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {PRICE_PRESETS.map((preset) => {
                      const active =
                        minPrice === preset.min && maxPrice === preset.max;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setMinPrice(preset.min);
                            setMaxPrice(preset.max);
                            setDebouncedMinPrice(preset.min);
                            setDebouncedMaxPrice(preset.max);
                            setPage(1);
                          }}
                          className={`rounded-md px-2.5 py-2 text-center text-xs font-medium transition-colors ${
                            active
                              ? "bg-navy-900 text-ivory"
                              : "border border-border bg-ivory text-navy-900 hover:bg-navy-100"
                          }`}
                        >
                          {preset.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-muted">
                        Tối thiểu
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500000}
                        value={minPrice}
                        onChange={(e) => {
                          setMinPrice(e.target.value);
                          setPage(1);
                        }}
                        placeholder="0 ₫"
                        className="input-base tabular h-10 px-3 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-muted">
                        Tối đa
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500000}
                        value={maxPrice}
                        onChange={(e) => {
                          setMaxPrice(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Không giới hạn"
                        className="input-base tabular h-10 px-3 text-xs"
                      />
                    </div>
                  </div>

                  {hasInvalidPriceRange ? (
                    <p className="mt-2 text-xs font-medium text-red-600">
                      Giá tối thiểu không được lớn hơn giá tối đa.
                    </p>
                  ) : (
                    (minPrice || maxPrice) && (
                      <div className="tabular mt-2.5 rounded-sm bg-ivory px-3 py-1.5 text-xs font-medium text-navy-900">
                        {minPrice ? formatVND(minPrice) : "0 ₫"} —{" "}
                        {maxPrice ? formatVND(maxPrice) : "Không giới hạn"}
                      </div>
                    )
                  )}
                </div>

                {/* Section 3: Departure Date Range */}
                <div className="border-t border-border pt-5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                      <Calendar className="h-3.5 w-3.5 text-teal-800" />
                      Ngày khởi hành
                    </p>
                    {(departureDateFrom || departureDateTo) && (
                      <button
                        type="button"
                        onClick={() => {
                          setDepartureDateFrom("");
                          setDepartureDateTo("");
                          setPage(1);
                        }}
                        className="text-xs font-medium text-teal-800 hover:underline"
                      >
                        Xóa ngày
                      </button>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-muted">
                        Từ ngày
                      </label>
                      <DateInput
                        value={departureDateFrom}
                        onChange={(val) => {
                          setDepartureDateFrom(val);
                          if (val && departureDateTo && val > departureDateTo) {
                            setDepartureDateTo("");
                          }
                          setPage(1);
                        }}
                        size="sm"
                        ariaLabel="Từ ngày"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-muted">
                        Đến ngày
                      </label>
                      <DateInput
                        value={departureDateTo}
                        onChange={(val) => {
                          setDepartureDateTo(val);
                          setPage(1);
                        }}
                        minDate={departureDateFrom || undefined}
                        size="sm"
                        direction="up"
                        ariaLabel="Đến ngày"
                      />
                    </div>
                    {hasInvalidDateRange && (
                      <div className="flex items-center justify-between gap-2 rounded-sm bg-red-100 px-2.5 py-1.5 text-xs text-red-800">
                        <span>Từ ngày phải trước Đến ngày.</span>
                        <button
                          type="button"
                          onClick={() => {
                            const prevFrom = departureDateFrom;
                            setDepartureDateFrom(departureDateTo);
                            setDepartureDateTo(prevFrom);
                            setPage(1);
                          }}
                          className="shrink-0 font-semibold underline"
                        >
                          Đổi lại
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Tour Results */}
          <div className="lg:col-span-9">
            {/* Active filter chips */}
            {activeFilterChips.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {activeFilterChips.map((chip) => (
                  <span
                    key={chip.key}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-navy-900"
                  >
                    {chip.label}
                    <button
                      type="button"
                      onClick={chip.onClear}
                      aria-label={`Bỏ lọc ${chip.label}`}
                      className="text-muted hover:text-navy-900"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-medium text-teal-800 hover:underline"
                >
                  Xóa tất cả
                </button>
              </div>
            )}

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="tabular text-sm font-medium text-navy-900">
                Tìm thấy{" "}
                <span className="font-semibold">{meta.totalItems}</span> tour
                phù hợp
              </p>

              <div className="flex items-center gap-2.5">
                <span className="text-sm text-body">Sắp xếp:</span>
                <div className="w-[200px]">
                  <SelectDropdown
                    value={sortOption}
                    onChange={(next) => {
                      setSortOption(next);
                      setPage(1);
                    }}
                    options={SORT_OPTIONS}
                    icon={<ArrowUpDown className="h-3.5 w-3.5" />}
                    size="sm"
                    align="right"
                    ariaLabel="Sắp xếp tour"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="mb-6 flex items-center justify-between rounded-md border border-red-600 bg-red-100 px-4 py-3 text-sm text-red-800">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => setError("")}
                  aria-label="Đóng thông báo"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((n) => (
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
                  Hãy thử mở rộng khoảng giá, chọn điểm đến khác hoặc xóa bớt bộ
                  lọc đang áp dụng.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="btn-primary mt-5"
                >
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
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  onPageChange={handlePageChange}
                />
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
