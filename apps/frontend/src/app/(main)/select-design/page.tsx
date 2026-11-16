"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { 
  ArrowLeft, 
  ChevronRight,
  ChevronLeft,
  FileUp
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { previewRatio } from "@/lib/website-editor";
import { fetchSingleCategory } from "@/lib/categories-store";
import { getTemplateIndex } from "@/lib/template-storage";
import { useEditor } from "@/context/EditorContext";
import { PdfUploadModal } from "@/components/user-editor/PdfUploadModal";
import { normalizeUploadUrl } from "@/lib/image-url";

const ITEMS_PER_PAGE = 6;

function SelectDesignContent() {
  const router = useRouter();
  const { resetEditor, quote } = useEditor();
  const searchParams = useSearchParams();
  const categoryId = searchParams.get("categoryId") || undefined;
  const urlCategoryName = searchParams.get("category") || undefined;
  
  const [templates, setTemplates] = useState<{ id: string; title: string; category: string; thumbnailUrl?: string; categoryId?: string; canvasSize?: { width: number; height: number } }[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [description, setDescription] = useState("");
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(searchParams.get("uploadPdf") === "true");
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  // Determine the best category name to use (from URL or first template)
  const categoryName = urlCategoryName || (templates.length > 0 ? templates[0].category : undefined);

  useEffect(() => {
    const fetchTemplates = async () => {
      setLoading(true);
      const [data, product] = await Promise.all([getTemplateIndex(categoryId), categoryId ? fetchSingleCategory(categoryId) : Promise.resolve(null)]);
      setDescription(product?.description || "");
      setTemplates(data);
      setLoading(false);
    };
    fetchTemplates();
  }, [categoryId]);

  const handleSelect = (id: string) => {
    const qPages = searchParams.get("pages") || quote?.pages;
    const qQty = searchParams.get("qty") || quote?.qty;
    const qPrice = searchParams.get("price") || quote?.price;
    const query = new URLSearchParams();
    if (qPages) query.set("pages", qPages);
    if (qQty) query.set("qty", qQty);
    if (qPrice) query.set("price", qPrice);
    const qs = query.toString();
    router.push(`/select-design/${id}${qs ? `?${qs}` : ''}`);
  };

  const totalPages = Math.ceil(templates.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedTemplates = templates.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#E8F1F8] flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-[#1C75BC] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#E8F1F8] py-12 px-4 selection:bg-[#E8F1F8] text-slate-800">
      <div className="container mx-auto max-w-6xl space-y-10">
        
        <div className="text-center max-w-2xl mx-auto">
          <h1 className="text-[#1C75BC] text-4xl md:text-5xl font-black tracking-tight uppercase leading-none drop-shadow-sm">
            Select Template Design
          </h1>
          <p className="text-slate-500 text-sm font-medium mt-3">
            {description || "Choose a tailored layout structure to begin personalizing your funeral service printing program."}
          </p>
        </div>

        {templates.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-3xl border border-slate-100 shadow-sm">
            <h3 className="text-xl font-bold text-slate-700 mb-2">No templates found</h3>
            <p className="text-slate-500 mb-6">There are currently no templates available for this category.</p>
            {categoryId && (
              <div className="flex flex-wrap items-center justify-center gap-3 mb-6">
                <Button 
                  onClick={() => {
                    resetEditor();
                    const qPages = searchParams.get("pages") || quote?.pages;
                    const qQty = searchParams.get("qty") || quote?.qty;
                    const qPrice = searchParams.get("price") || quote?.price;
                    const query = new URLSearchParams({ categoryId: categoryId || "" });
                    if (categoryName) query.set("category", categoryName);
                    if (qPages) query.set("pages", qPages);
                    if (qQty) query.set("qty", qQty);
                    if (qPrice) query.set("price", qPrice);
                    router.push(`/editor?${query.toString()}`);
                  }} 
                  className="bg-[#1C75BC] hover:bg-[#165a8f] text-white font-bold"
                >
                  Create Blank Design
                </Button>
                <Button 
                  onClick={() => setIsPdfModalOpen(true)} 
                  className="bg-white hover:bg-slate-50 text-[#1C75BC] border-2 border-[#1C75BC] font-bold"
                >
                  <FileUp className="w-4 h-4 mr-2" />
                  Upload PDF Design (+ $30 fee)
                </Button>
              </div>
            )}
            <Button onClick={() => router.push("/pricing")} variant="outline" className="text-[#1C75BC] border-[#1C75BC]/20">
              Browse other categories
            </Button>
          </div>
        ) : (
          <>
            {/* Results grid layout */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
              {/* Create Blank Design Card */}
              {categoryId && currentPage === 1 && (
                <div
                  onClick={() => {
                    resetEditor();
                    router.push(`/editor?categoryId=${categoryId}${categoryName ? `&category=${encodeURIComponent(categoryName)}` : ''}`);
                  }}
                  className="group relative bg-white cursor-pointer rounded-3xl overflow-hidden border-2 border-dashed border-[#1C75BC]/40 shadow-sm hover:shadow-xl hover:border-[#1C75BC] transition-all duration-300 flex flex-col hover:-translate-y-1 items-center justify-center p-8 text-center"
                >
                  <div className="w-16 h-16 rounded-full bg-[#E8F1F8] flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                    <svg className="w-8 h-8 text-[#1C75BC]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <h3 className="font-black text-slate-800 text-lg group-hover:text-[#1C75BC] transition-colors uppercase leading-none text-center">
                    Blank Canvas
                  </h3>
                  <p className="text-sm text-slate-500 text-center mt-2 font-medium">
                    Start from scratch and create your own custom design
                  </p>
                </div>
              )}

              {/* Upload Your Own PDF Card */}
              {categoryId && currentPage === 1 && (
                <div
                  onClick={() => setIsPdfModalOpen(true)}
                  className="group relative bg-white cursor-pointer rounded-3xl overflow-hidden border-2 border-dashed border-red-200/80 hover:border-red-500 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col hover:-translate-y-1 items-center justify-center p-8 text-center"
                >
                  <div className="absolute top-4 right-4 bg-amber-100 text-amber-800 text-[9px] font-black uppercase px-2.5 py-1 rounded-full border border-amber-200">
                    +$30 Fee
                  </div>
                  <div className="w-16 h-16 rounded-full bg-red-50 text-red-600 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300 border border-red-100">
                    <FileUp className="w-8 h-8 text-red-600" />
                  </div>
                  <h3 className="font-black text-slate-800 text-lg group-hover:text-red-600 transition-colors uppercase leading-none text-center">
                    Upload PDF Design
                  </h3>
                  <p className="text-sm text-slate-500 text-center mt-2 font-medium">
                    Supply your own print-ready PDF artwork directly
                  </p>
                </div>
              )}

              {paginatedTemplates.map((template) => (
                <div
                  key={template.id}
                  onClick={() => handleSelect(template.id)}
                  className="group relative bg-white cursor-pointer rounded-3xl overflow-hidden border border-slate-100 shadow-md hover:shadow-xl hover:border-[#1C75BC] transition-all duration-300 flex flex-col hover:-translate-y-1"
                >
                  {/* Visual template preview card */}
                  <div style={{ aspectRatio: previewRatio(template) }} className="w-full bg-slate-50 border-b flex items-center justify-center relative overflow-hidden">
                    <div className="absolute inset-0 bg-radial-gradient from-transparent to-black/5 opacity-40 pointer-events-none z-10" />
                    
                    {template.thumbnailUrl && !imgErrors[template.id] ? (
                      <Image 
                        src={normalizeUploadUrl(template.thumbnailUrl)} 
                        alt={template.title}
                        fill
                        className="object-contain p-3"
                        onError={() => setImgErrors(prev => ({ ...prev, [template.id]: true }))}
                      />
                    ) : (
                      <div className="text-slate-400 font-bold uppercase tracking-widest text-xs z-20">No Preview</div>
                    )}
                  </div>

                  {/* Details layout summary info */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-start">
                        <h3 className="font-black text-slate-800 text-base group-hover:text-[#1C75BC] transition-colors uppercase leading-none truncate pr-2">
                          {template.title}
                        </h3>
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-md whitespace-nowrap">
                          {template.category}
                        </span>
                      </div>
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
                    {Math.min(startIndex + ITEMS_PER_PAGE, templates.length)}
                  </span>{" "}
                  of <span className="font-bold text-slate-800">{templates.length}</span> templates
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
          </>
        )}
      </div>

      {/* Floating Back Button */}
      <div className="fixed top-10 left-10 z-50">
        <Button 
          onClick={() => router.back()} 
          variant="ghost" 
          className="bg-white/70 backdrop-blur-md border border-white/80 rounded-full px-6 h-12 text-[#1C75BC] hover:text-[#1C75BC]/80 hover:bg-white hover:shadow-xl hover:-translate-y-0.5 transition-all group shadow-md"
        >
          <ArrowLeft className="w-4 h-4 mr-2 transition-transform group-hover:-translate-x-1" /> 
          Back
        </Button>
      </div>

      {/* PDF Upload Modal */}
      <PdfUploadModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        categoryId={categoryId}
        categoryName={categoryName}
      />
    </div>
  );
}

export default function SelectDesignPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#E8F1F8] flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-[#1C75BC] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <SelectDesignContent />
    </Suspense>
  );
}
