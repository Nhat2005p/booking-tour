import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SelectDropdown } from './SelectDropdown';

const WEEKDAYS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const MONTHS_VI = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12',
];

const pad2 = (n: number) => String(n).padStart(2, '0');

const isoToDisplay = (iso: string): string => {
  if (!iso) return '';
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  return `${match[3]}/${match[2]}/${match[1]}`;
};

const parseDisplayToIso = (text: string): string | null => {
  const match = text.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
};

const parseIsoParts = (iso: string): { year: number; month: number; day: number } | null => {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]) - 1,
    day: Number(match[3]),
  };
};

const formatDigitsWithSlashes = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

export interface DateInputProps {
  value: string; // ISO YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  required?: boolean;
  size?: 'md' | 'sm';
  align?: 'left' | 'right';
  direction?: 'down' | 'up';
  minDate?: string; // ISO YYYY-MM-DD
  maxDate?: string; // ISO YYYY-MM-DD
  minYear?: number;
  maxYear?: number;
  className?: string;
}

export const DateInput: React.FC<DateInputProps> = ({
  value,
  onChange,
  placeholder = 'dd/mm/yyyy',
  ariaLabel,
  required = false,
  size = 'md',
  align = 'left',
  direction = 'down',
  minDate,
  maxDate,
  minYear = 1930,
  maxYear = 2035,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [text, setText] = useState(() => isoToDisplay(value));
  const [open, setOpen] = useState(false);

  const today = useMemo(() => new Date(), []);
  const todayIso = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;

  const initialParts = parseIsoParts(value);
  const [viewYear, setViewYear] = useState(initialParts?.year ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialParts?.month ?? today.getMonth());

  // Keep display text & calendar view synced with external value changes
  useEffect(() => {
    setText(isoToDisplay(value));
    const parts = parseIsoParts(value);
    if (parts) {
      setViewYear(parts.year);
      setViewMonth(parts.month);
    }
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setText(isoToDisplay(value));
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [value]);

  const yearOptions = useMemo(() => {
    const list: number[] = [];
    for (let y = maxYear; y >= minYear; y -= 1) {
      list.push(y);
    }
    return list;
  }, [minYear, maxYear]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    // Convert Sunday (0) -> 6, Monday (1) -> 0
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(d);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatDigitsWithSlashes(e.target.value);
    setText(formatted);
    if (formatted === '') {
      onChange('');
      return;
    }
    if (formatted.length === 10) {
      const parsed = parseDisplayToIso(formatted);
      if (parsed) {
        onChange(parsed);
        const parts = parseIsoParts(parsed);
        if (parts) {
          setViewYear(parts.year);
          setViewMonth(parts.month);
        }
      }
    }
  };

  const handleBlur = () => {
    if (!text.trim()) {
      if (value) onChange('');
      return;
    }
    const parsed = parseDisplayToIso(text);
    if (parsed) {
      if (parsed !== value) onChange(parsed);
      setText(isoToDisplay(parsed));
    } else {
      // Revert invalid partial input to last valid value
      setText(isoToDisplay(value));
    }
  };

  const handlePickDay = (day: number) => {
    const iso = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
    onChange(iso);
    setText(isoToDisplay(iso));
    setOpen(false);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => Math.max(minYear, y - 1));
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => Math.min(maxYear, y + 1));
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setText('');
    setOpen(false);
  };

  const sizeClass = size === 'sm' ? 'h-10 text-xs' : 'h-[44px] text-sm';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        required={required}
        pattern={required ? '\\d{2}/\\d{2}/\\d{4}' : undefined}
        value={text}
        onFocus={() => setOpen(true)}
        onChange={handleTextChange}
        onBlur={handleBlur}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className={`input-base tabular ${sizeClass} pl-3.5 ${
          value && !required ? 'pr-16' : 'pr-10'
        } ${open ? 'border-navy-900' : ''}`}
      />

      <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
        {value && !required && (
          <button
            type="button"
            tabIndex={-1}
            onClick={handleClear}
            aria-label="Xóa ngày"
            className="inline-flex h-6 w-6 items-center justify-center rounded-sm text-muted transition-colors hover:bg-ivory hover:text-navy-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOpen((o) => !o)}
          aria-label="Mở lịch chọn ngày"
          className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-muted transition-colors hover:bg-ivory hover:text-navy-900"
        >
          <Calendar className={`h-4 w-4 ${open ? 'text-navy-900' : ''}`} />
        </button>
      </div>

      {open && (
        <div
          className={`shadow-popover absolute z-50 w-[292px] rounded-lg border border-border bg-white p-3.5 ${
            direction === 'up' ? 'bottom-full mb-2' : 'mt-2'
          } ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          {/* Calendar Header: Prev / Month / Year / Next */}
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handlePrevMonth}
              aria-label="Tháng trước"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border bg-white text-navy-900 transition-colors hover:bg-ivory"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <SelectDropdown
                value={String(viewMonth)}
                onChange={(val) => setViewMonth(Number(val))}
                options={MONTHS_VI.map((label, idx) => ({ value: String(idx), label }))}
                size="xs"
                ariaLabel="Chọn tháng"
                minMenuWidthClass="min-w-[110px]"
                className="w-[104px]"
              />
              <SelectDropdown
                value={String(viewYear)}
                onChange={(val) => setViewYear(Number(val))}
                options={yearOptions.map((y) => ({ value: String(y), label: String(y) }))}
                size="xs"
                align="right"
                ariaLabel="Chọn năm"
                minMenuWidthClass="min-w-[84px]"
                className="tabular w-[78px]"
              />
            </div>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleNextMonth}
              aria-label="Tháng sau"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border bg-white text-navy-900 transition-colors hover:bg-ivory"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS_VI.map((day) => (
              <span key={day} className="py-1 text-[11px] font-semibold text-muted">
                {day}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="mt-1 grid grid-cols-7 gap-1">
            {calendarCells.map((day, idx) => {
              if (day === null) {
                return <span key={`empty-${idx}`} className="h-8" />;
              }
              const cellIso = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
              const isSelected = cellIso === value;
              const isToday = cellIso === todayIso;
              const isDisabled =
                (minDate ? cellIso < minDate : false) || (maxDate ? cellIso > maxDate : false);
              return (
                <button
                  key={cellIso}
                  type="button"
                  disabled={isDisabled}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (!isDisabled) handlePickDay(day);
                  }}
                  className={`tabular inline-flex h-8 w-full items-center justify-center rounded-sm text-xs transition-colors ${
                    isDisabled
                      ? 'cursor-not-allowed text-muted opacity-40'
                      : isSelected
                        ? 'bg-navy-900 font-semibold text-ivory'
                        : isToday
                          ? 'border border-teal-500 bg-teal-100 font-semibold text-teal-800 hover:bg-navy-100'
                          : 'text-navy-900 hover:bg-ivory'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Footer Quick Actions */}
          <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(todayIso);
                setText(isoToDisplay(todayIso));
                setOpen(false);
              }}
              className="text-xs font-semibold text-teal-800 hover:underline"
            >
              Hôm nay ({isoToDisplay(todayIso)})
            </button>
            {!required && value && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange('');
                  setText('');
                  setOpen(false);
                }}
                className="text-xs font-medium text-muted hover:text-navy-900"
              >
                Xóa
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
