"use client";

import { useState, useEffect } from "react";
import { useEditor } from "@/context/EditorContext";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchCategories, ID_TO_SLUG } from "@/lib/categories-store";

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

export default function DesignOverviewPage() {
  const params = useParams();
  const router = useRouter();
  const { quote, setQuote, setSelectedBackground, setCurrentStep } = useEditor();
  
  const id = params.id as string;
  const design = backgrounds.find(bg => bg.id === id);

  const [qty, setQty] = useState(quote?.qty || "50");
  const [pages, setPages] = useState(quote?.pages || "4");
  const [price, setPrice] = useState(quote?.price || "$0.00");
  const [pricingData, setPricingData] = useState<any>(null);

  useEffect(() => {
    const initPricing = async () => {
      const loaded = await fetchCategories();
      const pricing: any = {};
      loaded.forEach(cat => {
        pricing[cat.slug || ID_TO_SLUG[cat.id] || cat.id] = cat.pricing.prices;
      });
      setPricingData(pricing);
    };
    initPricing();
  }, []);

  useEffect(() => {
    if (quote) {
      setQty(quote.qty);
      setPrice(quote.price);
      setPages(quote.pages || "4");
    }
  }, [quote]);

  const calculateNewPrice = (newQty: string, newPages: string) => {
    if (!quote || !pricingData) return "$0.00";
    
    const category = quote.category.toLowerCase();
    let calculated = 0;
    
    if (category.includes("booklet")) {
      const bookData = pricingData.booklets?.[newPages];
      if (bookData) {
        calculated = bookData[newQty] || 0;
      }
    } else if (category.includes("folded")) {
      calculated = pricingData.foldedCards?.[newQty] || 0;
    } else if (category.includes("flat")) {
      calculated = pricingData.flatCards?.[newQty] || 0;
    } else if (category.includes("bookmark")) {
      calculated = pricingData.bookmarks?.[newQty] || 0;
    }
    
    return calculated ? `$${calculated}` : "$0.00";
  };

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
    if (design) {
      setSelectedBackground(design.id);
      setCurrentStep(2); // Set to step 2 (Customize)
      
      if (quote) {
        setQuote({
          ...quote,
          qty: qty,
          pages: pages,
          price: price
        });
      }
      
      router.push("/editor");
    }
  };

  if (!design) {
    return (
      <div className="min-h-screen bg-[#E8F1F8] flex flex-col items-center justify-center gap-4">
        <p className="text-slate-600 font-bold text-lg">Design not found</p>
        <Button onClick={() => router.push("/select-design")} className="bg-[#1C75BC] text-white">
          Back to Template Selection
        </Button>
      </div>
    );
  }

  const isBooklet = quote?.category?.toLowerCase().includes("booklet");

  const renderLayoutIllustration = (bg: TemplateBackground) => {
    const isDark = bg.color.includes("bg-[#1E1E24]");
    
    switch (bg.type) {
      case "Booklet":
        return (
          <div className="relative w-full h-full flex items-center justify-center p-4 gap-2 select-none">
            <div className={`w-[45%] aspect-[3/4.5] rounded-xl border-2 shadow-md flex flex-col justify-between p-3 relative overflow-hidden transition-all ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200/80'}`}>
              <div className="space-y-1.5">
                <div className={`h-1 w-2/3 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />
                <div className={`h-1 w-full rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                <div className={`h-1 w-full rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
              </div>
              <div className={`h-5 w-5 rounded-full self-center ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`} />
            </div>
            <div className={`w-[45%] aspect-[3/4.5] rounded-xl border-2 shadow-md flex flex-col justify-between p-3 relative overflow-hidden transition-all ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200/80'}`}>
              <div className="space-y-1.5">
                <div className={`h-1 w-1/2 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />
                <div className={`h-1 w-full rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                <div className={`h-1 w-full rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                <div className={`h-1 w-2/3 rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
              </div>
              <div className={`h-1.5 w-8 rounded self-center ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
            </div>
          </div>
        );
      case "Card":
        return (
          <div className="relative w-full h-full flex items-center justify-center p-4 select-none">
            <div className={`w-[75%] aspect-[4/3] rounded-2xl border-2 shadow-md flex relative overflow-hidden transition-all ${isDark ? 'bg-slate-900 border-slate-750' : 'bg-white border-slate-200/80'}`}>
              <div className={`w-1/2 border-r border-dashed p-3 flex flex-col justify-between ${isDark ? 'border-slate-800' : 'border-slate-300/80'}`}>
                <div className={`h-8 w-8 rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`} />
                <div className={`h-1.5 w-10 rounded ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
              </div>
              <div className="w-1/2 p-3 flex flex-col justify-between items-end">
                <div className="space-y-1.5 w-full">
                  <div className={`h-1 w-3/4 rounded-full ml-auto ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />
                  <div className={`h-1 w-full rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                </div>
                <div className={`h-1.5 w-8 rounded ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
              </div>
            </div>
          </div>
        );
      case "Bookmark":
        return (
          <div className="relative w-full h-full flex items-center justify-center p-4 select-none">
            <div className={`w-[25%] aspect-[1/3.5] rounded-xl border-2 shadow-md flex flex-col justify-between items-center p-3 relative overflow-hidden transition-all ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200/80'}`}>
              <div className={`w-2 h-2 rounded-full ${isDark ? 'bg-slate-750' : 'bg-slate-300'}`} />
              <div className="w-full space-y-1.5 my-auto">
                <div className={`h-1 w-3/4 rounded-full mx-auto ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
                <div className={`h-4 w-4 rounded-full mx-auto ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`} />
                <div className={`h-1 w-full rounded-full mx-auto ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
              </div>
              <div className={`h-1 w-2/3 rounded-full ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
            </div>
          </div>
        );
      default:
        return (
          <div className="relative w-full h-full flex items-center justify-center p-4 select-none">
            <div className={`w-[55%] aspect-[3/4.2] rounded-xl border-2 shadow-md flex flex-col justify-between p-3 relative overflow-hidden transition-all ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200/80'}`}>
              <div className={`h-10 w-10 rounded-full mx-auto ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`} />
              <div className="space-y-1.5 w-full mt-3">
                <div className={`h-1 w-2/3 rounded-full mx-auto ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />
                <div className={`h-1 w-full rounded-full ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
                <div className={`h-1 w-5/6 rounded-full mx-auto ${isDark ? 'bg-slate-850' : 'bg-slate-200'}`} />
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#E8F1F8] py-12 px-4 selection:bg-[#E8F1F8] text-slate-800">
      <div className="container mx-auto max-w-4xl">

        <div className="bg-white rounded-[32px] border border-slate-100 p-8 md:p-12 shadow-xl mt-4">
          <div className="flex flex-col md:flex-row gap-12">
            
            {/* Visual Schematic Layout Preview Container */}
            <div className={`w-full md:w-1/2 aspect-[3/4] ${design.color} rounded-2xl flex items-center justify-center border border-slate-150 shadow-inner relative overflow-hidden`}>
              <div className="absolute inset-0 bg-radial-gradient from-transparent to-black/5 opacity-40 pointer-events-none" />
              <div className="scale-125 w-full h-full transition-transform duration-300">
                {renderLayoutIllustration(design)}
              </div>
            </div>

            {/* Config & Details Box */}
            <div className="w-full md:w-1/2 flex flex-col justify-between py-2">
              <div className="space-y-6">
                <div>
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50 border border-slate-100 px-3 py-1 rounded-md">
                    {design.style} Style
                  </span>
                  <h2 className="text-3xl font-black text-[#1C75BC] uppercase tracking-tight mt-3">
                    {design.name}
                  </h2>
                  <p className="text-slate-400 text-sm font-medium mt-3 leading-relaxed">
                    {design.themeDesc}
                  </p>
                </div>
                
                {/* Configuration Parameters Panel */}
                <div className="space-y-4 bg-slate-50/50 border border-slate-100 p-6 rounded-2xl">
                  <div className="flex justify-between text-xs font-bold items-center">
                    <span className="text-slate-400 uppercase tracking-wider">Format Structure</span>
                    <span className="text-slate-800 font-black">{quote?.category || "N/A"}</span>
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
