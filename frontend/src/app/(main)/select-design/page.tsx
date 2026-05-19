"use client";

import { useRouter } from "next/navigation";
import { Plus, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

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

export default function SelectDesignPage() {
  const router = useRouter();

  const handleSelect = (id: string) => {
    router.push(`/select-design/${id}`);
  };

  return (
    <div className="min-h-screen bg-[#E8F1F8] py-12 px-4 selection:bg-blue-200">
      <div className="container mx-auto max-w-6xl">
        <h1 className="text-[#1C75BC] text-4xl md:text-5xl font-black text-center mb-12 drop-shadow-sm">
          Choose Your Background
        </h1>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6">
          {backgrounds.map((bg) => (
            <div
              key={bg.id}
              onClick={() => handleSelect(bg.id)}
              className="relative cursor-pointer group transition-all rounded-lg overflow-hidden border-2 border-gray-200 hover:border-[#1C75BC] bg-white shadow-sm hover:shadow-md"
            >
              <div className={`aspect-[3/4] ${bg.color} flex items-center justify-center`}>
                {bg.isUpload ? (
                  <div className="flex flex-col items-center gap-2">
                    <Plus className="w-8 h-8 text-[#1C75BC]" />
                    <div className="text-xs font-bold text-gray-500">Upload PDF</div>
                  </div>
                ) : (
                  <div className="w-12 h-18 border-2 border-white/50 rounded-full opacity-30" />
                )}
              </div>
              <div className="bg-[#1C75BC] text-white py-3 text-center text-xs font-bold uppercase tracking-wide">
                {bg.name}
              </div>
            </div>
          ))}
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
