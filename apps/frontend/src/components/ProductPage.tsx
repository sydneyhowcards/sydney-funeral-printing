"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { normalizeUploadUrl } from "@/lib/image-url";
import { ProductTemplates } from "@/components/ProductTemplates";
import { InstantQuoteDialog } from "@/components/InstantQuoteDialog";
import { PdfUploadModal } from "@/components/user-editor/PdfUploadModal";

import { fetchCategories, fetchSingleCategory, type Category } from "@/lib/categories-store";
import { findProduct, type TemplateSummary } from "@/lib/catalogue";

interface CategoryInfo {
  id: string;
  title: string;
  intro: string;
  details: string[];
  images: string[];
  pageOptions: string[];
}

const ACTION_BUTTON =
  "flex flex-1 items-center justify-center rounded-xl bg-[#1C75BC] px-3 py-3 text-center text-sm font-bold leading-snug text-white shadow-md transition-colors hover:bg-[#155a8f]";

/** Stand-ins that keep three small photos on show until a product has its own (Admin > Categories > Additional Images). */
const STAND_IN_PHOTOS = ["/home/floral-booklet.png", "/home/folded-memorial.png"];
const SMALL_PHOTO_COUNT = 3;

/** The Using AI guide covers flat cards and bookmarks only. */
const hasAiGuide = (title: string) => !/booklet|fold/i.test(title);

function toInfo(product: Category): CategoryInfo {
  return {
    id: product.id,
    title: product.name,
    intro: product.longDescription || "",
    details: (product.description || "").split("\n").map((line) => line.trim()).filter(Boolean),
    images: [...new Set([product.image, ...(product.images || [])].filter(Boolean).map((img) => normalizeUploadUrl(img)))],
    pageOptions: (product.fields?.find((f) => f.key === "pages" || f.key === "page")?.values || []).map(String),
  };
}

interface ProductPageProps {
  type: string;
  /** Sent with the page by the server; null means the server could not get it, so load it here. */
  initialProduct: Category | null;
  initialTemplates: TemplateSummary[] | null;
}

function ProductContent({ type, initialProduct, initialTemplates }: ProductPageProps) {
  const router = useRouter();

  const [info, setInfo] = useState<CategoryInfo | null>(() => (initialProduct ? toInfo(initialProduct) : null));
  const [displayImage, setDisplayImage] = useState("");
  const [openPopup, setOpenPopup] = useState<"quote" | "upload" | null>(null);
  const [brokenImages, setBrokenImages] = useState<string[]>([]);

  useEffect(() => {
    if (initialProduct) return;
    let active = true;
    (async () => {
      const listed = findProduct(await fetchCategories(), type);
      if (!listed) return;
      const product = (await fetchSingleCategory(listed.id)) || listed;
      if (active) setInfo(toInfo(product));
    })();
    return () => {
      active = false;
    };
  }, [initialProduct, type]);

  const ownImages = info?.images.filter((img) => !brokenImages.includes(img)) || [];
  const images =
    ownImages.length >= SMALL_PHOTO_COUNT ? ownImages : [...ownImages, ...STAND_IN_PHOTOS].slice(0, SMALL_PHOTO_COUNT);
  const mainImage = images.includes(displayImage) ? displayImage : images[0];
  const hideImage = (img: string) => setBrokenImages((current) => [...current, img]);

  if (!info) {
    return (
      <div className="flex items-center justify-center p-40">
        <div className="w-12 h-12 border-4 border-[#1C75BC]/20 border-t-[#1C75BC] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col selection:bg-blue-200">
      <div className="container mx-auto max-w-7xl px-4 pt-12 pb-14 md:pb-16">
        {/* Photos and details, side by side and finishing level with each other */}
        <div className="grid grid-cols-1 md:grid-cols-[5fr_7fr] gap-10 lg:gap-16">
          <div className="space-y-4">
            <div className="relative aspect-[4/3] w-full rounded-3xl overflow-hidden bg-white shadow-xl shadow-blue-900/10">
              <Image
                key={mainImage}
                src={mainImage}
                alt={info.title}
                fill
                priority
                sizes="(min-width: 1280px) 500px, (min-width: 768px) 42vw, 100vw"
                className="object-cover"
                onError={() => hideImage(mainImage)}
              />
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-3 gap-4">
                {images.map((img, i) => (
                  <button
                    type="button"
                    key={img}
                    onClick={() => setDisplayImage(img)}
                    aria-label={`Show photo ${i + 1} of ${info.title}`}
                    className={`relative w-full aspect-[4/3] rounded-2xl overflow-hidden transition-all ${mainImage === img ? "ring-2 ring-[#1C75BC]" : "opacity-70 hover:opacity-100 hover:ring-2 hover:ring-[#1C75BC]"}`}
                  >
                    <Image src={img} alt="" fill sizes="(min-width: 768px) 160px, 33vw" className="object-cover" onError={() => hideImage(img)} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-6 text-[#1C75BC]">
            <div className="space-y-6">
              <h1 className="text-3xl lg:text-5xl font-black leading-tight tracking-tight">{info.title}</h1>
              {info.intro && <p className="text-lg lg:text-[22px] italic leading-relaxed">{info.intro}</p>}
              {info.details.length > 0 && (
                <ul className="space-y-0.5 border-t border-[#1C75BC]/20 pt-5 leading-relaxed text-slate-600 lg:text-lg xl:space-y-1.5 xl:text-xl">
                  {info.details.map((line) => <li key={line}>{line}</li>)}
                </ul>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              {hasAiGuide(info.title) && (
                <Link href="/using-ai-artwork-specifications" className={ACTION_BUTTON}>Use AI instead of templates</Link>
              )}
              <button type="button" onClick={() => setOpenPopup("upload")} className={ACTION_BUTTON}>Upload your own artwork</button>
              <button type="button" onClick={() => setOpenPopup("quote")} className={ACTION_BUTTON}>Instant quote</button>
            </div>
          </div>
        </div>
      </div>

      {openPopup === "quote" && (
        <InstantQuoteDialog
          categoryId={info.id}
          productName={info.title}
          pageOptions={info.pageOptions}
          onClose={() => setOpenPopup(null)}
        />
      )}
      <PdfUploadModal
        isOpen={openPopup === "upload"}
        onClose={() => setOpenPopup(null)}
        categoryId={info.id}
        categoryName={info.title}
      />

      {/* A deeper blue, right across the screen, so choosing a design stands apart from the product */}
      <div className="flex-1 bg-[#CFE1F0]">
        <div className="container mx-auto max-w-7xl px-4 pt-14 pb-16">
          <ProductTemplates categoryId={info.id} categoryName={info.title} initialTemplates={initialTemplates} />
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

export function ProductPage(props: ProductPageProps) {
  return (
    <main className="flex min-h-screen min-w-full flex-col bg-[#E8F1F8]">
      <ProductContent {...props} />
    </main>
  );
}
