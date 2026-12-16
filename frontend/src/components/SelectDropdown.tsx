import { Check, ChevronDown } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

export interface SelectOption<T extends string = string> {
  label: string;
  value: T;
}

interface SelectDropdownProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  icon?: React.ReactNode;
  placeholder?: string;
  ariaLabel?: string;
  size?: 'md' | 'sm' | 'xs';
  align?: 'left' | 'right';
  direction?: 'down' | 'up';
  minMenuWidthClass?: string;
  className?: string;
}

export function SelectDropdown<T extends string = string>({
  value,
  onChange,
  options,
  icon,
  placeholder = 'Chọn...',
  ariaLabel,
  size = 'md',
  align = 'left',
  direction = 'down',
  minMenuWidthClass = 'min-w-full',
  className = '',
}: SelectDropdownProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption = options.find((o) => o.value === value);
  const displayLabel = selectedOption?.label ?? placeholder;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
    }
  };

  const triggerSizeClass =
    size === 'xs'
      ? 'h-8 rounded-sm bg-ivory px-2.5 text-xs'
      : size === 'sm'
        ? 'h-10 rounded-md bg-white px-3.5 text-sm'
        : 'h-[44px] rounded-md bg-white px-4 text-sm';

  const optionSizeClass = size === 'xs' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={handleKeyDown}
        className={`flex w-full items-center justify-between gap-2 border text-left font-body text-navy-900 transition-colors hover:border-navy-900 ${triggerSizeClass} ${
          open ? 'border-navy-900' : 'border-border'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon && <span className="shrink-0 text-muted">{icon}</span>}
          <span
            className={`truncate ${selectedOption ? 'font-medium text-navy-900' : 'text-muted'}`}
          >
            {displayLabel}
          </span>
        </span>
        <ChevronDown
          className={`shrink-0 text-muted transition-transform duration-150 ${
            size === 'xs' ? 'h-3.5 w-3.5' : 'h-4 w-4'
          } ${open ? 'rotate-180 text-navy-900' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`dropdown-scroll shadow-popover absolute z-50 max-h-64 overflow-y-auto rounded-lg border border-border bg-white p-1.5 ${minMenuWidthClass} ${
            direction === 'up' ? 'bottom-full mb-2' : 'mt-2'
          } ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          <div className="space-y-0.5">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value || '__empty__'}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-md text-left transition-colors ${optionSizeClass} ${
                    isSelected
                      ? 'bg-ivory font-semibold text-navy-900'
                      : 'text-navy-900 hover:bg-ivory'
                  }`}
                >
                  <span className="whitespace-nowrap">{opt.label}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-teal-800" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
