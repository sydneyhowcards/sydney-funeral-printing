"use client";

import { Canvas, CanvasHandle } from "@/components/admin-editor/Canvas";
import { LayersPanel } from "@/components/admin-editor/LayersPanel";
import { PropertiesPanel } from "@/components/admin-editor/PropertiesPanel";
import { ToolPalette } from "@/components/admin-editor/ToolPalette";
import { TopMenuBar } from "@/components/admin-editor/TopMenuBar";
import { useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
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

export default function Page() {
  const router = useRouter();
  const [activeCanvas, setActiveCanvas] = useState<fabric.Canvas | null>(null);
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [savedDesignId, setSavedDesignId] = useState<string | null>(null);
  const [bleed, setBleed] = useState(0);
  const [showBleedGuides, setShowBleedGuides] = useState(true);
  const [unit, setUnit] = useState<'mm' | 'px' | 'pt'>('mm');
  const canvasRef = useRef<CanvasHandle>(null);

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
  }, [bleed]);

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
        {/* Left Tool Palette */}
        <ToolPalette canvas={activeCanvas} />

        {/* Canvas Area */}
        <Canvas 
          ref={canvasRef} 
          onCanvasActive={setActiveCanvas} 
          bleed={bleed}
          showBleedGuides={showBleedGuides}
          unit={unit}
          onBleedChange={setBleed}
        />

        {/* Right Panels */}
        <div className="w-64 bg-white border-l border-[#D1E1EF] flex flex-col pt-2 shadow-inner">
          <PropertiesPanel 
            canvas={activeCanvas} 
            bleed={bleed}
            onBleedChange={setBleed}
            showBleedGuides={showBleedGuides}
            onShowBleedGuidesChange={setShowBleedGuides}
            unit={unit}
          />
          {/* <LayersPanel canvas={activeCanvas} /> */}
        </div>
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
