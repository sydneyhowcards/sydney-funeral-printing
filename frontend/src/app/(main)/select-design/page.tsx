"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { 
  ArrowLeft, 
  ChevronRight,
  ChevronLeft
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface TemplateBackground {
  id: string;
  name: string;
  type: 'Booklet' | 'Card' | 'Bookmark' | 'Cover';
  style: 'Minimal' | 'Elegant' | 'Classic' | 'Ornate' | 'Nature';
  color: string;
  themeDesc: string;
}

const backgrounds: TemplateBackground[] = [
  { id: "plane", name: "Blank Canvas", type: "Cover", style: "Minimal", color: "bg-slate-50 text-slate-800 border-slate-200", themeDesc: "Simple, clean template layout ready for custom design elements" },
  { id: "floral1", name: "Eternal Blossom", type: "Booklet", style: "Elegant", color: "bg-[#1E1E24] text-white border-slate-850", themeDesc: "Dark, premium theme styled with elegant floral corner graphics" },
  { id: "floral2", name: "Warm Remembrance", type: "Booklet", style: "Elegant", color: "bg-[#F7F4EB] text-slate-800 border-[#E8DFCC]", themeDesc: "Soft cream vintage theme with delicate watercolor floral highlights" },
  { id: "classic", name: "Traditional Tribute", type: "Booklet", style: "Classic", color: "bg-white text-slate-800 border-slate-100", themeDesc: "Clean traditional design featuring formal border lines and classic serif type" },
  { id: "ornate", name: "Sacred Grace", type: "Cover", style: "Ornate", color: "bg-[#FAF6F0] text-slate-800 border-[#EFE8DC]", themeDesc: "Reverent layout bordered with warm gold ornate patterns and textures" },
  { id: "clouds", name: "Heavenly Skies", type: "Booklet", style: "Nature", color: "bg-[#E6F3F7] text-slate-800 border-[#C9DFE6]", themeDesc: "Soft celestial clouds pattern overlaying a gentle light blue canvas" },
  { id: "mountains", name: "Silent Peaks", type: "Card", style: "Nature", color: "bg-[#8FA0AB] text-white border-[#7C8D98]", themeDesc: "Calming silhouette of mountain ridges under a foggy, misty sky" },
  { id: "garden", name: "Peaceful Garden", type: "Card", style: "Nature", color: "bg-[#E2EBE0] text-slate-800 border-[#CBD6C8]", themeDesc: "Lush green garden backdrop evoking themes of renewal, growth and peace" },
  { id: "rainbow", name: "Hope & Light", type: "Bookmark", style: "Minimal", color: "bg-[#FCEAEB] text-slate-800 border-[#F2D0D3]", themeDesc: "Delicate pastel rainbow spectrum inspiring feelings of hope and comfort" },
];

const ITEMS_PER_PAGE = 6;

