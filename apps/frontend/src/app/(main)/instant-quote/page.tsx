"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useEditor } from "@/context/EditorContext";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { fetchCategories, fetchSingleCategory, SLUG_TO_ID } from "@/lib/categories-store";
import { categoriesData } from "@/lib/categoriesData";

const FALLBACK_PRICING_DATA: Record<string, any> = {
  booklets: {
    "4": { 50: 132, 100: 161, 200: 217, 500: 387, 1000: 612 },
    "8": { 50: 160, 100: 215, 200: 324, 500: 594, 1000: 1092 },
    "12": { 50: 224, 100: 305, 200: 458, 500: 867, 1000: 1602 },
    "16": { 50: 252, 100: 322, 200: 536, 500: 1074, 1000: 2048 },
    "20": { 50: 280, 100: 413, 200: 667, 500: 1347, 1000: 2560 },
    "24": { 50: 308, 100: 433, 200: 755, 500: 1567, 1000: 3032 },
    "28": { 50: 337, 100: 524, 200: 882, 500: 1840, 1000: 3543 },
    "32": { 50: 349, 100: 541, 200: 967, 500: 2047, 1000: 3989 },
  },
  foldedCards: { 50: 155, 100: 176, 200: 218, 500: 342, 1000: 548 },
  flatCards: { 50: 95, 100: 116, 200: 160, 500: 287, 1000: 501 },
  bookmarks: { 50: 77, 100: 81, 200: 90, 500: 115, 1000: 155 },
};

type RowState = {
  pages?: string;
  qty: string;
};

