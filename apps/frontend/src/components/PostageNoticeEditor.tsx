"use client";
import { useEffect, useState } from "react";
import { PostageNoticeContent, DEFAULT_POSTAGE_NOTICE } from "@sfp/shared-types";
import { getPostageNotice, savePostageNotice } from "@/lib/postage-notice-api";
import { PostageNoticeDialog } from "@/components/PostageNoticeDialog";
import { toast } from "react-hot-toast";
import { Eye, Save, Truck } from "lucide-react";

const inputClass = "mt-1 w-full rounded-md border bg-white p-3 text-sm text-slate-800";
const labelClass = "block text-xs font-bold text-slate-700 uppercase tracking-wider";

/** Admin → Website Content panel for the "Pick-up or Postage?" popup. */
export function PostageNoticeEditor() {
  const [notice, setNotice] = useState<PostageNoticeContent>(DEFAULT_POSTAGE_NOTICE);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<"checkout" | "visit" | null>(null);

  useEffect(() => {
    getPostageNotice(true)
      .then(setNotice)
      .catch(() => setLoadFailed(true))
      .finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof PostageNoticeContent>(key: K, value: PostageNoticeContent[K]) =>
    setNotice((previous) => ({ ...previous, [key]: value }));

  async function save() {
    const required: [keyof PostageNoticeContent, string][] = [
      ["title", "Heading"], ["checkoutMessage", "Checkout message"], ["visitMessage", "Site visit message"],
      ["acceptLabel", "Accept button"], ["pickupLabel", "Pick-up button"], ["visitButtonLabel", "Site visit button"],
    ];
    const missing = required.find(([key]) => !String(notice[key]).trim());
    if (missing) { toast.error(`${missing[1]} cannot be empty.`); return; }
    setBusy(true);
    try {
      setNotice(await savePostageNotice(notice));
      toast.success("Postage popup saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save postage popup");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white border-2 border-blue-200 rounded-2xl p-6 shadow-md space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-blue-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-100 text-[#1C75BC] flex items-center justify-center">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Pick-up or Postage Popup</h2>
            <p className="text-xs text-slate-500">
              Warns customers about posting their job. Shows at checkout when they choose Australia Post, and once a day when they visit the website.
            </p>
          </div>
        </div>
        {!loading && !loadFailed && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setPreview("checkout")} className="border border-slate-300 text-slate-700 hover:bg-slate-50 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <Eye className="w-3.5 h-3.5" /> Preview checkout
            </button>
            <button type="button" onClick={() => setPreview("visit")} className="border border-slate-300 text-slate-700 hover:bg-slate-50 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <Eye className="w-3.5 h-3.5" /> Preview site visit
            </button>
            <button type="button" disabled={busy} onClick={save} className="bg-[#1C75BC] hover:bg-[#155a8f] text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-sm">
              <Save className="w-3.5 h-3.5" /> {busy ? "Saving..." : "Save Popup Settings"}
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-sm">Loading...</p>
      ) : loadFailed ? (
        <p className="text-sm text-red-700">The popup settings could not be loaded. Reload before editing &mdash; nothing has been changed.</p>
      ) : (
        <fieldset disabled={busy} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="flex items-start gap-3 cursor-pointer p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl">
              <input type="checkbox" checked={notice.showAtCheckout} onChange={(e) => set("showAtCheckout", e.target.checked)} className="w-5 h-5 mt-0.5 accent-[#1C75BC] cursor-pointer" />
              <span>
                <span className="font-bold text-slate-900 text-sm block">Show at checkout</span>
                <span className="text-xs text-slate-500">When a customer chooses Australia Post they must accept this before postage is selected.</span>
              </span>
            </label>
            <label className="flex items-start gap-3 cursor-pointer p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl">
              <input type="checkbox" checked={notice.showOnVisit} onChange={(e) => set("showOnVisit", e.target.checked)} className="w-5 h-5 mt-0.5 accent-[#1C75BC] cursor-pointer" />
              <span>
                <span className="font-bold text-slate-900 text-sm block">Show once a day on visit</span>
                <span className="text-xs text-slate-500">Pops up at most once every 24 hours per visitor, after the under-development popup is closed.</span>
              </span>
            </label>
          </div>

          <label className={labelClass}>Heading<input className={inputClass} value={notice.title} onChange={(e) => set("title", e.target.value)} /></label>
          <label className={labelClass}>Checkout message<textarea rows={4} className={inputClass} value={notice.checkoutMessage} onChange={(e) => set("checkoutMessage", e.target.value)} /></label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className={labelClass}>Accept button (keeps Australia Post)<input className={inputClass} value={notice.acceptLabel} onChange={(e) => set("acceptLabel", e.target.value)} /></label>
            <label className={labelClass}>Pick-up button (switches to pick-up)<input className={inputClass} value={notice.pickupLabel} onChange={(e) => set("pickupLabel", e.target.value)} /></label>
          </div>
          <label className={labelClass}>Site visit message<textarea rows={4} className={inputClass} value={notice.visitMessage} onChange={(e) => set("visitMessage", e.target.value)} /></label>
          <label className={labelClass}>Site visit button<input className={inputClass} value={notice.visitButtonLabel} onChange={(e) => set("visitButtonLabel", e.target.value)} /></label>
        </fieldset>
      )}

      <PostageNoticeDialog
        open={preview !== null}
        title={notice.title}
        message={preview === "visit" ? notice.visitMessage : notice.checkoutMessage}
        onClose={() => setPreview(null)}
        primaryLabel={preview === "visit" ? notice.visitButtonLabel : notice.acceptLabel}
        onPrimary={() => setPreview(null)}
        secondaryLabel={preview === "visit" ? undefined : notice.pickupLabel}
        onSecondary={preview === "visit" ? undefined : () => setPreview(null)}
      />
    </div>
  );
}
