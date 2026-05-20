import { ChartAreaInteractive } from "@/components/admin-sidebar/chart-area-interactive";
import { DataTable } from "@/components/admin-sidebar/data-table";
import { SectionCards } from "@/components/admin-sidebar/section-cards";

import data from "./data.json";

export default function Page() {
  return (
    <div className="@container/main flex flex-1 flex-col gap-2 relative">
      {/* Under Development Overlay */}
      <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none">
        <div className="flex flex-col items-center gap-3 pointer-events-auto">
          <div className="bg-amber-500/95 backdrop-blur-md text-white px-8 py-4 rounded-2xl shadow-2xl border border-amber-400/30 flex flex-col items-center gap-2">
            <div className="flex items-center gap-2">
              <svg className="w-6 h-6 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-lg font-bold tracking-wide uppercase">Under Development</span>
            </div>
            <p className="text-amber-100 text-sm font-medium">This section is currently being built</p>
          </div>
        </div>
      </div>

      {/* Blurred Dashboard Content */}
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6 blur-[3px] select-none pointer-events-none opacity-60">
        <SectionCards />
        <div className="px-4 lg:px-6">
          <ChartAreaInteractive />
        </div>
        <DataTable data={data} />
      </div>
    </div>
  );
}
