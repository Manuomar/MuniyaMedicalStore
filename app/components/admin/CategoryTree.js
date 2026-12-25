"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Tag,
  Plus,
  Save,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Info,
} from "lucide-react";
import { GST_RATES, SCHEDULE_CODES } from "../../../lib/constants";

const COMMON_HSN_GUIDE = [
  { code: "3004", desc: "Allopathic & Ayurvedic medicines / formulations" },
  { code: "3002", desc: "Vaccines, insulin, human blood, serums" },
  { code: "3005", desc: "First aid, gauze, bandages, dressings" },
  { code: "2106", desc: "Vitamins, protein & dietary supplements" },
  { code: "3304", desc: "Skin care, ointments, cosmetics" },
  { code: "1901", desc: "Baby food, infant milk & malt preparations" },
  { code: "9018", desc: "Medical instruments, glucometers, BP monitors" },
];

export default function CategoryTree({ categories = [], metricsMap, onSaved }) {
  const [expanded, setExpanded] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const tree = useMemo(() => {
    const byId = new Map(categories.map((c) => [String(c._id), c]));
    const childrenMap = new Map();
    const roots = [];

    for (const c of categories) {
      const pid = c.parentId && byId.has(String(c.parentId)) ? String(c.parentId) : "";
      if (!pid) {
        roots.push(c);
      } else {
        if (!childrenMap.has(pid)) childrenMap.set(pid, []);
        childrenMap.get(pid).push(c);
      }
    }

    const sortNodes = (arr) =>
      [...arr].sort(
        (a, b) =>
          Number(a.active === false) - Number(b.active === false) ||
          a.name.localeCompare(b.name)
      );

    return { roots: sortNodes(roots), childrenMap, sortNodes };
  }, [categories]);

  const selectNode = (cat) => {
    setSelectedId(cat._id);
    setMsg({ type: "", text: "" });
    setDraft({
      _id: cat._id,
      name: cat.name || "",
      description: cat.description || "",
      parentId: cat.parentId || "",
      hsn: cat.hsn || "3004",
      defaultGst: cat.defaultGst ?? 12,
      defaultSchedule: cat.defaultSchedule || "OTC",
      defaultLowStock: cat.defaultLowStock ?? 10,
      defaultPackUnit: cat.defaultPackUnit || "",
      defaultCountry: cat.defaultCountry || "India",
      active: cat.active !== false,
    });
  };

  const toggleExpand = (id) =>
    setExpanded((prev) => ({ ...prev, [id]: prev[id] === false ? true : false }));

  async function saveDraft(e) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const r = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          defaultGst: Number(draft.defaultGst),
          defaultLowStock: Number(draft.defaultLowStock),
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg({ type: "error", text: j.error || "Could not save presets." });
      } else {
        setMsg({ type: "success", text: `Saved defaults for "${draft.name}".` });
        if (typeof onSaved === "function") await onSaved();
      }
    } catch {
      setMsg({ type: "error", text: "Network error. Please try again." });
    }
    setBusy(false);
  }

  function renderNode(cat, depth = 0) {
    const kids = tree.sortNodes(tree.childrenMap.get(String(cat._id)) || []);
    const isOpen = expanded[cat._id] !== false;
    const isSel = selectedId === cat._id;
    const m = metricsMap?.get(cat.name.toLowerCase()) || { count: 0, units: 0 };

    return (
      <div key={cat._id} className={depth > 0 ? "ml-5 border-l border-dashed border-emerald-200 pl-3" : ""}>
        <div
          onClick={() => selectNode(cat)}
          className={`group flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
            isSel
              ? "border-forest bg-mint-soft/80 shadow-xs"
              : "border-transparent hover:border-gray-200 hover:bg-gray-50"
          } ${cat.active === false ? "opacity-60" : ""}`}
        >
          <div className="flex min-w-0 items-center gap-2">
            {kids.length > 0 ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpand(cat._id);
                }}
                className="rounded p-0.5 text-gray-500 hover:bg-white hover:text-forest"
                aria-label={isOpen ? "Collapse branch" : "Expand branch"}
              >
                {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            ) : (
              <span className="inline-block w-5" />
            )}

            {kids.length > 0 ? (
              isOpen ? (
                <FolderOpen className="h-4 w-4 shrink-0 text-forest" />
              ) : (
                <Folder className="h-4 w-4 shrink-0 text-forest" />
              )
            ) : (
              <Tag className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
            )}

            <span className="truncate text-sm font-semibold text-gray-900">{cat.name}</span>
            {cat.active === false && (
              <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                Disabled
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            <span className="rounded-md border border-emerald-200 bg-white px-2 py-0.5 font-mono font-bold text-forest">
              HSN {cat.hsn || "3004"}
            </span>
            <span className="rounded-md bg-sky-50 px-2 py-0.5 font-bold text-sky-800 tabular-nums">
              {cat.defaultGst ?? 12}% GST
            </span>
            <span
              className={`rounded-md px-2 py-0.5 font-bold ${
                (cat.defaultSchedule || "OTC") === "OTC"
                  ? "bg-emerald-50 text-emerald-800"
                  : (cat.defaultSchedule || "OTC") === "H1"
                    ? "bg-red-50 text-red-800"
                    : "bg-amber-50 text-amber-800"
              }`}
            >
              {cat.defaultSchedule || "OTC"}
            </span>
            <span className="hidden rounded-md bg-gray-100 px-2 py-0.5 font-medium text-gray-600 sm:inline tabular-nums">
              Low: {cat.defaultLowStock ?? 10}
            </span>
            <span className="rounded-full bg-gray-100 px-2 py-0.5 font-semibold text-gray-700 tabular-nums">
              {m.count} items
            </span>
            <Link
              href={`/admin/categories/new?parentId=${cat._id}`}
              onClick={(e) => e.stopPropagation()}
              title={`Add sub-category under ${cat.name}`}
              className="inline-flex items-center gap-0.5 rounded-md border border-gray-200 bg-white px-1.5 py-0.5 font-semibold text-forest opacity-80 hover:border-forest hover:opacity-100"
            >
              <Plus className="h-3 w-3" /> Sub
            </Link>
            <Link
              href={`/admin/categories/${cat._id}`}
              onClick={(e) => e.stopPropagation()}
              title="Open category details"
              className="rounded-md border border-gray-200 bg-white p-1 text-gray-600 hover:bg-gray-100"
            >
              <Eye className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {kids.length > 0 && isOpen && (
          <div className="mt-1 space-y-1">{kids.map((kid) => renderNode(kid, depth + 1))}</div>
        )}
      </div>
    );
  }

  const parentChoices = categories.filter(
    (c) => !draft || (c._id !== draft._id && c.active !== false)
  );

  return (
    <div className="grid items-start gap-5 lg:grid-cols-12">
      {/* Left: Interactive Expandable Tree */}
      <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">
              Category &amp; HSN Master Tree
            </h2>
            <p className="text-[11px] text-gray-500">
              Click any branch to edit its default HSN, GST %, Schedule, and Low-Stock alert.
            </p>
          </div>
          <Link
            href="/admin/categories/new"
            className="inline-flex items-center gap-1 rounded-full bg-forest px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-forest-light"
          >
            <Plus className="h-3.5 w-3.5" /> Add Root Group
          </Link>
        </div>

        <div className="space-y-1.5">
          {tree.roots.length === 0 ? (
            <p className="py-8 text-center text-xs text-gray-500">No categories found.</p>
          ) : (
            tree.roots.map((cat) => renderNode(cat, 0))
          )}
        </div>

        {/* Common Indian Pharmacy HSN Quick Reference */}
        <div className="rounded-xl border border-emerald-100 bg-mint-bubble/70 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-forest">
            <Info className="h-3.5 w-3.5" /> Quick Pharmacy HSN Reference (India GST)
          </div>
          <div className="mt-2 grid gap-1.5 text-[10.5px] sm:grid-cols-2">
            {COMMON_HSN_GUIDE.map((h) => (
              <div key={h.code} className="flex items-center gap-2 text-gray-700">
                <span className="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-forest ring-1 ring-emerald-200">
                  {h.code}
                </span>
                <span className="truncate">{h.desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Inline Quick-Edit Defaults Inspector */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs lg:sticky lg:top-6 lg:col-span-5">
        {!draft ? (
          <div className="py-12 text-center">
            <FolderOpen className="mx-auto h-10 w-10 text-emerald-200" />
            <h3 className="mt-3 text-sm font-bold text-gray-900">Select a Category</h3>
            <p className="mx-auto mt-1 max-w-xs text-xs text-gray-500">
              Click any item in the tree on the left to set its default <strong>HSN Code</strong>,{" "}
              <strong>GST %</strong>, <strong>Schedule</strong>, <strong>Low-Stock Qty</strong>, and{" "}
              <strong>Parent Group</strong>.
            </p>
          </div>
        ) : (
          <form onSubmit={saveDraft} className="space-y-4 text-xs">
            <div className="border-b border-gray-100 pb-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-forest">
                Editing Category Defaults
              </div>
              <h3 className="text-base font-extrabold text-gray-900">{draft.name}</h3>
            </div>

            {msg.text && (
              <div
                role="status"
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium ${
                  msg.type === "error"
                    ? "border-red-200 bg-red-50 text-red-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-900"
                }`}
              >
                {msg.type === "error" ? (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>{msg.text}</span>
              </div>
            )}

            <label className="block space-y-1 font-semibold text-gray-800">
              Category Name *
              <input
                required
                minLength={2}
                maxLength={60}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-normal focus:border-forest"
              />
            </label>

            <label className="block space-y-1 font-semibold text-gray-800">
              Parent Category (Move in Tree)
              <select
                value={draft.parentId}
                onChange={(e) => setDraft({ ...draft, parentId: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal focus:border-forest"
              >
                <option value="">— Top-Level (Root Group) —</option>
                {parentChoices.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 font-semibold text-gray-800">
                Default HSN Code
                <input
                  required
                  maxLength={12}
                  value={draft.hsn}
                  onChange={(e) =>
                    setDraft({ ...draft, hsn: e.target.value.replace(/[^0-9A-Za-z]/g, "") })
                  }
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-sm font-bold text-gray-900 focus:border-forest"
                />
              </label>

              <label className="block space-y-1 font-semibold text-gray-800">
                Default GST %
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={draft.defaultGst}
                  onChange={(e) => setDraft({ ...draft, defaultGst: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-bold tabular-nums focus:border-forest"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-[10px] font-semibold text-gray-500">Quick GST:</span>
              {GST_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setDraft({ ...draft, defaultGst: rate })}
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                    Number(draft.defaultGst) === rate
                      ? "border-forest bg-forest text-white"
                      : "border-gray-200 bg-white text-gray-600 hover:border-forest/40"
                  }`}
                >
                  {rate}%
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 font-semibold text-gray-800">
                Default Schedule
                <select
                  value={draft.defaultSchedule}
                  onChange={(e) => setDraft({ ...draft, defaultSchedule: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-normal focus:border-forest"
                >
                  {SCHEDULE_CODES.map((code) => (
                    <option key={code} value={code}>
                      {code === "OTC" ? "OTC" : `Sch ${code}`}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 font-semibold text-gray-800">
                Low-Stock Alert
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={draft.defaultLowStock}
                  onChange={(e) => setDraft({ ...draft, defaultLowStock: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-normal tabular-nums focus:border-forest"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 font-semibold text-gray-800">
                Default Pack Size
                <input
                  maxLength={60}
                  value={draft.defaultPackUnit}
                  onChange={(e) => setDraft({ ...draft, defaultPackUnit: e.target.value })}
                  placeholder="Strip of 10"
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-normal focus:border-forest"
                />
              </label>

              <label className="block space-y-1 font-semibold text-gray-800">
                Country of Origin
                <input
                  maxLength={60}
                  value={draft.defaultCountry}
                  onChange={(e) => setDraft({ ...draft, defaultCountry: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-normal focus:border-forest"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 font-semibold text-gray-800">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                className="h-4 w-4 accent-forest"
              />
              Active (Show in product &amp; purchase dropdowns)
            </label>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-forest-light disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {busy ? "Saving..." : "Save Defaults"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
