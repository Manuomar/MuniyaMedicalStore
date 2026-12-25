"use client";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";

/**
 * Reusable Admin ERP search bar with debounced filtering, explicit Search button,
 * and quick Clear button. Keeps typing instant and prevents redundant filter/API triggers.
 */
export default function AdminSearchBar({
  value = "",
  onSearch,
  placeholder = "Search...",
  debounceMs = 350,
  className = "",
}) {
  const [draft, setDraft] = useState(value);
  const lastEmittedRef = useRef(value);

  useEffect(() => {
    if (value !== lastEmittedRef.current) {
      lastEmittedRef.current = value;
      setDraft(value);
    }
  }, [value]);

  useEffect(() => {
    if (debounceMs <= 0) return;
    if (draft === lastEmittedRef.current) return;
    const t = setTimeout(() => {
      lastEmittedRef.current = draft;
      onSearch(draft);
    }, debounceMs);
    return () => clearTimeout(t);
  }, [draft, debounceMs, onSearch]);

  const triggerNow = (next) => {
    lastEmittedRef.current = next;
    setDraft(next);
    onSearch(next);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        triggerNow(draft);
      }}
      className={`flex items-center gap-2 ${className}`}
    >
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="search"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-8 text-sm text-gray-900 transition focus:border-forest"
        />
        {draft && (
          <button
            type="button"
            onClick={() => triggerNow("")}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <button
        type="submit"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-forest-light"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Search</span>
      </button>
    </form>
  );
}
