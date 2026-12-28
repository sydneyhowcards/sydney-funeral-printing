"use client";

import Image from "next/image";
import { BookOpen, Bookmark, Layers, FileText } from "lucide-react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { fetchCategories, ID_TO_SLUG } from "@/lib/categories-store";
import { normalizeUploadUrl } from "@/lib/image-url";
import { HomeLowerSection } from "@/components/HomeLowerSection";

function getCategoryIcon(title: string) {
  const lower = title.toLowerCase();
  if (lower.includes("booklet") || lower.includes("ceremony")) {
    return <BookOpen className="w-8 h-8" />;
  }
  if (lower.includes("bookmark")) {
    return <Bookmark className="w-8 h-8" />;
  }
  if (lower.includes("folded")) {
    return <Layers className="w-8 h-8" />;
  }
  return <FileText className="w-8 h-8" />;
}

export default function Home() {
  const [imgErrors, setImgErrors] = useState<Record<number, boolean>>({});
  const [categories, setCategories] = useState<{ title: string; image: string; link: string; description?: string }[]>([
    {
      title: "A5 Booklets/Order of Ceremony",
      image: "",
      link: "/pricing?type=booklets",
    },
    {
      title: "Folded Cards",
      image: "",
      link: "/pricing?type=foldedCards",
    },
    {
      title: "Flat Cards",
      image: "",
      link: "/pricing?type=flatCards",
    },
    {
      title: "Bookmarks",
      image: "",
      link: "/pricing?type=bookmarks",
    },
  ]);

  useEffect(() => {
    const initCategories = async () => {
      const loaded = await fetchCategories();
      if (loaded && loaded.length > 0) {
        setCategories(
          loaded.map((cat) => ({
            title: cat.name,
            description: cat.description,
            image: normalizeUploadUrl(cat.image) || '',
            link: `/pricing?type=${cat.slug || ID_TO_SLUG[cat.id] || cat.id}`,
          }))
        );
      }
    };
    initCategories();
  }, []);

  return (
    <main className="min-h-screen bg-[#E8F1F8] selection:bg-blue-200 selection:text-blue-900">
      <div className="container mx-auto px-4 pt-4">
        {/* Welcome Header */}
        <div className="container mx-auto text-center mb-16 max-w-5xl">
          <h1 className="text-[26px] md:text-[32px] text-[#1C75BC] font-extrabold leading-tight tracking-tight">
            Welcome to Sydney Funeral Printing –{" "}
            <span className="font-light text-[#1C75BC]/90 block mt-2">
              We are here to help you produce funeral stationery that reflects the life, love, and
              memories of someone special. Our templates enable you to quickly and easily design pieces that honour their legacy in a
              meaningful and personal way
            </span>
          </h1>
        </div>

        {/* Product Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-20">
          {categories.map((category, index) => (
            <div key={index} className="flex flex-col items-center group">
              <Link href={category.link} className="w-full">
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden border-2 border-[#1C75BC]/20 shadow-2xl shadow-blue-900/5 group-hover:shadow-blue-500/20 group-hover:border-[#1C75BC]/40 transition-all duration-500 bg-white transform group-hover:-translate-y-2">
                  {category.image && !imgErrors[index] ? (
                    <Image
                      src={category.image}
                      alt={category.title}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-110"
                      onError={() => setImgErrors(prev => ({ ...prev, [index]: true }))}
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-50/80 via-white to-blue-100/50 flex flex-col items-center justify-center pb-8 p-6 text-center">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#1C75BC]/10 to-blue-400/20 border border-[#1C75BC]/20 flex items-center justify-center text-[#1C75BC] shadow-inner group-hover:scale-110 group-hover:bg-[#1C75BC]/15 transition-all duration-500">
                        {getCategoryIcon(category.title)}
                      </div>
                    </div>
                  )}
                  <div className="absolute bottom-0 left-0 right-0 bg-[#0070c0]/90 backdrop-blur-sm text-white py-3 shadow-inner text-center text-lg font-semibold tracking-wide">
                    {category.title}
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      </div>

      <HomeLowerSection />
    </main>
  );
}
