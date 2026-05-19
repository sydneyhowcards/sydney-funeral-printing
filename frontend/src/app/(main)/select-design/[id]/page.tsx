"use client";

import { useState, useEffect } from "react";
import { useEditor } from "@/context/EditorContext";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Plus, ArrowLeft } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const pricingData = {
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
  bookmarks: { 50: 77, 100: 81, 200: 90, 500: 115, 1000: 155 }
};

const backgrounds = [
  { id: "upload", name: "Upload your own", color: "bg-white", isUpload: true },
  { id: "plane", name: "Plane/Blank", color: "bg-[#76b86e]" },
  { id: "floral1", name: "Floral/Blossom 1", color: "bg-[#413f4d]" },
  { id: "floral2", name: "Floral/Blossom 2", color: "bg-[#f2eee5]" },
  { id: "classic", name: "Classic", color: "bg-white" },
  { id: "ornate", name: "Ornate", color: "bg-[#fcf8f3]" },
  { id: "clouds", name: "Clouds", color: "bg-[#e6f3f7]" },
  { id: "mountains", name: "Mountains", color: "bg-[#8fa0ab]" },
  { id: "garden", name: "Garden", color: "bg-[#d4e8d2]" },
  { id: "rainbow", name: "Rainbow", color: "bg-[#fde2e4]" },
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

  useEffect(() => {
    if (quote) {
      setQty(quote.qty);
      setPrice(quote.price);
      setPages(quote.pages || "4");
    }
  }, [quote]);

  const calculateNewPrice = (newQty: string, newPages: string) => {
    if (!quote) return "$0.00";
    
    const category = quote.category.toLowerCase();
    const qtyInt = parseInt(newQty);
    
    let calculated = 0;
    
    if (category.includes("booklet")) {
      const bookData = pricingData.booklets[newPages as keyof typeof pricingData.booklets];
      if (bookData) {
        calculated = bookData[qtyInt as keyof typeof bookData] || 0;
      }
    } else if (category.includes("folded")) {
      calculated = pricingData.foldedCards[qtyInt as keyof typeof pricingData.foldedCards] || 0;
    } else if (category.includes("flat")) {
      calculated = pricingData.flatCards[qtyInt as keyof typeof pricingData.flatCards] || 0;
    } else if (category.includes("bookmark")) {
      calculated = pricingData.bookmarks[qtyInt as keyof typeof pricingData.bookmarks] || 0;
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
      
      // Update quote with new quantity and price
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
    return <div className="min-h-screen flex items-center justify-center">Design not found</div>;
  }

  const isBooklet = quote?.category?.toLowerCase().includes("booklet");

  return (
    <div className="min-h-screen bg-[#E8F1F8] py-12 px-4 selection:bg-blue-200">
      <div className="container mx-auto max-w-4xl">


        <div className="bg-white rounded-xl border border-gray-100 p-8 md:p-12 shadow-lg mt-4">
          <div className="flex flex-col md:flex-row gap-8">
            {/* Image Preview */}
            <div className={`w-full md:w-1/2 aspect-[3/4] ${design.color} rounded-lg flex items-center justify-center border-2 border-gray-100 shadow-inner`}>
              {design.isUpload ? (
                <div className="flex flex-col items-center gap-3">
                  <Plus className="w-12 h-12 text-[#1C75BC]" />
                  <div className="text-lg font-bold text-gray-500">Upload Your Own PDF</div>
                </div>
              ) : (
                <div className="w-24 h-36 border-4 border-white/50 rounded-full opacity-30" />
              )}
            </div>

            {/* Details */}
            <div className="w-full md:w-1/2 flex flex-col justify-between py-4">
              <div>
                <h2 className="text-3xl font-black text-[#1C75BC] mb-4">
                  {design.name}
                </h2>
                <p className="text-gray-600 leading-relaxed mb-6">
                  This is a premium design template for your funeral program. You can fully customize the text, images, and layout in the next step.
                </p>
                
                <div className="space-y-4 bg-gray-50 p-4 rounded-lg">
                  <div className="flex justify-between text-sm items-center">
                    <span className="text-gray-500">Category:</span>
                    <span className="font-bold text-gray-800">{quote?.category || "N/A"}</span>
                  </div>
                  
                  {isBooklet && (
                    <div className="flex justify-between text-sm items-center">
                      <span className="text-gray-500">Pages:</span>
                      <div className="w-32">
                        <Select value={pages} onValueChange={handlePagesChange}>
                          <SelectTrigger className="bg-white border-blue-200 rounded-md h-8 text-xs font-bold">
                            <SelectValue placeholder="Pages" />
                          </SelectTrigger>
                          <SelectContent className="bg-white border-blue-100">
                            {["4", "8", "12", "16", "20", "24", "28", "32"].map(p => (
                              <SelectItem key={p} value={p} className="text-xs font-bold text-gray-700 focus:bg-blue-50">{p} Pages</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                  
                  <div className="flex justify-between text-sm items-center">
                    <span className="text-gray-500">Quantity:</span>
                    <div className="w-32">
                      <Select value={qty} onValueChange={handleQtyChange}>
                        <SelectTrigger className="bg-white border-blue-200 rounded-md h-8 text-xs font-bold">
                          <SelectValue placeholder="Qty" />
                        </SelectTrigger>
                        <SelectContent className="bg-white border-blue-100">
                          <SelectItem value="50" className="text-xs font-bold text-gray-700 focus:bg-blue-50">50</SelectItem>
                          <SelectItem value="100" className="text-xs font-bold text-gray-700 focus:bg-blue-50">100</SelectItem>
                          <SelectItem value="200" className="text-xs font-bold text-gray-700 focus:bg-blue-50">200</SelectItem>
                          <SelectItem value="500" className="text-xs font-bold text-gray-700 focus:bg-blue-50">500</SelectItem>
                          <SelectItem value="1000" className="text-xs font-bold text-gray-700 focus:bg-blue-50">1000</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  
                  <div className="flex justify-between text-sm items-center border-t border-gray-100 pt-3">
                    <span className="text-gray-500">Total Price:</span>
                    <span className="text-lg font-black text-[#1C75BC]">{price}</span>
                  </div>
                </div>
              </div>

              <div className="mt-8">
                <Button
                  onClick={handleConfirm}
                  className="w-full bg-[#4A86E8] hover:bg-[#3b6dc2] text-white font-bold py-6 text-lg rounded-md shadow-md"
                >
                  Use This Design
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
          className="bg-white/50 backdrop-blur-md border border-white rounded-full px-6 h-12 text-[#1C75BC] hover:bg-white hover:shadow-xl hover:-translate-y-1 transition-all group shadow-md"
        >
          <ArrowLeft className="w-4 h-4 mr-2 transition-transform group-hover:-translate-x-1" /> 
          Back
        </Button>
      </div>
    </div>
  );
}
