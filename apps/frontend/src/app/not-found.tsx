import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#E8F1F8] flex items-center justify-center p-6 text-slate-800">
      <div className="bg-white rounded-3xl border border-slate-100 shadow-xl p-8 md:p-12 max-w-md w-full text-center space-y-5">
        <p className="text-xs font-black uppercase tracking-widest text-[#1C75BC]">404</p>
        <h1 className="text-2xl font-black text-slate-900">Page not found</h1>
        <p className="text-sm text-slate-500">
          The page you are looking for may have moved or is no longer available.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-block px-6 py-3 rounded-xl bg-[#1C75BC] hover:bg-[#155a8f] text-white text-sm font-bold transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
