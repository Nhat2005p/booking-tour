import { Check, ChevronDown, MapPin, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

const normalizeVi = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

export interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  onSelectOption?: (value: string) => void;
  options: string[];
  placeholder?: string;
  allLabel?: string;
  sectionLabel?: string;
  icon?: React.ReactNode;
  optionIcon?: React.ReactNode;
  ariaLabel?: string;
  emptyText?: string;
}

export const Combobox: React.FC<ComboboxProps> = ({
  value,
  onChange,
  onSelectOption,
  options,
  placeholder = 'Chọn hoặc nhập...',
  allLabel,
  sectionLabel,
  icon,
  optionIcon,
  ariaLabel,
  emptyText = 'Không tìm thấy gợi ý phù hợp',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [hasTyped, setHasTyped] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setHasTyped(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = useMemo(() => {
    if (!hasTyped || !value.trim()) return options;
    const query = normalizeVi(value);
    return options.filter((opt) => normalizeVi(opt).includes(query));
  }, [options, value, hasTyped]);

  const showAllRow = Boolean(allLabel && (!hasTyped || !value.trim()));

  const menuItems = useMemo(() => {
    const items: { label: string; value: string; isAll?: boolean }[] = [];
    if (showAllRow && allLabel) {
      items.push({ label: allLabel, value: '', isAll: true });
    }
    for (const opt of filteredOptions) {
      items.push({ label: opt, value: opt });
    }
    return items;
  }, [showAllRow, allLabel, filteredOptions]);

  const commitSelection = (nextValue: string) => {
    onChange(nextValue);
    if (onSelectOption) {
      onSelectOption(nextValue);
    }
    setOpen(false);
    setHasTyped(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(0);
      } else {
        setActiveIndex((prev) => (menuItems.length === 0 ? -1 : (prev + 1) % menuItems.length));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(menuItems.length - 1);
      } else {
        setActiveIndex((prev) =>
          menuItems.length === 0 ? -1 : (prev - 1 + menuItems.length) % menuItems.length,
        );
      }
    } else if (e.key === 'Enter' && open && activeIndex >= 0 && activeIndex < menuItems.length) {
      e.preventDefault();
      commitSelection(menuItems[activeIndex].value);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setHasTyped(false);
      setActiveIndex(-1);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    commitSelection('');
    inputRef.current?.focus();
  };

  const toggleDropdown = () => {
    if (open) {
      setOpen(false);
      setHasTyped(false);
      setActiveIndex(-1);
    } else {
      setOpen(true);
      setHasTyped(false);
      setActiveIndex(-1);
      inputRef.current?.focus();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      {icon && (
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">
          {icon}
        </span>
      )}

      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-label={ariaLabel || placeholder}
        value={value}
        onFocus={() => {
          setOpen(true);
          setHasTyped(false);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setHasTyped(true);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={`input-base ${icon ? 'pl-10' : ''} ${value ? 'pr-16' : 'pr-10'} ${
          open ? 'border-navy-900' : ''
        }`}
      />

      <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
        {value && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Xóa lựa chọn"
            className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-muted transition-colors hover:bg-ivory hover:text-navy-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          onClick={toggleDropdown}
          aria-label={open ? 'Đóng danh sách' : 'Mở danh sách'}
          className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-muted transition-colors hover:bg-ivory hover:text-navy-900"
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-150 ${open ? 'rotate-180 text-navy-900' : ''}`}
          />
        </button>
      </div>

      {open && (
        <div
          role="listbox"
          className="dropdown-scroll shadow-popover absolute left-0 right-0 z-50 mt-2 max-h-72 overflow-y-auto rounded-lg border border-border bg-white p-2"
        >
          {menuItems.length === 0 ? (
            <p className="px-3 py-3 text-center text-xs text-muted">{emptyText}</p>
          ) : (
            <>
              {showAllRow && allLabel && (
                <div className="mb-1.5 border-b border-border pb-1.5">
                  <button
                    type="button"
                    role="option"
                    aria-selected={value === ''}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitSelection('');
                    }}
                    onMouseEnter={() => setActiveIndex(0)}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                      value === ''
                        ? 'bg-ivory font-semibold text-navy-900'
                        : activeIndex === 0
                          ? 'bg-ivory text-navy-900'
                          : 'text-body hover:bg-ivory hover:text-navy-900'
                    }`}
                  >
                    <span>{allLabel}</span>
                    {value === '' && <Check className="h-4 w-4 shrink-0 text-teal-800" />}
                  </button>
                </div>
              )}

              {sectionLabel && filteredOptions.length > 0 && (
                <p className="px-3 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
                  {sectionLabel}
                </p>
              )}

              <div className="space-y-0.5">
                {filteredOptions.map((opt, optIdx) => {
                  const menuIdx = showAllRow ? optIdx + 1 : optIdx;
                  const isSelected = opt === value;
                  const isHighlighted = menuIdx === activeIndex;
                  return (
                    <button
                      key={opt}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        commitSelection(opt);
                      }}
                      onMouseEnter={() => setActiveIndex(menuIdx)}
                      className={`flex w-full items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
                        isSelected
                          ? 'bg-ivory font-semibold text-navy-900'
                          : isHighlighted
                            ? 'bg-ivory text-navy-900'
                            : 'text-navy-900 hover:bg-ivory'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm ${
                            isSelected
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-ivory text-muted'
                          }`}
                        >
                          {optionIcon ?? <MapPin className="h-3.5 w-3.5" />}
                        </span>
                        <span className="truncate">{opt}</span>
                      </span>
                      {isSelected && <Check className="h-4 w-4 shrink-0 text-teal-800" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
