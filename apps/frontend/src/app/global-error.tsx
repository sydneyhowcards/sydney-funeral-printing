"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="antialiased bg-[#E8F1F8] text-slate-800">
        <main className="min-h-screen flex items-center justify-center p-6">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-xl p-8 md:p-12 max-w-md w-full text-center space-y-5">
            <h1 className="text-2xl font-black text-slate-900">Application Error</h1>
            <p className="text-sm text-slate-500">
              {error?.message || "An unexpected error occurred."}
            </p>
            <button
              type="button"
              onClick={() => reset()}
              className="px-6 py-3 rounded-xl bg-[#1C75BC] hover:bg-[#155a8f] text-white text-sm font-bold transition-colors"
            >
              Reload
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
