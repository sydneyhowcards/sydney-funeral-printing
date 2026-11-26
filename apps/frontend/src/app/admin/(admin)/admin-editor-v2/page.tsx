"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, Suspense, useMemo } from "react";
import { useEditor } from "@/context/EditorContext";
import { useSearchParams, useRouter } from "next/navigation";
import { loadTemplate, saveTemplate, buildTemplateDesign, type TemplateDesign } from "@/lib/template-storage";
import { getCategoryConfigAsync } from "@/lib/category-config";
import { getUserDesign, updateUserDesign } from "@/lib/user-designs-api";
import { uploadMedia } from "@/lib/media-client";
import { toast } from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { IconCircleCheckFilled } from "@tabler/icons-react";

function SaveSuccessDialog({ 
  open, 
  onClose,
  designId,
}: { 
  open: boolean; 
  onClose: () => void;
  designId: string | null;
}) {
  const editorUrl = designId
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/editor?designId=${designId}`
    : null;

  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    if (editorUrl) {
      navigator.clipboard.writeText(editorUrl).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader className="flex flex-col items-center gap-4 text-center">
          <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center">
            <IconCircleCheckFilled className="w-8 h-8 text-green-500" />
          </div>
          <div>
            <DialogTitle className="text-xl">Template Saved</DialogTitle>
            <DialogDescription className="text-slate-500 mt-2">
              Your template has been saved successfully. Users can now load
              this design in the editor.
            </DialogDescription>
          </div>
        </DialogHeader>

        {/* User Editor Link */}
        {editorUrl && (
          <div className="mt-2 space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              User Editor Link
            </label>
            <div className="flex flex-col gap-2">
              <textarea
                readOnly
                rows={2}
                className="w-full bg-slate-50 border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-700 font-mono select-all resize-none"
                value={editorUrl}
                onClick={(e) => (e.target as HTMLTextAreaElement).select()}
              />
              <button
                onClick={handleCopyLink}
                className="self-end px-4 py-2 bg-[#1C75BC] hover:bg-[#165a8f] text-white text-xs font-bold rounded-md transition-colors"
              >
                {copied ? "✓ Copied!" : "Copy Link"}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 italic">
              Share this link so users can edit the template.
            </p>
          </div>
        )}

        <DialogFooter className="sm:justify-center mt-2">
          <Button 
            type="button" 
            onClick={onClose}
            className="w-full sm:w-32 bg-[#1C75BC] hover:bg-[#165a8f] text-white font-bold"
          >
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const InvitationEditor = dynamic(
  () => import("@/components/user-editor/InvitationEditor").then((mod) => mod.InvitationEditor),
  { ssr: false }
);

function EditorContent() {
  const { setCurrentStep, resetEditor, bleed } = useEditor();
  const searchParams = useSearchParams();
  const router = useRouter();
  const designId = searchParams.get("designId");
  const userDesignId = searchParams.get("userDesignId");
  const initialCategory = searchParams.get("category") || "Booklets";

  const initialCategoryId = searchParams.get("categoryId") || undefined;

  const [template, setTemplate] = useState<TemplateDesign | null>(null);
  const [draftId] = useState(() => `template-${Date.now()}`);
  const currentDesignId = designId || draftId;
  const [loadingTemplate, setLoadingTemplate] = useState(!!(designId || userDesignId));
  const [loadError, setLoadError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [savedDesignId, setSavedDesignId] = useState<string | null>(null);

  useEffect(() => {
    resetEditor();
    // If we're loading a template, wait until it's loaded to set the step.
    if (!loadingTemplate) {
      setCurrentStep(2);
    }
  }, [setCurrentStep, loadingTemplate, resetEditor]);

  // Load template design if designId or userDesignId is provided
  useEffect(() => {
    if (!designId && !userDesignId) {
      const pagesParam = searchParams.get("pages");
      
      const initializePages = async () => {
        let width = 595.3;
        let height = 841.9;
        
        if (initialCategoryId) {
          const config = await getCategoryConfigAsync(initialCategoryId);
          if (config) {
            width = config.canvasWidth;
            height = config.canvasHeight;
          }
        }
        
        let numPages = 2; // Default fallback
        if (pagesParam) {
          const parsed = parseInt(pagesParam, 10);
          if (!isNaN(parsed) && parsed > 0) {
            numPages = parsed;
          }
        } else if (initialCategoryId) {
          const config = await getCategoryConfigAsync(initialCategoryId);
          if (config) {
            numPages = config.initialPageCount || config.minPages || 2;
          }
        }

        const fakePages = Array.from({ length: numPages }).map((_, i) => ({
          id: i + 1,
          name: `Page ${i + 1}`,
          width,
          height,
          elements: [],
          backgroundColor: "#ffffff",
        }));
        
        setTemplate({
          id: currentDesignId,
          title: "New Template",
          category: initialCategory,
          categoryId: initialCategoryId,
          isPublic: true,
          pages: fakePages,
          bleedMm: 5,
        } as unknown as TemplateDesign);
        setLoadingTemplate(false);
      };
      
      initializePages();
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        let data: TemplateDesign | null = null;
        
        if (userDesignId) {
          const userDesign = await getUserDesign(userDesignId);
          if (cancelled) return;
          
          if (userDesign) {
             let pages = userDesign.pages;
             if ((!pages || pages.length === 0) && typeof window !== "undefined") {
               const saved = localStorage.getItem("admin_editor_design");
               if (saved) {
                 try {
                   pages = JSON.parse(saved);
                 } catch (e) {
                   console.error("Failed to parse admin_editor_design from localStorage", e);
                 }
               }
             }

             const width = pages?.[0]?.width || 595.3;
             const height = pages?.[0]?.height || 841.9;
             const bleed = userDesign.bleed || 5;
             
             data = {
                 id: userDesignId,
                 title: userDesign.title || "User Design",
                 category: userDesign.category || "Uncategorized", 
                 canvasSize: { width, height },
                 bleed: bleed,
                 finalSize: { width: 0, height: 0 },
                 pages: (pages || []).map((p: any, i: number) => ({
                    ...p,
                    id: p.id || p._id || (i + 1),
                 })),
                 version: "1.0.0",
                 createdAt: Date.now(),
                 updatedAt: Date.now(),
                 isUserDesign: true,
             } as TemplateDesign;
          }
        } else if (designId) {
          data = await loadTemplate(designId);
        }
        
        if (cancelled) return;

        if (!data) {
          setLoadError(`Design "${designId || userDesignId}" not found. It may have been deleted or the link is invalid.`);
          setLoadingTemplate(false);
          return;
        }

        // Basic validation
        if (!data.pages || !Array.isArray(data.pages) || data.pages.length === 0) {
          setLoadError("Template data is invalid or corrupted. Please ask the admin to re-save.");
          setLoadingTemplate(false);
          return;
        }

        setTemplate(data);
        setLoadingTemplate(false);
      } catch (err) {
        if (cancelled) return;
        console.error("Error loading template:", err);
        setLoadError("Failed to load template. Please try again.");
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
            href="/admin/admin-editor-v2"
            className="inline-block px-6 py-2.5 bg-[#1C75BC] hover:bg-[#165a8f] text-white text-sm font-bold rounded-lg transition-colors"
          >
            Open Empty Editor
          </a>
        </div>
      </div>
    );
  }

  const handleAdminSave = async (title: string, description: string, category: string, isPublic: boolean, customDimensions?: { width: number; height: number }, pagesData?: any, thumbnailUrl?: string, saveAsNew = false) => {
    if (saving) return;
    setSaving(true);
    try {
      const normalizedPages = Array.isArray(pagesData) && customDimensions?.width && customDimensions?.height
        ? pagesData.map((p: any) => ({ ...p, width: customDimensions.width, height: customDimensions.height }))
        : pagesData;

      let resolvedThumbnailUrl = thumbnailUrl;
      if (userDesignId && resolvedThumbnailUrl?.startsWith("data:image/")) {
        try {
          const blob = await (await fetch(resolvedThumbnailUrl)).blob();
          const thumbFile = new File([blob], `order-design-thumb-${Date.now()}.png`, { type: blob.type || "image/png" });
          const uploaded = await uploadMedia(thumbFile, userDesignId);
          if (uploaded?.url) resolvedThumbnailUrl = uploaded.url;
        } catch (thumbErr) {
          console.warn("Could not upload thumbnail image:", thumbErr);
          resolvedThumbnailUrl = undefined;
        }
      }

      if (userDesignId) {
        await updateUserDesign(userDesignId, {
          title,
          category,
          pages: normalizedPages,
          bleed: bleed || 5,
          ...(resolvedThumbnailUrl ? { thumbnailUrl: resolvedThumbnailUrl } : {}),
        });
        toast.success("Order design saved successfully!");
        const editingOrderId = typeof window !== "undefined" ? localStorage.getItem("admin_editing_order_id") : null;
        if (editingOrderId) {
          localStorage.removeItem("admin_editing_order_id");
          localStorage.removeItem("admin_editing_order_number");
          localStorage.removeItem("admin_editing_design_id");
          localStorage.removeItem("admin_editor_design");
        }
        router.push("/admin/orders");
        return;
      }

      const designData = buildTemplateDesign({
        id: saveAsNew ? `template-${crypto.randomUUID()}` : currentDesignId,
        title,
        description,
        category,
        categoryId: template?.categoryId || initialCategoryId,
        isPublic,
        pages: normalizedPages,
        bleedMm: bleed ?? 5,
        thumbnailUrl: resolvedThumbnailUrl
      });

      await saveTemplate(designData);
      setSavedDesignId(designData.id);
      
      const destinationCategoryId = template?.categoryId || initialCategoryId;
      if (destinationCategoryId) {
        router.push(`/admin/add-design/${destinationCategoryId}`);
      } else {
        setShowSuccess(true);
      }
    } catch (err: any) {
      console.error("Failed to save template:", err);
      toast.error(`Failed to save template: ${err?.message || "Unknown error"}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-gray-100 relative">
      {saving && (
        <div className="absolute inset-0 z-[100] bg-white/80 flex items-center justify-center backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4 bg-white p-6 rounded-2xl shadow-xl border border-blue-100">
            <div className="w-10 h-10 border-3 border-[#1C75BC] border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-bold text-[#1C75BC] uppercase tracking-wider">
              Saving...
            </p>
          </div>
        </div>
      )}

      <InvitationEditor
        template={template || undefined}
        isAdminMode={true}
        onAdminSave={handleAdminSave}
        adminSaving={saving}
        initialCategory={initialCategory}
        initialCategoryId={initialCategoryId}
        designId={userDesignId || currentDesignId}
        isUserDesign={Boolean(userDesignId)}
      />
      
      <SaveSuccessDialog
        open={showSuccess}
        onClose={() => setShowSuccess(false)}
        designId={savedDesignId}
      />
    </div>
  );
}

export default function AdminEditorPage() {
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