export default function InstantQuotePage() {
  const { setQuote } = useEditor();
  const router = useRouter();

  const [pricingData, setPricingData] = useState<Record<string, any>>(FALLBACK_PRICING_DATA);
  const [categoryIds, setCategoryIds] = useState<Record<string, string>>(SLUG_TO_ID);
  const [categoryNames, setCategoryNames] = useState<Record<string, string>>({});

  useEffect(() => {
    const loadLivePricing = async () => {
      try {
        const list = await fetchCategories();
        if (!list.length) return;
        const resolved = await Promise.all(list.map((c) => fetchSingleCategory(c.id)));
        const nextPrices = { ...FALLBACK_PRICING_DATA };
        const nextIds = { ...SLUG_TO_ID };
        const nextNames: Record<string, string> = {};

        for (let i = 0; i < list.length; i++) {
          const cat = resolved[i] || list[i];
          const nameLower = (cat.name || "").toLowerCase();
          const key =
            cat.slug && cat.slug in FALLBACK_PRICING_DATA
              ? cat.slug
              : nameLower.includes("booklet")
                ? "booklets"
                : nameLower.includes("folded")
                  ? "foldedCards"
                  : nameLower.includes("bookmark")
                    ? "bookmarks"
                    : nameLower.includes("flat")
                      ? "flatCards"
                      : "";
          if (!key) continue;
          nextIds[key] = cat.id;
          nextNames[key] = cat.name;
          const apiPrices = (cat.pricing as any)?.prices;
          if (apiPrices && typeof apiPrices === "object" && Object.keys(apiPrices).length > 0) {
            nextPrices[key] = apiPrices;
          } else {
            const fb = categoriesData.find((d) => d.id === cat.id);
            if (fb?.pricing?.prices) nextPrices[key] = fb.pricing.prices;
          }
        }
        setPricingData(nextPrices);
        setCategoryIds(nextIds);
        setCategoryNames(nextNames);
      } catch (e) {
        console.warn("Using default instant quote pricing:", e);
      }
    };
    loadLivePricing();
  }, []);

  const [rows, setRows] = useState<{ [key: string]: RowState }>({
    booklets: { pages: "", qty: "" },
    flatCards: { qty: "" },
    foldedCards: { qty: "" },
    bookmarks: { qty: "" },
  });

  const handleAdd = (id: string, label: string) => {
    const row = rows[id];
    const price = calculatePrice(id, row);
    if (price === "Price") {
      toast.error("Please select all options to get a quote.");
      return;
    }

    const resolvedCategoryId = categoryIds[id] || SLUG_TO_ID[id] || "cat-001";
    const resolvedCategoryName = categoryNames[id] || label;

    setQuote({
      category: resolvedCategoryName,
      categoryId: resolvedCategoryId,
      pages: row.pages,
      qty: row.qty,
      price: price,
    });

    const params = new URLSearchParams({
      categoryId: resolvedCategoryId,
      qty: row.qty,
      price,
    });
    if (row.pages) params.set("pages", row.pages);
    router.push(`/select-design?${params.toString()}`);
  };

  const calculatePrice = (id: string, row: RowState) => {
    if (!row.qty) return "Price";
    let calculated: number | undefined;
    const matrix = pricingData[id];
    if (!matrix) return "Price";

    if (id === "booklets") {
      if (row.pages) {
        if (matrix[row.pages] && typeof matrix[row.pages] === "object") {
          calculated = Number(matrix[row.pages][row.qty]);
        } else if (matrix[row.qty] && typeof matrix[row.qty] === "object") {
          calculated = Number(matrix[row.qty][row.pages]);
        }
      }
    } else {
      calculated = Number(matrix[row.qty]);
    }

    return calculated !== undefined && Number.isFinite(calculated) && calculated > 0
      ? `$${calculated}`
      : "Price";
  };

  const updateRow = (id: string, field: keyof RowState, value: string) => {
    setRows(prev => ({
      ...prev,
      [id]: { ...prev[id], [field]: value }
    }));
  };

  return (
    <main className="min-h-screen bg-[#E8F1F8] py-12 px-4 selection:bg-blue-200">
      <div className="container mx-auto">
        {/* Header Section */}
        <div className="flex flex-col items-center mb-16 space-y-6">
          <h1 className="text-[#1C75BC] text-5xl md:text-6xl font-black tracking-tight text-center drop-shadow-sm">
            Instant Quote
          </h1>
          <p className="text-[#1C75BC]/80 text-center font-bold max-w-3xl leading-relaxed bg-white/40 backdrop-blur-sm p-6 rounded-3xl border border-white/60 shadow-lg shadow-blue-900/5">
            We prefer our customers pick up their job in person from our shop in Drummoyne. Should this not be
            possible we recommend the customer book an Uber or Taxi to guarantee delivery.
          </p>
        </div>

        {/* Pricing Rows */}
        <div className="space-y-6 px-2">
          {/* Booklets */}
          <PricingRow
            label="Booklets & Orders of Service"
            inputs={[
              {
                placeholder: "Number of Pages",
                value: rows.booklets.pages || "",
                onChange: (v) => updateRow("booklets", "pages", v),
                options: ["4", "8", "12", "16", "20", "24", "28", "32"]
              },
              {
                placeholder: "Quantity",
                value: rows.booklets.qty,
                onChange: (v) => updateRow("booklets", "qty", v),
                options: ["50", "100", "200", "500", "1000"]
              }
            ]}
            price={calculatePrice("booklets", rows.booklets)}
            onAdd={() => handleAdd("booklets", "Booklets & Orders of Service")}
          />

          {/* Folded A5 Cards */}
          <PricingRow
            label="Folded Memorial Cards"
            inputs={[
              {
                placeholder: "Quantity",
                value: rows.foldedCards.qty,
                onChange: (v) => updateRow("foldedCards", "qty", v),
                options: ["50", "100", "200", "500", "1000"]
              }
            ]}
            price={calculatePrice("foldedCards", rows.foldedCards)}
            onAdd={() => handleAdd("foldedCards", "Folded Memorial Cards")}
          />

          {/* Flat A5 Cards */}
          <PricingRow
            label="Flat Memorial Cards"
            inputs={[
              {
                placeholder: "Quantity",
                value: rows.flatCards.qty,
                onChange: (v) => updateRow("flatCards", "qty", v),
                options: ["50", "100", "200", "500", "1000"]
              }
            ]}
            price={calculatePrice("flatCards", rows.flatCards)}
            onAdd={() => handleAdd("flatCards", "Flat Memorial Cards")}
          />

          {/* Bookmarks */}
          <PricingRow
            label="Memorial Bookmarks"
            inputs={[
              {
                placeholder: "Quantity",
                value: rows.bookmarks.qty,
                onChange: (v) => updateRow("bookmarks", "qty", v),
                options: ["50", "100", "200", "500", "1000"]
              }
            ]}
            price={calculatePrice("bookmarks", rows.bookmarks)}
            onAdd={() => handleAdd("bookmarks", "Memorial Bookmarks")}
          />
        </div>

        {/* Back Link */}
        <div className="mt-16 flex justify-center">
             <Link href="/" className="inline-flex items-center gap-2 text-[#1C75BC] font-black uppercase tracking-wider hover:text-blue-600 transition-colors bg-white/60 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/60 shadow-lg shadow-blue-900/5 hover:-translate-y-1 duration-300">
              <ArrowLeft className="w-5 h-5" /> Back to Home
            </Link>
        </div>
      </div>
    </main>
  );
}

