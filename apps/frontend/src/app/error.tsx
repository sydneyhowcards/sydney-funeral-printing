"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <main className="min-h-screen bg-[#E8F1F8] flex items-center justify-center p-6 text-slate-800">
      <div className="bg-white rounded-3xl border border-slate-100 shadow-xl p-8 md:p-12 max-w-md w-full text-center space-y-5">
        <p className="text-xs font-black uppercase tracking-widest text-rose-600">Something went wrong</p>
        <h1 className="text-2xl font-black text-slate-900">We hit an unexpected issue</h1>
        <p className="text-sm text-slate-500">
          Please try again or return to the homepage.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-xl bg-[#1C75BC] hover:bg-[#155a8f] text-white text-sm font-bold transition-colors"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors"
          >
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
