"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, Suspense } from "react";
import { useEditor } from "@/context/EditorContext";
import { useSearchParams } from "next/navigation";
import { loadTemplate, type TemplateDesign } from "@/lib/template-storage";

const InvitationEditor = dynamic(
  () => import("@/components/user-editor/InvitationEditor").then((mod) => mod.InvitationEditor),
  { ssr: false }
);

function EditorContent() {
  const { setCurrentStep, resetEditor } = useEditor();
  const searchParams = useSearchParams();
  const designId = searchParams.get("designId");
  const userDesignId = searchParams.get("userDesignId");

  const [template, setTemplate] = useState<TemplateDesign | null>(null);
  const [loadingTemplate, setLoadingTemplate] = useState(!!designId || !!userDesignId);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    resetEditor();
    setCurrentStep(2);
  }, [setCurrentStep, resetEditor]);

  // Load template design if designId is provided
  useEffect(() => {
    if (!designId && !userDesignId) {
      setLoadingTemplate(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        let data: any = null;
        
        if (userDesignId) {
          // Import here to avoid client-side compilation issues if not used
          const { getUserDesign } = await import("@/lib/user-designs-api");
          const userDesign = await getUserDesign(userDesignId);
          if (userDesign) {
            // Map user design to TemplateDesign format
            data = {
              title: userDesign.title,
              category: userDesign.category,
              categoryId: userDesign.categoryId,
              pages: userDesign.pages.map((p: any, i: number) => ({ 
                ...p, 
                id: p.id || p._id || (i + 1) 
              })),
              canvasSize: userDesign.canvasSize,
              bleed: userDesign.bleed,
              finalSize: userDesign.finalSize,
              isUserDesign: true
            };
          }
        } else if (designId) {
          data = await loadTemplate(designId);
        }
        
        if (cancelled) return;

        if (!data) {
          setLoadError(`Design not found. It may have been deleted or the link is invalid.`);
          setLoadingTemplate(false);
          return;
        }

        // Basic validation
        if (!data.pages || !Array.isArray(data.pages) || data.pages.length === 0) {
          setLoadError("Design data is invalid or corrupted.");
          setLoadingTemplate(false);
          return;
        }

        setTemplate(data as TemplateDesign);
        setLoadingTemplate(false);
      } catch (err) {
        if (cancelled) return;
        console.error("Error loading design:", err);
        setLoadError("Failed to load design. Please try again.");
        setLoadingTemplate(false);
      }
    };

    load();

    return () => { cancelled = true; };
  }, [designId]);

  // Loading state
  if (loadingTemplate) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#E8F1F8]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-3 border-[#1C75BC] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">
            Loading template…
          </p>
        </div>
      </div>
    );
  }

  // Error state
  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#E8F1F8]">
        <div className="bg-white rounded-xl shadow-lg border border-red-200 p-8 max-w-md text-center">
          <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-slate-800 mb-2">Template Not Found</h2>
          <p className="text-sm text-slate-500 mb-6">{loadError}</p>
          <a
            href="/editor"
            className="inline-block px-6 py-2.5 bg-[#1C75BC] hover:bg-[#165a8f] text-white text-sm font-bold rounded-lg transition-colors"
          >
            Open Empty Editor
          </a>
        </div>
      </div>
    );
  }

  const urlCategoryId = searchParams.get("categoryId");
  const urlCategoryName = searchParams.get("category");

  return (
    <div className="min-h-screen bg-gray-100">
      <InvitationEditor 
        template={template} 
        initialCategoryId={template?.categoryId || urlCategoryId || undefined} 
        initialCategory={template?.category || urlCategoryName || undefined} 
        designId={userDesignId || designId || undefined}
        isUserDesign={!!userDesignId}
      />
    </div>
  );
}

export default function EditorPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#E8F1F8]">
        <div className="w-10 h-10 border-3 border-[#1C75BC] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <EditorContent />
    </Suspense>
  );
}
