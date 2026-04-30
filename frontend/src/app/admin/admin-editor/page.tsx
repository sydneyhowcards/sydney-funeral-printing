"use client";

import { Canvas, CanvasHandle } from "@/components/admin-editor/Canvas";
import { LayersPanel } from "@/components/admin-editor/LayersPanel";
import { PropertiesPanel } from "@/components/admin-editor/PropertiesPanel";
import { ToolPalette } from "@/components/admin-editor/ToolPalette";
import { TopMenuBar } from "@/components/admin-editor/TopMenuBar";
import { useState, useRef } from "react";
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

export default function Page() {
  const router = useRouter();
  const [activeCanvas, setActiveCanvas] = useState<fabric.Canvas | null>(null);
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [bleed, setBleed] = useState(0);
  const [showBleedGuides, setShowBleedGuides] = useState(true);
  const canvasRef = useRef<CanvasHandle>(null);

  const handleSave = () => {
    setIsSaveDialogOpen(true);
  };

  const handleConfirmSave = () => {
    setIsSaveDialogOpen(false);
    router.back();
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#E8F1F8] text-slate-800 overflow-hidden">
      <TopMenuBar 
        onSave={handleSave} 
        onExport={() => canvasRef.current?.handleExport()}
        onImport={() => canvasRef.current?.triggerImport()}
        onDownloadPDF={() => canvasRef.current?.handleDownloadPDF()}
      />
      <SaveSuccessDialog 
        open={isSaveDialogOpen} 
        onClose={handleConfirmSave} 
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
        />

        {/* Right Panels */}
        <div className="w-64 bg-white border-l border-[#D1E1EF] flex flex-col pt-2 shadow-inner">
          <PropertiesPanel 
            canvas={activeCanvas} 
            bleed={bleed}
            onBleedChange={setBleed}
            showBleedGuides={showBleedGuides}
            onShowBleedGuidesChange={setShowBleedGuides}
          />
          <LayersPanel canvas={activeCanvas} />
        </div>
      </div>
    </div>
  );
}

function SaveSuccessDialog({ 
  open, 
  onClose 
}: { 
  open: boolean; 
  onClose: () => void 
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="flex flex-col items-center gap-4 text-center">
          <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center">
            <IconCircleCheckFilled className="w-8 h-8 text-green-500" />
          </div>
          <div>
            <DialogTitle className="text-xl">Template Saved</DialogTitle>
            <DialogDescription className="text-slate-500 mt-2">
              Your changes have been successfully saved to the system. 
              You can now return to the template management list.
            </DialogDescription>
          </div>
        </DialogHeader>
        <DialogFooter className="sm:justify-center">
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
