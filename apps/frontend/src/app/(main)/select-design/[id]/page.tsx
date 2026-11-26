"use client";

import { useState, useEffect } from "react";
import { useEditor } from "@/context/EditorContext";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchCategories, ID_TO_SLUG, fetchSingleCategory } from "@/lib/categories-store";
import { categoriesData } from "@/lib/categoriesData";
import { previewRatio } from "@/lib/website-editor";
import { loadTemplate, TemplateDesign } from "@/lib/template-storage";
import { normalizeUploadUrl } from "@/lib/image-url";

export default function DesignOverviewPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { quote, setQuote, setCurrentStep, resetEditor } = useEditor();
  
  const id = params.id as string;
  const urlPages = searchParams.get("pages");
  const urlQty = searchParams.get("qty");
  const urlPrice = searchParams.get("price");
  
  const [template, setTemplate] = useState<TemplateDesign | null>(null);
  const [loading, setLoading] = useState(true);
  const [imgError, setImgError] = useState(false);

  const [qty, setQty] = useState(urlQty || quote?.qty || "50");
  const [pages, setPages] = useState(urlPages || quote?.pages || "4");
  const [price, setPrice] = useState(urlPrice || quote?.price || "$0.00");
  const [pricingData, setPricingData] = useState<any>(null);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      const data = await loadTemplate(id);
      setTemplate(data);
      
      const loaded = await fetchCategories();
      const pricing: any = {};
      loaded.forEach(cat => {
        pricing[cat.slug || ID_TO_SLUG[cat.id] || cat.id] = cat.pricing?.prices;
      });
      setPricingData(pricing);
      
      if (data) {
        const catStr = (data.category || "").toLowerCase();
        const defaultPages =
          catStr.includes("flat") || catStr.includes("bookmark") ? "2" : "4";
        if (!quote?.pages && !urlPages) {
          setPages(defaultPages);
        }
      }
      
      setLoading(false);
    };
    init();
  }, [id, quote, urlPages]);

  const calculateNewPrice = (newQty: string, newPages: string) => {
    const category = (quote?.category || template?.category || "").toLowerCase();
    let calculated = 0;
    
    if (pricingData) {
      if (category.includes("booklet")) {
        const bookData = pricingData.booklets?.[newPages];
        if (bookData && typeof bookData === "object") {
          calculated = bookData[newQty] || 0;
        } else if (pricingData.booklets?.[newQty] && typeof pricingData.booklets[newQty] === "object") {
          calculated = pricingData.booklets[newQty][newPages] || 0;
        }
      } else if (category.includes("folded")) {
        calculated = pricingData.foldedCards?.[newQty] || 0;
      } else if (category.includes("flat")) {
        calculated = pricingData.flatCards?.[newQty] || 0;
      } else if (category.includes("bookmark")) {
        calculated = pricingData.bookmarks?.[newQty] || 0;
      }
    }

    // Fallback matching from hardcoded categoriesData
    if (calculated === 0) {
      const fallbackCat = categoriesData.find((c) => c.id === template?.categoryId) ||
        (category.includes("booklet") ? categoriesData.find((c) => c.id === "cat-001") :
         category.includes("folded") ? categoriesData.find((c) => c.id === "cat-002") :
         category.includes("bookmark") ? categoriesData.find((c) => c.id === "cat-004") :
         categoriesData.find((c) => c.id === "cat-003"));

      if (fallbackCat?.pricing?.prices) {
        if (category.includes("booklet")) {
          const row = (fallbackCat.pricing.prices as any)[newPages];
          if (row) calculated = Number(row[newQty]) || 0;
        } else {
          calculated = Number((fallbackCat.pricing.prices as any)[newQty]) || 0;
        }
      }
    }
    
    return calculated ? `$${calculated}` : "$0.00";
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (urlPages) setPages(urlPages);
      else if (quote?.pages) setPages(quote.pages);

      if (urlQty) setQty(urlQty);
      else if (quote?.qty) setQty(quote.qty);

      if (urlPrice) setPrice(urlPrice);
      else if (quote?.price) setPrice(quote.price);
    }, 0);
    return () => clearTimeout(timer);
  }, [urlPages, urlQty, urlPrice, quote]);

  useEffect(() => {
    if (template && (price === "$0.00" || !price)) {
      const calculated = calculateNewPrice(qty, pages);
      if (calculated !== "$0.00") {
        const timer = setTimeout(() => {
          setPrice(calculated);
        }, 0);
        return () => clearTimeout(timer);
      }
    }
  }, [template, pricingData, qty, pages, price]);

  const handleQtyChange = (value: string) => {
    setQty(value);
    const newPrice = calculateNewPrice(value, pages);
    setPrice(newPrice);
  };

  const handlePagesChange = (value: string) => {
    setPages(value);
    const newPrice = calculateNewPrice(qty, value);
    setPrice(newPrice);
  };

  const handleConfirm = () => {
    if (template) {
      setCurrentStep(2); // Set to step 2 (Customize)
      resetEditor(); // Clear previous pages to force a fresh load
      
      const categoryName = quote?.category || template.category || (template.categoryId === "cat-174" || template.categoryId === "cat-001" ? "A5 Booklets / Order of Ceremony" : "Cards");
      const categoryId = quote?.categoryId || template.categoryId || "cat-001";
      
      const newQuote = {
        ...(quote || {
          category: categoryName,
          categoryId: categoryId,
          serviceType: "funeral",
          size: (template as any).paperSize || "A5",
          paperType: "standard",
        }),
        category: categoryName,
        categoryId: categoryId,
        qty: qty,
        pages: pages,
        price: price
      };
      
      setQuote(newQuote);
      
      router.push(`/editor?designId=${template.id}&pages=${encodeURIComponent(pages)}&qty=${encodeURIComponent(qty)}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#E8F1F8] flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-[#1C75BC] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!template) {
    return (
      <div className="min-h-screen bg-[#E8F1F8] flex flex-col items-center justify-center gap-4">
        <p className="text-slate-600 font-bold text-lg">Design not found</p>
        <Button onClick={() => router.push("/select-design")} className="bg-[#1C75BC] text-white">
          Back to Template Selection
        </Button>
      </div>
    );
  }

  const resolvedCategory = quote?.category || template?.category || "Order of Service Booklets";
  const isBooklet = resolvedCategory.toLowerCase().includes("booklet") || template?.categoryId === "cat-001" || template?.categoryId === "cat-174";

  return (
    <div className="min-h-screen bg-[#E8F1F8] py-12 px-4 selection:bg-[#E8F1F8] text-slate-800">
      <div className="container mx-auto max-w-4xl">

        <div className="bg-white rounded-[32px] border border-slate-100 p-8 md:p-12 shadow-xl mt-4">
          <div className="flex flex-col md:flex-row gap-12">
            
            {/* Visual Schematic Layout Preview Container */}
            <div style={{ aspectRatio: previewRatio(template) }} className={`w-full md:w-1/2 self-start bg-slate-50 rounded-2xl flex items-center justify-center border border-slate-150 shadow-inner relative overflow-hidden`}>
              <div className="absolute inset-0 bg-radial-gradient from-transparent to-black/5 opacity-40 pointer-events-none z-10" />
              {template.thumbnailUrl && !imgError ? (
                <Image 
                  src={normalizeUploadUrl(template.thumbnailUrl)} 
                  alt={template.title}
                  fill
                  className="object-contain p-3"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="text-slate-400 font-bold uppercase tracking-widest text-xs z-20">No Preview</div>
              )}
            </div>

            {/* Config & Details Box */}
            <div className="w-full md:w-1/2 flex flex-col justify-between py-2">
              <div className="space-y-6">
                <div>
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50 border border-slate-100 px-3 py-1 rounded-md">
                    {template.category}
                  </span>
                  <h2 className="text-3xl font-black text-[#1C75BC] uppercase tracking-tight mt-3">
                    {template.title}
                  </h2>
                  <p className="text-slate-400 text-sm font-medium mt-3 leading-relaxed">
                    {template.description || "A professional template ready for your personal touch."}
                  </p>
                </div>
                
                {/* Configuration Parameters Panel */}
                <div className="space-y-4 bg-slate-50/50 border border-slate-100 p-6 rounded-2xl">
                  <div className="flex justify-between text-xs font-bold items-center">
                    <span className="text-slate-400 uppercase tracking-wider">Format Structure</span>
                    <span className="text-slate-800 font-black">{resolvedCategory}</span>
                  </div>
                  
                  {isBooklet && (
                    <div className="flex justify-between text-xs font-bold items-center border-t border-slate-100/60 pt-3">
                      <span className="text-slate-400 uppercase tracking-wider">Pages</span>
                      <div className="w-32">
                        <Select value={pages} onValueChange={handlePagesChange}>
                          <SelectTrigger className="bg-white border-[#1C75BC]/20 rounded-xl h-9 text-xs font-bold focus:ring-[#1C75BC] focus:border-[#1C75BC]">
                            <SelectValue placeholder="Pages" />
                          </SelectTrigger>
                          <SelectContent className="bg-white border-slate-100 rounded-xl">
                            {["4", "8", "12", "16", "20", "24", "28", "32"].map(p => (
                              <SelectItem key={p} value={p} className="text-xs font-bold text-slate-700 focus:bg-[#E8F1F8] focus:text-[#1C75BC]">{p} Pages</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                  
                  <div className="flex justify-between text-xs font-bold items-center border-t border-slate-100/60 pt-3">
                    <span className="text-slate-400 uppercase tracking-wider">Quantity</span>
                    <div className="w-32">
                      <Select value={qty} onValueChange={handleQtyChange}>
                        <SelectTrigger className="bg-white border-[#1C75BC]/20 rounded-xl h-9 text-xs font-bold focus:ring-[#1C75BC] focus:border-[#1C75BC]">
                          <SelectValue placeholder="Qty" />
                        </SelectTrigger>
                        <SelectContent className="bg-white border-slate-100 rounded-xl">
                          <SelectItem value="50" className="text-xs font-bold text-slate-700 focus:bg-[#E8F1F8] focus:text-[#1C75BC]">50</SelectItem>
                          <SelectItem value="100" className="text-xs font-bold text-slate-700 focus:bg-[#E8F1F8] focus:text-[#1C75BC]">100</SelectItem>
                          <SelectItem value="200" className="text-xs font-bold text-slate-700 focus:bg-[#E8F1F8] focus:text-[#1C75BC]">200</SelectItem>
                          <SelectItem value="500" className="text-xs font-bold text-slate-700 focus:bg-[#E8F1F8] focus:text-[#1C75BC]">500</SelectItem>
                          <SelectItem value="1000" className="text-xs font-bold text-slate-700 focus:bg-[#E8F1F8] focus:text-[#1C75BC]">1000</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  
                  <div className="flex justify-between text-xs font-bold items-center border-t border-[#1C75BC]/10 pt-4 mt-1">
                    <span className="text-slate-500 uppercase tracking-wider">Total Price</span>
                    <span className="text-2xl font-black text-[#1C75BC]">{price}</span>
                  </div>
                </div>
              </div>

              <div className="mt-8">
                <Button
                  onClick={handleConfirm}
                  className="w-full bg-[#1C75BC] hover:bg-[#1C75BC]/90 text-white font-bold py-6 text-sm uppercase tracking-wider rounded-xl shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"
                >
                  <span>Use This Design</span>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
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