export default function SelectDesignPage() {
  const router = useRouter();
  const [currentPage, setCurrentPage] = useState(1);

  const handleSelect = (id: string) => {
    router.push(`/select-design/${id}`);
  };

  const totalPages = Math.ceil(backgrounds.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedBackgrounds = backgrounds.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const renderLayoutIllustration = (bg: TemplateBackground) => {
    const isDark = bg.color.includes("bg-[#1E1E24]");
    
    switch (bg.type) {
      case "Booklet":
        return (
          <div className="relative w-full h-full flex items-center justify-center p-4 gap-1.5 select-none">
            <div className={`w-[45%] aspect-[3/4.5] rounded border shadow-sm flex flex-col justify-between p-2 relative overflow-hidden transition-all ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200/80'}`}>
              <div className="space-y-1">
                <div className={`h-0.5 w-2/3 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />
                <div className={`h-0.5 w-full rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                <div className={`h-0.5 w-full rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
              </div>
              <div className={`h-3 w-3 rounded-full self-center ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`} />
            </div>
            <div className={`w-[45%] aspect-[3/4.5] rounded border shadow-sm flex flex-col justify-between p-2 relative overflow-hidden transition-all ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200/80'}`}>
              <div className="space-y-1">
                <div className={`h-0.5 w-1/2 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />
                <div className={`h-0.5 w-full rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                <div className={`h-0.5 w-full rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                <div className={`h-0.5 w-2/3 rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
              </div>
              <div className={`h-1 w-5 rounded self-center ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
            </div>
          </div>
        );
      case "Card":
        return (
          <div className="relative w-full h-full flex items-center justify-center p-4 select-none">
            <div className={`w-[75%] aspect-[4/3] rounded-lg border shadow-sm flex relative overflow-hidden transition-all ${isDark ? 'bg-slate-900 border-slate-750' : 'bg-white border-slate-200/80'}`}>
              <div className={`w-1/2 border-r border-dashed p-1.5 flex flex-col justify-between ${isDark ? 'border-slate-800' : 'border-slate-300/80'}`}>
                <div className={`h-4.5 w-4.5 rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`} />
                <div className={`h-1 w-6 rounded ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
              </div>
              <div className="w-1/2 p-1.5 flex flex-col justify-between items-end">
                <div className="space-y-1 w-full">
                  <div className={`h-0.5 w-3/4 rounded-full ml-auto ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />
                  <div className={`h-0.5 w-full rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                </div>
                <div className={`h-1 w-4 rounded ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
              </div>
            </div>
          </div>
        );
      case "Bookmark":
        return (
          <div className="relative w-full h-full flex items-center justify-center p-4 select-none">
            <div className={`w-[25%] aspect-[1/3.5] rounded border shadow-sm flex flex-col justify-between items-center p-1.5 relative overflow-hidden transition-all ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200/80'}`}>
              <div className={`w-1 h-1 rounded-full ${isDark ? 'bg-slate-750' : 'bg-slate-300'}`} />
              <div className="w-full space-y-1 my-auto">
                <div className={`h-0.5 w-3/4 rounded-full mx-auto ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
                <div className={`h-2 w-2 rounded-full mx-auto ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`} />
                <div className={`h-0.5 w-full rounded-full mx-auto ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
              </div>
              <div className={`h-0.5 w-2/3 rounded-full ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
            </div>
          </div>
        );
      default:
        return (
          <div className="relative w-full h-full flex items-center justify-center p-4 select-none">
            <div className={`w-[55%] aspect-[3/4.2] rounded border shadow-sm flex flex-col justify-between p-2.5 relative overflow-hidden transition-all ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200/80'}`}>
              <div className={`h-6 w-6 rounded-full mx-auto ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`} />
              <div className="space-y-1 w-full mt-2">
                <div className={`h-0.5 w-2/3 rounded-full mx-auto ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />
                <div className={`h-0.5 w-full rounded-full ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
                <div className={`h-0.5 w-5/6 rounded-full mx-auto ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#E8F1F8] py-12 px-4 selection:bg-[#E8F1F8] text-slate-800">
      <div className="container mx-auto max-w-6xl space-y-10">
        
        <div className="text-center max-w-2xl mx-auto">
          <h1 className="text-[#1C75BC] text-4xl md:text-5xl font-black tracking-tight uppercase leading-none drop-shadow-sm">
            Select Template Design
          </h1>
          <p className="text-slate-500 text-sm font-medium mt-3">
            Choose a tailored layout structure to begin personalizing your funeral service printing program.
          </p>
        </div>

        {/* Results grid layout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
          {paginatedBackgrounds.map((bg) => (
            <div
              key={bg.id}
              onClick={() => handleSelect(bg.id)}
              className="group relative bg-white cursor-pointer rounded-3xl overflow-hidden border border-slate-100 shadow-md hover:shadow-xl hover:border-[#1C75BC] transition-all duration-300 flex flex-col hover:-translate-y-1"
            >
              {/* Visual template preview card */}
              <div className={`aspect-[3/2.2] ${bg.color} border-b flex items-center justify-center relative overflow-hidden`}>
                <div className="absolute inset-0 bg-radial-gradient from-transparent to-black/5 opacity-40 pointer-events-none" />
                
                {/* Schematic layout preview */}
                <div className="scale-110 transition-transform duration-300 group-hover:scale-125 w-full h-full">
                  {renderLayoutIllustration(bg)}
                </div>
              </div>

              {/* Details layout summary info */}
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex justify-between items-start">
                    <h3 className="font-black text-slate-800 text-base group-hover:text-[#1C75BC] transition-colors uppercase leading-none">
                      {bg.name}
                    </h3>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-md">
                      {bg.style}
                    </span>
                  </div>
                  <p className="text-slate-400 text-xs font-medium leading-relaxed">
                    {bg.themeDesc}
                  </p>
                </div>
                
                <div className="border-t border-slate-50 mt-4 pt-3 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#1C75BC] group-hover:text-[#1C75BC]/80">
                  <span>Use layout structure</span>
                  <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Pagination Section matching SFP Theme */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between border-t border-[#1C75BC]/10 pt-6 mt-8 gap-4">
            <p className="text-xs font-medium text-slate-500">
              Showing <span className="font-bold text-slate-800">{startIndex + 1}</span> to{" "}
              <span className="font-bold text-slate-800">
                {Math.min(startIndex + ITEMS_PER_PAGE, backgrounds.length)}
              </span>{" "}
              of <span className="font-bold text-slate-800">{backgrounds.length}</span> templates
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="bg-white border-[#1C75BC]/20 text-[#1C75BC] hover:bg-[#E8F1F8] hover:text-[#1C75BC] disabled:opacity-50 disabled:pointer-events-none rounded-xl px-4 py-2 font-bold uppercase tracking-wider text-[10px] shadow-sm transition-all"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>
              
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <Button
                  key={page}
                  size="sm"
                  onClick={() => handlePageChange(page)}
                  className={`w-9 h-9 rounded-xl font-bold transition-all text-xs ${
                    currentPage === page
                      ? "bg-[#1C75BC] text-white shadow-md hover:bg-[#1C75BC]/90"
                      : "bg-white border border-[#1C75BC]/20 text-slate-700 hover:bg-[#E8F1F8] hover:text-[#1C75BC]"
                  }`}
                >
                  {page}
                </Button>
              ))}

              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="bg-white border-[#1C75BC]/20 text-[#1C75BC] hover:bg-[#E8F1F8] hover:text-[#1C75BC] disabled:opacity-50 disabled:pointer-events-none rounded-xl px-4 py-2 font-bold uppercase tracking-wider text-[10px] shadow-sm transition-all"
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Floating Back Button */}
      <div className="fixed top-10 left-10">
        <Button 
          onClick={() => router.back()} 
          variant="ghost" 
          className="bg-white/70 backdrop-blur-md border border-white/80 rounded-full px-6 h-12 text-[#1C75BC] hover:text-[#1C75BC]/80 hover:bg-white hover:shadow-xl hover:-translate-y-0.5 transition-all group shadow-md"
        >
          <ArrowLeft className="w-4 h-4 mr-2 transition-transform group-hover:-translate-x-1" /> 
          Back
        </Button>
      </div>
    </div>
  );
}
