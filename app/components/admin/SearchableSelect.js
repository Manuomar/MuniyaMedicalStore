"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

/**
 * Reusable searchable dropdown for ERP forms.
 * options: [{ value: string, label: string, sublabel?: string, keywords?: string }]
 */
export default function SearchableSelect({
  options = [],
  value = "",
  onChange,
  placeholder = "Select...",
  searchPlaceholder = "Type to search...",
  clearable = true,
  required = false,
  disabled = false,
  emptyText = "No matching options",
  className = "",
}) {
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const selected = useMemo(
    () => options.find((o) => String(o.value) === String(value)) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      `${o.label || ""} ${o.sublabel || ""} ${o.keywords || ""}`.toLowerCase().includes(q)
    );
  }, [options, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    const onOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", onOutside);
    };
  }, [open]);

  function pick(val) {
    onChange?.(val);
    setOpen(false);
    setQuery("");
  }

  function handleKeyDown(e) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setQuery("");
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[activeIdx]) pick(filtered[activeIdx].value);
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {/* Hidden input for native required form validation */}
      {required && (
        <input
          tabIndex={-1}
          value={value || ""}
          onChange={() => {}}
          required
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0 opacity-0"
        />
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-left text-xs transition ${
          open ? "border-forest ring-2 ring-forest/15" : "border-gray-200 hover:border-gray-300"
        } ${disabled ? "opacity-50" : ""}`}
      >
        <span className="min-w-0 flex-1 truncate">
          {selected ? (
            <>
              <span className="font-semibold text-gray-900">{selected.label}</span>
              {selected.sublabel && (
                <span className="ml-1.5 text-[11px] font-normal text-gray-500">
                  {selected.sublabel}
                </span>
              )}
            </>
          ) : (
            <span className="font-normal text-gray-400">{placeholder}</span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {clearable && value && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                pick("");
              }}
              aria-label="Clear selection"
              className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            >
              <X className="h-3 w-3" />
            </span>
          )}
          <ChevronDown className={`h-3.5 w-3.5 text-gray-400 transition ${open ? "rotate-180" : ""}`} />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
          <div className="relative border-b border-gray-100 p-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={searchPlaceholder}
              className="w-full rounded-lg border border-gray-200 bg-gray-50 py-1.5 pl-8 pr-2.5 text-xs focus:border-forest focus:bg-white"
            />
          </div>
          <ul className="max-h-56 overflow-y-auto py-1 text-xs">
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-gray-500">{emptyText}</li>
            ) : (
              filtered.map((o, idx) => {
                const isSel = String(o.value) === String(value);
                return (
                  <li key={`${o.value}-${idx}`}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => pick(o.value)}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition ${
                        idx === activeIdx ? "bg-gold-soft" : "hover:bg-gray-50"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className={`truncate ${isSel ? "font-bold text-forest" : "font-medium text-gray-900"}`}>
                          {o.label}
                        </div>
                        {o.sublabel && (
                          <div className="truncate text-[10px] text-gray-500">{o.sublabel}</div>
                        )}
                      </div>
                      {isSel && <Check className="h-3.5 w-3.5 shrink-0 text-forest" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
