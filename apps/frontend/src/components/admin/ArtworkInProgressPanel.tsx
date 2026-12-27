"use client";

import { useEffect, useState } from "react";
import { adminGetArtworkInProgress, ArtworkInProgress, ArtworkInProgressEntry } from "@/lib/orders-api";
import { normalizeUploadUrl } from "@/lib/image-url";

const STAGES: Record<ArtworkInProgressEntry["stage"], { label: string; className: string }> = {
  "signed-up": { label: "Signed up", className: "bg-slate-50 text-slate-600 border-slate-200" },
  "design-saved": { label: "Design saved", className: "bg-blue-50 text-blue-700 border-blue-200" },
  "in-cart": { label: "In cart", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

const HEADINGS = ["Customer", "Artwork", "Stage", "Started", "Last worked on"];

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-AU", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Customers who have signed up or saved artwork but not ordered yet. For looking at only. */
export function ArtworkInProgressPanel({ search }: { search: string }) {
  const [data, setData] = useState<ArtworkInProgress | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    adminGetArtworkInProgress()
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err instanceof Error ? err.message : "Failed to load artwork in progress"));
    return () => {
      active = false;
    };
  }, []);

  if (error) return <p role="alert" className="bg-white rounded-2xl p-8 text-sm font-semibold text-rose-700">{error}</p>;
  if (!data) return <p className="bg-white rounded-2xl p-8 text-sm font-semibold text-slate-500">Loading artwork in progress...</p>;

  const term = search.trim().toLowerCase();
  const entries = data.entries.filter((entry) =>
    [entry.customerName, entry.email, entry.title, entry.category].some((value) => value?.toLowerCase().includes(term)),
  );
  const { days, signedUp, savedDesign, ordered } = data.summary;

  return (
    <div className="space-y-4">
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">New customers in the last {days} days</p>
        <p className="mt-2 text-lg font-black text-slate-900">
          {signedUp} signed up, {savedDesign} saved a design, {ordered} ordered
        </p>
        <p className="mt-1 text-xs text-slate-500">
          People who try a template without signing up are not counted.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-100">
                {HEADINGS.map((heading) => (
                  <th key={heading} className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-slate-500">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {entries.map((entry) => (
                <tr key={`${entry.stage}-${entry.id}`} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <span className="block font-bold text-slate-900 text-xs">{entry.customerName}</span>
                    <span className="block text-[11px] font-semibold text-slate-500 mt-0.5">{entry.email}</span>
                    {!entry.emailConfirmed && (
                      <span className="block text-[11px] font-semibold text-amber-700 mt-0.5">Email not confirmed yet</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {entry.stage === "signed-up" ? (
                      <span className="text-xs text-slate-500">No design saved yet</span>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-14 shrink-0 bg-slate-50 border border-slate-100 flex items-center justify-center text-[9px] font-bold text-slate-400">
                          {entry.thumbnailUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={normalizeUploadUrl(entry.thumbnailUrl)} alt="" className="w-full h-full object-contain" />
                          ) : entry.isPdfUpload ? "PDF" : null}
                        </div>
                        <div>
                          <span className="block font-bold text-slate-800 text-xs">{entry.title}</span>
                          <span className="block text-[11px] text-slate-500 font-medium mt-0.5">
                            {[
                              entry.category,
                              entry.pageCount ? plural(entry.pageCount, "page", "pages") : "",
                              entry.quantity ? plural(entry.quantity, "copy", "copies") : "",
                            ].filter(Boolean).join(" \u00b7 ")}
                          </span>
                        </div>
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-block text-[10px] font-bold px-2.5 py-1.5 rounded-lg border uppercase whitespace-nowrap ${STAGES[entry.stage].className}`}>
                      {STAGES[entry.stage].label}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs font-semibold text-slate-500">{formatDate(entry.startedAt)}</td>
                  <td className="px-6 py-4 text-xs font-semibold text-slate-500">
                    {formatDate(entry.lastWorkedOnAt)}
                    {entry.goneQuiet && <span className="block text-[11px] font-bold text-amber-700 mt-0.5">Gone quiet</span>}
                  </td>
                </tr>
              ))}
              {entries.length === 0 && (
                <tr>
                  <td colSpan={HEADINGS.length} className="px-6 py-12 text-center text-sm font-semibold text-slate-500">
                    {term ? "Nothing matches that search." : "No artwork in progress at the moment."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Shows the last {data.windowDays} days. &ldquo;Gone quiet&rdquo; means nothing has changed for {data.quietAfterDays} days. Once a customer pays, their design moves to your orders.
      </p>
    </div>
  );
}
