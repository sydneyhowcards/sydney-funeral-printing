"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { previewRatio } from "@/lib/website-editor";
import type { getTemplateIndex } from "@/lib/template-storage";
import { useEditor } from "@/context/EditorContext";
import { normalizeUploadUrl } from "@/lib/image-url";

export type TemplateSummary = Awaited<ReturnType<typeof getTemplateIndex>>[number];

/**
 * Opens a template in the editor. A fresh quote is written first: the quote persists in
 * sessionStorage, so a customer who earlier priced another product would otherwise carry that
 * product's category and price into this design.
 */
export function useOpenTemplate() {
  const router = useRouter();
  const { setQuote } = useEditor();
  return (templateId: string, categoryId: string, categoryName: string) => {
    setQuote({ category: categoryName, categoryId, pages: "", qty: "", price: "" });
    router.push(`/editor?designId=${encodeURIComponent(templateId)}`);
  };
}

/** One template in a grid: its picture with its name underneath. */
export function TemplateCard({ template, onSelect }: { template: TemplateSummary; onSelect: () => void }) {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative cursor-pointer transition-all duration-300 flex flex-col hover:-translate-y-1 text-left"
    >
      <div
        // Bookmarks are so tall and narrow that filling the column would make them enormous.
        style={previewRatio(template) < 0.5 ? { height: 420 } : { aspectRatio: previewRatio(template) }}
        className="w-full flex items-center justify-center relative"
      >
        {template.thumbnailUrl && !imageFailed ? (
          <Image
            src={normalizeUploadUrl(template.thumbnailUrl)}
            alt={template.title}
            fill
            sizes="(min-width: 1024px) 20vw, (min-width: 768px) 25vw, 50vw"
            className="object-contain drop-shadow-md transition-all duration-300 group-hover:drop-shadow-xl"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="text-slate-400 font-bold uppercase tracking-widest text-xs">No Preview</div>
        )}
      </div>
      <div className="pt-4 flex-1 flex flex-col justify-between w-full">
        <h3 className="font-black text-slate-800 text-sm group-hover:text-[#1C75BC] transition-colors uppercase leading-tight break-words">
          {template.title}
        </h3>
      </div>
    </button>
  );
}
