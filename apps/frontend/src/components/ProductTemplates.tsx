"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ChevronRight, FileUp } from "lucide-react";
import { previewRatio } from "@/lib/website-editor";
import { getTemplateIndex } from "@/lib/template-storage";
import { useEditor } from "@/context/EditorContext";
import { PdfUploadModal } from "@/components/user-editor/PdfUploadModal";
import { normalizeUploadUrl } from "@/lib/image-url";

/**
 * "Choose a design" section shown directly on a product page (/pricing?type=…), so a customer
 * reaches a template in two clicks from the home page: product picture → template.
 *
 * Quantity is not required here: the template page (/select-design/[id]) has its own
 * quantity + price selector. If the customer already picked a quantity on the product page,
 * it is carried across.
 *
 * Every entry point first writes a fresh quote for THIS product. The quote persists in
 * sessionStorage, so without this a customer who earlier priced another product (e.g. booklets)
 * would arrive at the template page with that product's category and price.
 */
interface ProductTemplatesProps {
  categoryId: string;
  categoryName: string;
  /** Quantity / pages / price already chosen in the product page's quote box, if any. */
  selection: { pages: string; qty: string; price: number | null };
}

type TemplateSummary = Awaited<ReturnType<typeof getTemplateIndex>>[number];

export function ProductTemplates({ categoryId, categoryName, selection }: ProductTemplatesProps) {
  const router = useRouter();
  const { setQuote, resetEditor } = useEditor();
  // Templates are stored with the category they were loaded for, so switching product shows the
  // spinner instead of the previous product's designs.
  const [loaded, setLoaded] = useState<{ categoryId: string; templates: TemplateSummary[] } | null>(null);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getTemplateIndex(categoryId).then((data) => {
      if (!cancelled) setLoaded({ categoryId, templates: data });
    });
    return () => {
      cancelled = true;
    };
  }, [categoryId]);

  const loading = loaded?.categoryId !== categoryId;
  const templates = loading ? [] : loaded.templates;

  const hasPrice = selection.qty && selection.price !== null && selection.price > 0;

  const startFreshQuote = () => {
    setQuote({
      category: categoryName,
      categoryId,
      pages: selection.pages,
      qty: hasPrice ? selection.qty : "",
      price: hasPrice ? `$${selection.price}` : "",
    });
  };

  const handleSelect = (templateId: string) => {
    startFreshQuote();
    const query = new URLSearchParams();
    if (selection.pages) query.set("pages", selection.pages);
    if (hasPrice) {
      query.set("qty", selection.qty);
      query.set("price", `$${selection.price}`);
    }
    const qs = query.toString();
    router.push(`/select-design/${templateId}${qs ? `?${qs}` : ""}`);
  };

  const handleBlank = () => {
    startFreshQuote();
    resetEditor();
    router.push(`/editor?categoryId=${categoryId}&category=${encodeURIComponent(categoryName)}`);
  };

  const handleUploadPdf = () => {
    startFreshQuote();
    setIsPdfModalOpen(true);
  };

  return (
    <section id="designs" className="scroll-mt-8 mb-16">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <h2 className="text-[#1C75BC] text-3xl md:text-4xl font-black tracking-tight uppercase leading-none">
          Choose a design
        </h2>
        <p className="text-slate-500 text-sm font-medium mt-3">
          Pick a design to start with. You can change the words and photos, and choose your quantity, on the next page.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-10 h-10 border-3 border-[#1C75BC] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
          {templates.map((template) => (
            <button
              type="button"
              key={template.id}
              onClick={() => handleSelect(template.id)}
              className="group relative bg-white cursor-pointer rounded-3xl overflow-hidden border border-slate-100 shadow-md hover:shadow-xl hover:border-[#1C75BC] transition-all duration-300 flex flex-col hover:-translate-y-1 text-left"
            >
              <div
                style={{ aspectRatio: previewRatio(template) }}
                className="w-full bg-slate-50 border-b flex items-center justify-center relative overflow-hidden"
              >
                {template.thumbnailUrl && !imgErrors[template.id] ? (
                  <Image
                    src={normalizeUploadUrl(template.thumbnailUrl)}
                    alt={template.title}
                    fill
                    sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 100vw"
                    className="object-contain p-3"
                    onError={() => setImgErrors((prev) => ({ ...prev, [template.id]: true }))}
                  />
                ) : (
                  <div className="text-slate-400 font-bold uppercase tracking-widest text-xs">No Preview</div>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between w-full">
                <h3 className="font-black text-slate-800 text-base group-hover:text-[#1C75BC] transition-colors uppercase leading-none truncate">
                  {template.title}
                </h3>
                <div className="border-t border-slate-50 mt-4 pt-3 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#1C75BC]">
                  <span>Use this design</span>
                  <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </button>
          ))}

          <button
            type="button"
            onClick={handleBlank}
            className="group relative bg-white cursor-pointer rounded-3xl overflow-hidden border-2 border-dashed border-[#1C75BC]/40 shadow-sm hover:shadow-xl hover:border-[#1C75BC] transition-all duration-300 flex flex-col hover:-translate-y-1 items-center justify-center p-8 text-center"
          >
            <div className="w-16 h-16 rounded-full bg-[#E8F1F8] flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
              <svg className="w-8 h-8 text-[#1C75BC]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <h3 className="font-black text-slate-800 text-lg group-hover:text-[#1C75BC] transition-colors uppercase leading-none">
              Blank Canvas
            </h3>
            <p className="text-sm text-slate-500 mt-2 font-medium">Start from scratch and create your own custom design</p>
          </button>

          <button
            type="button"
            onClick={handleUploadPdf}
            className="group relative bg-white cursor-pointer rounded-3xl overflow-hidden border-2 border-dashed border-red-200/80 hover:border-red-500 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col hover:-translate-y-1 items-center justify-center p-8 text-center"
          >
            <div className="absolute top-4 right-4 bg-amber-100 text-amber-800 text-[9px] font-black uppercase px-2.5 py-1 rounded-full border border-amber-200">
              +$30 Fee
            </div>
            <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300 border border-red-100">
              <FileUp className="w-8 h-8 text-red-600" />
            </div>
            <h3 className="font-black text-slate-800 text-lg group-hover:text-red-600 transition-colors uppercase leading-none">
              Upload PDF Design
            </h3>
            <p className="text-sm text-slate-500 mt-2 font-medium">Supply your own print-ready PDF artwork directly</p>
          </button>
        </div>
      )}

      <PdfUploadModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        categoryId={categoryId}
        categoryName={categoryName}
      />
    </section>
  );
}
