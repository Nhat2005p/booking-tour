import React, { useRef } from 'react';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  ariaLabelPrefix?: string;
}

export const OtpInput: React.FC<OtpInputProps> = ({
  value,
  onChange,
  length = 6,
  disabled = false,
  ariaLabelPrefix = 'Chữ số OTP thứ',
}) => {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const normalized = value.replace(/\D/g, '').slice(0, length);
  const digits = Array.from({ length }, (_, idx) => normalized[idx] || '');

  const focusBox = (index: number) => {
    const clamped = Math.max(0, Math.min(length - 1, index));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  };

  const applyStringFromIndex = (startIndex: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) return;

    const next = [...digits];
    // If pasting a full code (e.g. 6 digits) into any box, fill from box 0
    const writeStart = clean.length >= length ? 0 : startIndex;
    for (let i = 0; i < clean.length && writeStart + i < length; i += 1) {
      next[writeStart + i] = clean[i];
    }
    const joined = next.join('').slice(0, length);
    onChange(joined);

    const nextFocus = Math.min(length - 1, writeStart + clean.length);
    focusBox(nextFocus);
  };

  const handleChange = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!raw) {
      const next = [...digits];
      next[index] = '';
      onChange(next.join(''));
      return;
    }
    applyStringFromIndex(index, raw);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = '';
        onChange(next.join(''));
      } else if (index > 0) {
        next[index - 1] = '';
        onChange(next.join(''));
        focusBox(index - 1);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusBox(index - 1);
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    applyStringFromIndex(index, pasted);
  };

  return (
    <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={length}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleChange(idx, e)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={(e) => handlePaste(idx, e)}
          onFocus={(e) => e.currentTarget.select()}
          aria-label={`${ariaLabelPrefix} ${idx + 1}`}
          className={`tabular h-12 w-full rounded-md border bg-white text-center font-heading text-xl font-bold text-navy-900 transition-colors focus:border-navy-900 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
            digit ? 'border-navy-900 bg-ivory' : 'border-border'
          }`}
        />
      ))}
    </div>
  );
};

