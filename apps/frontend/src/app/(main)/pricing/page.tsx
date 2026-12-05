"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowLeft, ChevronDown, Sparkles, HelpCircle, FileText, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useEditor } from "@/context/EditorContext";
import { normalizeUploadUrl } from "@/lib/image-url";
import { toast } from "react-hot-toast";

interface CategoryInfo {
  id?: string;
  title: string;
  subTitle: string;
  dimensions: string;
  paper: string;
  requirements: string;
  sideText: string;
  shortDescription?: string;
  image: string;
  subImages: string[];
  options: {
    pages?: string[];
    quantities: string[];
  };
  pricing: any;
}

import { fetchCategories, fetchSingleCategory, Category } from "@/lib/categories-store";

function PricingContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { setQuote } = useEditor();
  const typeParam = (searchParams.get("type") || "booklets");
  
  const [categories, setCategories] = useState<Category[]>([]);
  const [info, setInfo] = useState<CategoryInfo | null>(null);
  const [selection, setSelection] = useState({
    pages: "",
    qty: ""
  });
  const [displayImage, setDisplayImage] = useState("");
  const [imgError, setImgError] = useState(false);

  const isBooklet = info ? (info.id === "cat-001" || info.id === "cat-174" || info.title.toLowerCase().includes("booklet")) : false;

  const price = useMemo(() => {
    if (!info) return null;
    if (selection.qty && (!isBooklet || selection.pages)) {
      if (isBooklet) {
        const outerPages = info.pricing[selection.pages];
        const outerQty = info.pricing[selection.qty];
        if (outerPages && typeof outerPages === "object") {
          return Number(outerPages[selection.qty]) || 0;
        } else if (outerQty && typeof outerQty === "object") {
          return Number(outerQty[selection.pages]) || 0;
        }
      } else {
        return Number(info.pricing[selection.qty]) || 0;
      }
    }
    return null;
  }, [selection, isBooklet, info]);

  useEffect(() => {
    const loadData = async () => {
      const data = await fetchCategories();
      setCategories(data);
    };
    loadData();
  }, []);

  useEffect(() => {
    if (categories.length === 0) return;

    const cat = categories.find(c => c.slug === typeParam || c.id === typeParam) || 
                categories.find(c => c.slug === "booklets" || c.id === "cat-001");

    if (cat) {
      const loadSingle = async () => {
        const fullCat = await fetchSingleCategory(cat.id);
        const targetCat = fullCat || cat;

        const pageField = targetCat.fields?.find(f => f.key === "pages" || f.key === "page");
        const qtyField = targetCat.fields?.find(f => f.key === "quantity" || f.key === "qty");

        const subImages = targetCat.images && targetCat.images.length > 0 
          ? [targetCat.image, ...targetCat.images].filter(Boolean).map((img) => normalizeUploadUrl(img)) as string[]
          : [targetCat.image, "/home/floral-booklet.png", "/home/folded-memorial.png"].filter(Boolean).map((img) => normalizeUploadUrl(img)) as string[];

        const defaultImg = normalizeUploadUrl(targetCat.image) || subImages[0] || "";

        // Resolve pricing matrix from the populated 'pricing' subdocument
        const categoryPricing = targetCat.pricing && typeof targetCat.pricing === 'object'
          ? (targetCat.pricing as any).prices || {}
          : {};

        const categoryInfo: CategoryInfo = {
          id: targetCat.id,
          title: targetCat.name,
          subTitle: targetCat.specifications?.title || "Product Size",
          dimensions: targetCat.specifications?.details || "",
          paper: targetCat.paperDescription ?? "",
          shortDescription: targetCat.description || "",
          // Admin-set highlight only; no hardcoded fallback text.
          requirements: targetCat.features?.find((f) => f.trim()) || "",
          sideText: targetCat.longDescription || "",
          image: defaultImg,
          subImages,
          options: {
            pages: pageField ? pageField.values : undefined,
            quantities: qtyField ? qtyField.values : ["50", "100", "200", "500", "1000"]
          },
          pricing: categoryPricing
        };

        setInfo(categoryInfo);
        setDisplayImage(defaultImg);
        setSelection({ pages: "", qty: "" });
      };
      loadSingle();
    }
  }, [categories, typeParam]);

  if (!info) {
    return (
      <div className="flex items-center justify-center p-40">
        <div className="w-12 h-12 border-4 border-[#1C75BC]/20 border-t-[#1C75BC] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-7xl px-4 py-12 selection:bg-blue-200">
      {/* Main Content Area */}
      <div className="flex flex-col md:flex-row justify-between items-start mb-16 gap-12">
        <div className="w-full md:w-1/2 group">
          {/* Product Showcase */}
          <div className="space-y-8">
            <div className="relative aspect-square w-full max-w-[500px] rounded-3xl overflow-hidden bg-white shadow-2xl shadow-blue-900/10 group-hover:shadow-blue-900/20 transition-all duration-500">
              <Image 
                src={imgError || !displayImage ? "/home/floral-booklet.png" : displayImage} 
                alt={info.title} 
                fill 
                className="object-cover" 
                onError={() => setImgError(true)}
              />
              <div className="absolute bottom-0 left-0 right-0 bg-[#1C75BC]/90 backdrop-blur-md text-white py-4 text-center text-xl font-black tracking-tight">
                {info.title}
              </div>
            </div>
            
            {/* Thumbnails */}
            <div className="flex gap-4">
              {info.subImages.map((imgSrc, i) => (
                <div 
                  key={i} 
                  onClick={() => setDisplayImage(imgSrc)}
                  className={`relative w-24 h-24 border-2 rounded-2xl overflow-hidden cursor-pointer transition-all duration-300 shadow-sm hover:shadow-md ${displayImage === imgSrc ? 'border-[#1C75BC] opacity-100 scale-105' : 'border-transparent hover:border-[#1C75BC] opacity-70 hover:opacity-100'}`}
                >
                  <Image src={imgSrc} alt={`${info.title} thumbnail ${i + 1}`} fill className="object-cover" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="w-full md:w-1/2 space-y-12 md:pt-12">
          {/* Product Details Columns */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-[#1C75BC] text-2xl font-black leading-tight tracking-tight uppercase">{info.title}</h2>
                <div className="h-1 w-12 bg-blue-400/50 rounded-full" />
                {info.shortDescription && <p className="text-[#1C75BC] whitespace-pre-line pt-3">{info.shortDescription}</p>}
              </div>
              {/* Everything below comes from the category in Admin → Categories;
                  each block is hidden when its fields are blank. */}
              {(info.dimensions || info.paper || info.requirements) && (
                <div className="space-y-5">
                  {(info.dimensions || info.paper) && (
                    <>
                      <h3 className="text-[#1C75BC] text-xl font-bold flex items-center gap-2">
                         <div className="w-2 h-2 rounded-full bg-blue-400" /> {info.subTitle}
                      </h3>
                      <p className="text-[#1C75BC]/90 text-lg font-medium leading-relaxed bg-white/30 backdrop-blur-sm p-4 rounded-2xl border border-white/60">
                        {info.dimensions && <span className="block mb-1">{info.dimensions}</span>}
                        {info.paper && <span className="text-sm opacity-80">{info.paper}</span>}
                      </p>
                    </>
                  )}
                  {info.requirements && (
                    <div className="flex gap-3">
                        <FileText className="w-5 h-5 text-[#1C75BC] shrink-0 mt-1 opacity-60" />
                        <p className="text-[#1C75BC] text-md leading-relaxed">
                          {info.requirements}
                        </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-10">
              {info.sideText && (
                <p className="text-[#1C75BC] text-[17px] font-semibold italic leading-relaxed text-right md:text-justify opacity-80 whitespace-pre-line">
                  {info.sideText}
                </p>
              )}
              
              <Link href="/using-ai-artwork-specifications" className="block w-full">
                <div className="bg-gradient-to-br from-[#1C75BC] to-[#155a8f] text-white p-8 text-center rounded-3xl shadow-2xl shadow-blue-900/20 group hover:shadow-blue-500/40 hover:-translate-y-1.5 transition-all cursor-pointer relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <HelpCircle className="w-20 h-20" />
                  </div>
                  <h3 className="text-2xl font-black mb-4 relative z-10">Using AI &amp; Artwork Specifications</h3>
                  <div className="inline-flex items-center gap-2 bg-white/20 px-6 py-2 rounded-full text-sm font-black uppercase tracking-widest group-hover:bg-white group-hover:text-[#1C75BC] transition-all relative z-10">
                    Click here <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>
            </div>
          </div>

          {/* Selection Controls */}
          <div className="space-y-10 max-w-xl bg-white/40 backdrop-blur-md p-8 rounded-[40px] border border-white/60 shadow-xl shadow-blue-900/5">
            {isBooklet && (
              <div className="flex flex-col gap-3">
                <Label className="text-[#1C75BC] text-sm font-black uppercase tracking-widest ml-1">Number of pages</Label>
                <div className="flex items-center gap-6">
                  <div className="flex-1">
                    <Select
                      value={selection.pages}
                      onValueChange={(v) => setSelection(prev => ({...prev, pages: v}))}
                    >
                      <SelectTrigger className="w-full h-14 border-blue-100 bg-white shadow-sm rounded-2xl focus:ring-4 focus:ring-blue-100 text-[#1C75BC] font-bold text-lg transition-all">
                        <SelectValue placeholder="Select pages" />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl border-blue-100 shadow-2xl">
                        {info.options.pages?.map(p => (
                          <SelectItem key={p} value={p} className="rounded-xl my-1">{p} Pages</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="text-[#DC1928] text-[10px] font-black uppercase tracking-tighter bg-red-50 px-3 py-1.5 rounded-full border border-red-100 shrink-0">
                    Options: {info.options.pages?.join(", ")}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3">
              <Label className="text-[#1C75BC] text-sm font-black uppercase tracking-widest ml-1">Quantity Required</Label>
              <div className="flex items-center gap-6">
                <div className="flex-1">
                  <Select
                    value={selection.qty}
                    onValueChange={(v) => setSelection(prev => ({...prev, qty: v}))}
                  >
                    <SelectTrigger className="w-full h-14 border-blue-100 bg-white shadow-sm rounded-2xl focus:ring-4 focus:ring-blue-100 text-[#1C75BC] font-bold text-lg transition-all">
                      <SelectValue placeholder="Select units" />
                    </SelectTrigger>
                    <SelectContent className="rounded-2xl border-blue-100 shadow-2xl">
                      {info.options.quantities.map(q => (
                        <SelectItem key={q} value={q} className="rounded-xl my-1">{q} Units</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="text-[#DC1928] text-[10px] font-black uppercase tracking-tighter bg-red-50 px-3 py-1.5 rounded-full border border-red-100 shrink-0">
                  Options: {info.options.quantities.join(", ")}
                </div>
              </div>
            </div>

            <div className="space-y-6 pt-4">
              <Button 
                onClick={() => {
                  if (price !== null) {
                    const quoteData = {
                      category: info.title,
                      categoryId: info.id,
                      pages: selection.pages,
                      qty: selection.qty,
                      price: `$${price}`
                    };
                    setQuote(quoteData);

                    const query = new URLSearchParams({
                      categoryId: info.id || "",
                    });
                    if (selection.pages) query.set("pages", selection.pages);
                    if (selection.qty) query.set("qty", selection.qty);
                    query.set("price", `$${price}`);
                    
                    router.push(`/select-design?${query.toString()}`);
                  } else {
                    toast.error("Please select all options to get a quote.");
                  }
                }}
                className="w-full h-16 bg-gradient-to-r from-[#1C75BC] to-[#4A86E8] hover:from-[#155a8f] hover:to-[#3b6dc2] text-white rounded-2xl font-black text-xl uppercase tracking-[0.2em] shadow-xl shadow-blue-500/20 active:scale-95 transition-all"
              >
                Personalise
              </Button>
              
              {price !== null && (
                <div className="p-8 bg-gradient-to-br from-white to-blue-50/50 rounded-3xl border-2 border-blue-100 text-[#1C75BC] text-center shadow-2xl shadow-blue-900/10 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="text-sm font-black uppercase tracking-[0.3em] opacity-40 mb-2">Instant Quote</div>
                  <div className="text-5xl font-black tracking-tighter mb-1">
                    ${price}
                  </div>
                  <div className="text-xs font-bold uppercase tracking-widest opacity-60">(INCL GST)</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Back Button Header */}
      <div className="fixed top-10 left-10">
        <Button 
          onClick={() => router.back()}
          variant="ghost" 
          className="bg-white/50 backdrop-blur-md border border-white rounded-full px-6 h-12 text-[#1C75BC] hover:bg-white hover:shadow-xl hover:-translate-y-1 transition-all group shadow-md"
        >
          <ArrowLeft className="w-4 h-4 mr-2 transition-transform group-hover:-translate-x-1" /> 
          Back
        </Button>
      </div>
    </div>
  );
}

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[#E8F1F8] min-w-full">
      <Suspense fallback={<div className="flex items-center justify-center p-40 min-h-screen">
        <div className="w-12 h-12 border-4 border-[#1C75BC]/20 border-t-[#1C75BC] rounded-full animate-spin" />
      </div>}>
         <PricingContent />
      </Suspense>
    </main>
  );
}


