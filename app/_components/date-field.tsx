"use client";

import { useRef } from "react";

type DateFieldProps = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  required?: boolean;
  id?: string;
};

/**
 * A real date control: the native date input does the typing, and the
 * calendar button opens the browser calendar picker. showPicker() is only
 * called from this click handler (a user gesture) and is guarded, because
 * it throws when the input is not mutable or is not visible. On any
 * failure we focus the input instead, so the click never throws and never
 * submits the surrounding form.
 */
export default function DateField({ value, onChange, label, required, id }: DateFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function openCalendar() {
    const input = inputRef.current;
    if (!input) return;
    try {
      input.showPicker?.();
    } catch {
      input.focus();
    }
  }

  return (
    <span className="cb-date-field">
      <input
        ref={inputRef}
        id={id}
        type="date"
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
      />
      <button
        type="button"
        className="cb-date-button"
        onClick={openCalendar}
        aria-label={`Open calendar for ${label}`}
        title="Open calendar"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M8 3v4M16 3v4M3 10h18" />
        </svg>
      </button>
    </span>
  );
}
