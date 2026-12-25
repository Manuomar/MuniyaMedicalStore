"use client";
import { useEffect, useState } from "react";
import { X, Hash, Save, AlertTriangle } from "lucide-react";
import { GST_RATES } from "../../../lib/constants";

/**
 * Clean centered modal to add a new HSN + GST% code directly to a category while
 * entering a Purchase Bill or Product — saves to DB and auto-selects it immediately.
 */
export default function AddHsnModal({
  open,
  categoryRecord,
  initialGst = 12,
  onClose,
  onAdded,
}) {
  const [code, setCode] = useState("");
  const [gst, setGst] = useState(initialGst);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setCode("");
      setGst(initialGst ?? 12);
      setLabel("");
      setError("");
    }
  }, [open, initialGst]);

  if (!open) return null;

  const catName = categoryRecord?.name || "Selected Category";

  async function handleSave(e) {
    e.preventDefault();
    e.stopPropagation();

    const cleanCode = String(code || "").replace(/[^0-9A-Za-z]/g, "").toUpperCase();
    if (cleanCode.length < 4) {
      setError("HSN code must be at least 4 characters (e.g. 3004, 9619).");
      return;
    }
    const gstNum = Number(gst);
    if (!Number.isFinite(gstNum) || gstNum < 0 || gstNum > 100) {
      setError("GST % must be between 0 and 100.");
      return;
    }

    if (!categoryRecord?._id) {
      onAdded({ code: cleanCode, gst: Math.round(gstNum * 100) / 100, label: label.trim() });
      onClose();
      return;
    }

    const primary = String(categoryRecord.hsn || "3004").trim().toUpperCase();
    const extras = Array.isArray(categoryRecord.extraHsn) ? [...categoryRecord.extraHsn] : [];
    if (cleanCode === primary) {
      onAdded({ code: primary, gst: categoryRecord.defaultGst ?? gstNum, label: "Primary", updatedCategory: categoryRecord });
      onClose();
      return;
    }

    const existingIdx = extras.findIndex(
      (ex) => String(ex?.code || "").trim().toUpperCase() === cleanCode
    );
    const cleanLabel = label.trim().slice(0, 60);
    const roundedGst = Math.round(gstNum * 100) / 100;

    if (existingIdx >= 0) {
      extras[existingIdx] = {
        ...extras[existingIdx],
        gst: roundedGst,
        label: cleanLabel || extras[existingIdx].label || "",
        active: true,
      };
    } else {
      extras.push({ code: cleanCode, gst: roundedGst, label: cleanLabel, active: true });
    }

    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          _id: categoryRecord._id,
          name: categoryRecord.name,
          description: categoryRecord.description || "",
          parentId: categoryRecord.parentId || "",
          hsn: categoryRecord.hsn || "3004",
          defaultGst: categoryRecord.defaultGst ?? 12,
          defaultSchedule: categoryRecord.defaultSchedule || "OTC",
          defaultLowStock: categoryRecord.defaultLowStock ?? 10,
          defaultPackUnit: categoryRecord.defaultPackUnit || "",
          defaultCountry: categoryRecord.defaultCountry || "India",
          extraHsn: extras,
          active: categoryRecord.active !== false,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(j.error || "Could not save HSN code.");
      } else {
        onAdded({
          code: cleanCode,
          gst: roundedGst,
          label: cleanLabel,
          updatedCategory: j.category || { ...categoryRecord, extraHsn: extras },
        });
        onClose();
      }
    } catch {
      setError("Network error. Please try again.");
    }
    setBusy(false);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-hsn-title"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 bg-forest px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <Hash className="h-4 w-4 text-emerald-200" />
            </div>
            <div>
              <h2 id="add-hsn-title" className="text-sm font-extrabold">
                Add New HSN Code
              </h2>
              <p className="text-[11px] text-emerald-100/85">
                Saves directly inside <strong>{catName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-emerald-100 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-5 text-xs">
          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <label className="block space-y-1.5 font-semibold text-gray-800">
            HSN Code *
            <input
              autoFocus
              required
              maxLength={12}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9A-Za-z]/g, "").toUpperCase())}
              placeholder="e.g. 9619, 3002, 9018"
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 font-mono text-base font-bold uppercase tracking-wide text-forest focus:border-forest"
            />
          </label>

          <div className="space-y-1.5">
            <label className="block font-semibold text-gray-800">
              Default GST Rate % *
              <input
                type="number"
                required
                min="0"
                max="100"
                step="0.01"
                value={gst}
                onChange={(e) => setGst(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-base font-bold text-gray-900 tabular-nums focus:border-forest"
              />
            </label>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {GST_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setGst(rate)}
                  className={`rounded-lg border px-3 py-1 text-xs font-bold transition ${
                    Number(gst) === rate
                      ? "border-forest bg-forest text-white"
                      : "border-gray-200 bg-gray-50 text-gray-700 hover:border-forest"
                  }`}
                >
                  {rate}%
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5 font-semibold text-gray-800">
            Label / Item Description (Optional)
            <input
              maxLength={60}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Baby Diapers, Eye Drops, Nebulizer"
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm font-normal focus:border-forest"
            />
          </label>

          <div className="flex items-center justify-end gap-2 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-forest-light disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {busy ? "Saving..." : "Save & Select HSN"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
