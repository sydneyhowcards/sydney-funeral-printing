"use client";

import { Canvas, CanvasHandle } from "@/components/admin-editor/Canvas";
import { LayersPanel } from "@/components/admin-editor/LayersPanel";
import { PropertiesPanel } from "@/components/admin-editor/PropertiesPanel";
import { ToolPalette } from "@/components/admin-editor/ToolPalette";
import { TopMenuBar } from "@/components/admin-editor/TopMenuBar";
import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { RequireAdminAuth } from "@/components/RequireAuth";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { IconCircleCheckFilled } from "@tabler/icons-react";
import * as fabric from "fabric";
import {
  buildTemplateDesign,
  saveTemplate,
  type TemplatePage,
} from "@/lib/template-storage";
import { getOrders, saveOrders } from "@/lib/orders-store";

export default function Page() {
  return (
    <RequireAdminAuth>
      <AdminEditorV1Content />
    </RequireAdminAuth>
  );
}

function AdminEditorV1Content() {
  const router = useRouter();
  const [activeCanvas, setActiveCanvas] = useState<fabric.Canvas | null>(null);
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [savedDesignId, setSavedDesignId] = useState<string | null>(null);
  const [bleed, setBleed] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("admin_editor_bleed");
      return saved ? Number(saved) : 5;
    }
    return 5;
  });
  const [showBleedGuides, setShowBleedGuides] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("admin_editor_show_bleed_guides");
      return saved ? saved === "true" : true;
    }
    return true;
  });
  const [unit, setUnit] = useState<'mm' | 'px' | 'pt'>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("admin_editor_unit");
      if (saved === 'mm' || saved === 'px' || saved === 'pt') return saved;
    }
    return 'mm';
  });
  const canvasRef = useRef<CanvasHandle>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("admin_editor_bleed", bleed.toString());
      localStorage.setItem("admin_editor_unit", unit);
      localStorage.setItem("admin_editor_show_bleed_guides", showBleedGuides.toString());
    }
  }, [bleed, unit, showBleedGuides]);

  const handleSave = useCallback(async () => {
    if (!canvasRef.current) return;

    // Gather page data from the Canvas component
    const pagesData = canvasRef.current.getPagesData();
    const projectMeta = canvasRef.current.getProjectMeta?.() ?? {
      title: "Untitled Template",
      category: "Invitation",
    };

    const pages: TemplatePage[] = pagesData.map((p: any) => ({
      id: p.id,
      name: p.name,
      width: p.width,
      height: p.height,
      backgroundImage: p.backgroundImage,
      hasContent: p.hasContent,
      canvasData: p.canvasData,
    }));

    // Check if we are editing an order design
    const editingOrderId = typeof window !== "undefined" ? localStorage.getItem("admin_editing_order_id") : null;
    const editingDesignId = typeof window !== "undefined" ? localStorage.getItem("admin_editing_design_id") : null;
    if (editingOrderId && editingDesignId) {
      try {
        const { updateUserDesign } = await import("@/lib/user-designs-api");
        await updateUserDesign(editingDesignId, {
          pages,
          bleed,
        });
        alert("Order design saved successfully!");
        localStorage.removeItem("admin_editing_order_id");
        localStorage.removeItem("admin_editing_design_id");
        localStorage.removeItem("admin_editor_design");
        router.push("/admin/orders");
        return;
      } catch (err) {
        console.error("Failed to save order design:", err);
        alert("Failed to save order design. Please try again.");
        return;
      }
    }

    const template = buildTemplateDesign({
      title: projectMeta.title,
      category: projectMeta.category,
      pages,
      bleedMm: bleed,
    });

    try {
      await saveTemplate(template);
      console.log('[Admin Save] Template saved with ID:', template.id, 'Key:', `admin-template-${template.id}`);
      setSavedDesignId(template.id);
      setIsSaveDialogOpen(true);
    } catch (err) {
      console.error("Failed to save template:", err);
      alert("Failed to save template. Please try again.");
    }
  }, [bleed, router]);

  const handleConfirmSave = () => {
    setIsSaveDialogOpen(false);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#E8F1F8] text-slate-800 overflow-hidden">
      <TopMenuBar 
        onSave={handleSave} 
        onExport={() => canvasRef.current?.handleExport()}
        onImport={() => canvasRef.current?.triggerImport()}
        onDownloadPDF={() => canvasRef.current?.handleDownloadPDF()}
        onClear={() => canvasRef.current?.handleClear()}
        unit={unit}
        onUnitChange={setUnit}
      />
      <SaveSuccessDialog 
        open={isSaveDialogOpen} 
        onClose={handleConfirmSave}
        designId={savedDesignId}
      />
      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar with Tabs */}
        <div className="w-80 bg-white border-r border-[#D1E1EF] flex flex-col shadow-inner">
          <PropertiesPanel 
            canvas={activeCanvas} 
            bleed={bleed}
            onBleedChange={setBleed}
            showBleedGuides={showBleedGuides}
            onShowBleedGuidesChange={setShowBleedGuides}
            unit={unit}
          />
        </div>

        {/* Canvas Area */}
        <Canvas 
          ref={canvasRef} 
          onCanvasActive={setActiveCanvas} 
          bleed={bleed}
          showBleedGuides={showBleedGuides}
          unit={unit}
          onBleedChange={setBleed}
        />
      </div>
    </div>
  );
}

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
