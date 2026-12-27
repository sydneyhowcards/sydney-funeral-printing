"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, Suspense } from "react";
import { useEditor } from "@/context/EditorContext";
import { useSearchParams, useRouter } from "next/navigation";
import { loadTemplate, type TemplateDesign } from "@/lib/template-storage";
import { preloadDesignFonts } from "@/lib/font-loader";
import { FileText, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PdfPreviewModal } from "@/components/ui/PdfPreviewModal";
import { RequireCustomerAuth } from "@/components/RequireAuth";

const InvitationEditor = dynamic(
  () => import("@/components/user-editor/InvitationEditor").then((mod) => mod.InvitationEditor),
  { ssr: false }
);

function EditorContent() {
  const router = useRouter();
  const { setCurrentStep, resetEditor } = useEditor();
  const searchParams = useSearchParams();
  const designId = searchParams.get("designId");
  const userDesignId = searchParams.get("userDesignId");

  const [template, setTemplate] = useState<TemplateDesign | null>(null);
  const [loadingTemplate, setLoadingTemplate] = useState(!!designId || !!userDesignId);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pdfDesignInfo, setPdfDesignInfo] = useState<any | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  useEffect(() => {
    resetEditor();
    setCurrentStep(2);
  }, [setCurrentStep, resetEditor]);

  // Load template design if designId is provided
  useEffect(() => {
    if (!designId && !userDesignId) {
      const timer = setTimeout(() => setLoadingTemplate(false), 0);
      return () => clearTimeout(timer);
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
            if (userDesign.isPdfUpload) {
              setPdfDesignInfo(userDesign);
              setLoadingTemplate(false);
              return;
            }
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

        // Pre-load all fonts used across template pages before releasing loading screen
        if (data.pages) {
          try {
            await preloadDesignFonts(data.pages);
          } catch (fontErr) {
            console.warn("Error preloading template fonts:", fontErr);
          }
        }

        if (cancelled) return;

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
  }, [designId, userDesignId]);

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

  // PDF Design (Non-Editable) Guard View
  if (pdfDesignInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#E8F1F8] p-4">
        <div className="bg-white rounded-[32px] shadow-2xl border border-slate-100 p-8 sm:p-10 max-w-lg w-full text-center space-y-6">
          <div className="w-16 h-16 rounded-3xl bg-red-50 text-red-600 flex items-center justify-center mx-auto border border-red-100">
            <FileText className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-wider bg-red-100 text-red-700 px-3 py-1 rounded-full border border-red-200">
              Print-Ready PDF Artwork
            </span>
            <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight pt-2">
              {pdfDesignInfo.title}
            </h2>
            <p className="text-sm text-slate-500 font-medium leading-relaxed max-w-sm mx-auto">
              This artwork was uploaded directly as a print-ready PDF and cannot be edited in the online canvas editor.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <Button
              onClick={() => setIsPreviewOpen(true)}
              className="w-full bg-[#1C75BC] hover:bg-[#165a8f] text-white font-bold py-6 rounded-2xl uppercase tracking-wider text-xs shadow-md"
            >
              <Eye className="w-4 h-4 mr-2" />
              Preview PDF Artwork
            </Button>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => router.push("/cart")}
                className="flex-1 border-[#1C75BC]/30 text-[#1C75BC] hover:bg-blue-50 font-bold rounded-2xl py-5 text-xs uppercase tracking-wider"
              >
                Go to Cart
              </Button>
              <Button
                variant="outline"
                onClick={() => router.push("/my-designs")}
                className="flex-1 border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-2xl py-5 text-xs uppercase tracking-wider"
              >
                My Designs
              </Button>
            </div>
          </div>
        </div>

        <PdfPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          pdfUrl={pdfDesignInfo.pdfUrl}
          title={pdfDesignInfo.title}
          category={pdfDesignInfo.category}
          pageCount={pdfDesignInfo.pageCount}
        />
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

/**
 * Anyone can design from a template or a blank page; they sign up inside the editor to save or order.
 * Reopening a saved design belongs to a customer, so that still needs them to be logged in.
 */
function EditorGate({ children }: { children: React.ReactNode }) {
  const isSavedDesign = !!useSearchParams().get("userDesignId");
  return isSavedDesign ? <RequireCustomerAuth>{children}</RequireCustomerAuth> : <>{children}</>;
}

export default function EditorPage() {
  return (
      <Suspense fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#E8F1F8]">
          <div className="w-10 h-10 border-3 border-[#1C75BC] border-t-transparent rounded-full animate-spin" />
        </div>
      }>
        <EditorGate>
          <EditorContent />
        </EditorGate>
      </Suspense>
  );
}