function PricingRow({ label, inputs, price, onAdd }: { 
  label: string; 
  inputs: { placeholder: string; value: string; onChange: (v: string) => void; options: string[] }[];
  price: string;
  onAdd: () => void;
}) {
  return (
    <div className="flex flex-col md:flex-row items-center justify-between p-6 md:p-8 bg-white/60 backdrop-blur-md rounded-3xl border border-white/60 shadow-xl shadow-blue-900/5 hover:shadow-blue-900/10 hover:bg-white/80 transition-all duration-500 gap-6 group">
      {/* Label */}
      <div className="w-full md:w-1/3">
        <span className="text-[#1C75BC] font-black text-xl md:text-2xl tracking-tight leading-tight block">
          {label}
        </span>
      </div>

      {/* Selects Container */}
      <div className="w-full md:w-1/3 flex flex-col sm:flex-row gap-4">
        {inputs.map((input, idx) => (
          <div key={idx} className="flex-1 space-y-2">
            <span className="text-[#1C75BC] font-black text-xs uppercase tracking-widest ml-1 opacity-80">{input.placeholder}</span>
            <Select value={input.value} onValueChange={input.onChange}>
              <SelectTrigger className="w-full h-14 border-blue-100 rounded-2xl bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all shadow-sm font-bold text-[#1C75BC]">
                <SelectValue placeholder="Select" />
              </SelectTrigger>
              <SelectContent>
                {input.options.map(opt => (
                  <SelectItem key={opt} value={opt} className="font-medium text-[#1C75BC] focus:bg-blue-50 focus:text-[#1C75BC]">
                    {opt}{input.placeholder.includes("Pages") ? " Pages" : input.placeholder.includes("Quantity") ? " Units" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>

      {/* Action Area */}
      <div className="w-full md:w-1/3 flex items-center justify-end gap-4 min-w-[240px]">
        <div className="flex-1 h-14 bg-gradient-to-br from-blue-50 to-white overflow-hidden border border-blue-100 rounded-2xl flex flex-col items-center justify-center shadow-inner relative">
          <div className="absolute inset-0 bg-blue-400/5 opacity-0 group-hover:opacity-100 transition-opacity" />
          <span className={`text-[#1C75BC] font-black leading-tight ${price.length > 5 ? 'text-xl' : 'text-2xl'} transition-all`}>{price}</span>
          {price !== "Price" && <span className="text-[#1C75BC]/60 text-[9px] font-black uppercase tracking-widest top-0">INCL GST</span>}
        </div>
        <Button 
          onClick={onAdd}
          className="bg-gradient-to-r from-[#1C75BC] to-[#4A86E8] hover:from-[#155a8f] hover:to-[#3b6dc2] text-white font-black text-sm uppercase tracking-widest h-14 px-8 rounded-2xl shadow-lg shadow-blue-500/20 active:scale-95 transition-all"
        >
          Personalise
        </Button>
      </div>
    </div>
  );
}
