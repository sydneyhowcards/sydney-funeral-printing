"use client";

import React, { useState, useEffect } from "react";
import * as fabric from "fabric";
import { 
  Plus as PlusIcon, 
  Minus as MinusIcon, 
  Bold, 
  Italic, 
  Underline, 
  Type, 
  AlignLeft, 
  AlignCenter, 
  AlignRight,
  Search,
  Image as ImageIcon,
  Trash2,
  Settings2,
  Layers as LayersIcon,
  MousePointer2,
} from "lucide-react";
import { LayersPanel } from "./LayersPanel";
import { ToolPalette } from "./ToolPalette";

import {
  BUILTIN_FONTS,
  FONT_CATEGORIES,
  FontCategory,
  FontDefinition,
  combineFonts,
  loadFontPreviews,
} from '@/lib/fonts';
import {
  getCustomFonts,
  addCustomFont,
  deleteCustomFont,
} from '@/lib/custom-fonts-api';
import { ensureFontLoaded } from '@/lib/font-loader';

interface PropertiesPanelProps {
  canvas: fabric.Canvas | null;
  bleed: number;
  onBleedChange: (val: number) => void;
  showBleedGuides: boolean;
  onShowBleedGuidesChange: (val: boolean) => void;
  unit: 'mm' | 'px' | 'pt';
}

export function PropertiesPanel({ 
  canvas, 
  bleed, 
  onBleedChange, 
  showBleedGuides, 
  onShowBleedGuidesChange,
  unit
}: PropertiesPanelProps) {
  const [selectedObject, setSelectedObject] = useState<fabric.Object | null>(null);
  const [props, setProps] = useState({
    width: 0,
    height: 0,
    left: 0,
    top: 0,
    fill: "#ffffff",
    stroke: "#000000",
    strokeWidth: 0,
    opacity: 100,
    text: "",
    fontSize: 20,
    textAlign: "left",
    fontFamily: "Arial",
    fontWeight: "normal",
    fontStyle: "normal",
    underline: false,
    linethrough: false,
    lineHeight: 1.16,
    charSpacing: 0,
    shadowBlur: 0,
    shadowColor: "rgba(0,0,0,0.3)",
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    projectTitle: "Untitled Template",
    projectCategory: "Invitation",
    isPattern: false,
    patternZoom: 1,
    patternOffsetX: 0,
    patternOffsetY: 0,
  });

  const [activeTab, setActiveTab] = useState<"design" | "layers" | "tools">("design");

  useEffect(() => {
    let isMounted = true;
    getCustomFonts().then((custom) => {
      if (!isMounted) return;
      const combined = combineFonts(BUILTIN_FONTS, custom);
      setAvailableFonts(combined);
      loadFontPreviews(combined);
    });
    loadFontPreviews(BUILTIN_FONTS);
    return () => {
      isMounted = false;
    };
  }, []);

  const getUnitFactors = (u: 'mm' | 'px' | 'pt') => {
    switch (u) {
      case 'mm': return { label: 'mm', factor: 25.4 / 72 };
      case 'px': return { label: 'px', factor: 1 };
      case 'pt': return { label: 'pt', factor: 1 };
      default: return { label: 'mm', factor: 25.4 / 72 };
    }
  };

  const { label: unitLabel, factor: toUserFactor } = getUnitFactors(unit);
  const fromUserFactor = 1 / toUserFactor;

  const toUser = (val: number) => val * toUserFactor;
  const fromUser = (val: number) => val * fromUserFactor;

  const refreshPattern = React.useCallback((obj: fabric.Object) => {
    if (obj.fill instanceof fabric.Pattern && obj.fill.source) {
      const pattern = obj.fill as fabric.Pattern;
      const imgSource = pattern.source as HTMLImageElement;
      
      const iw = imgSource.width || (imgSource as any).naturalWidth;
      const ih = imgSource.height || (imgSource as any).naturalHeight;
      
      if (!iw || !ih) return;

      const sw = obj.width!;
      const sh = obj.height!;
      const sx = Math.abs(obj.scaleX || 1);
      const sy = Math.abs(obj.scaleY || 1);
      
      // Final dimensions on canvas
      const finalW = sw * sx;
      const finalH = sh * sy;
      
      // Scale needed to cover final dimensions
      const coverScale = Math.max(finalW / iw, finalH / ih);
      
      // Pattern scale compensates for object scale to prevent stretching
      const pZoom = (obj as any).patternZoom || 1;
      const psx = (coverScale * pZoom) / sx;
      const psy = (coverScale * pZoom) / sy;
      
      // Translation to center (in base object coordinates)
      const pOffX = (obj as any).patternOffsetX || 0;
      const pOffY = (obj as any).patternOffsetY || 0;
      const tx = ((sw - (iw * psx)) / 2) + pOffX;
      const ty = ((sh - (ih * psy)) / 2) + pOffY;
      
      pattern.patternTransform = [psx, 0, 0, psy, tx, ty];
      if (canvas) canvas.requestRenderAll();
    }
  }, [canvas]);

  useEffect(() => {
    if (!canvas) return;

    const updateProps = (e?: any) => {
      const activeObj = canvas.getActiveObject();
      setSelectedObject(activeObj || null);

      if (activeObj) {
        // If it's a pattern, refresh its transform to prevent stretching
        if (e && (e.transform || e.target)) {
          refreshPattern(activeObj);
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const activeObjAny = activeObj as any;
        setProps(prev => ({
          ...prev,
          width: Math.round(activeObj.width! * activeObj.scaleX!),
          height: Math.round(activeObj.height! * activeObj.scaleY!),
          left: Math.round(activeObj.left!),
          top: Math.round(activeObj.top!),
          fill: (activeObj.fill as string) || "#ffffff",
          stroke: (activeObj.stroke as string) || "#000000",
          strokeWidth: activeObj.strokeWidth || 0,
          opacity: (activeObj.opacity || 1) * 100,
          text: activeObjAny.text || "",
          fontSize: activeObjAny.fontSize || 20,
          textAlign: activeObjAny.textAlign || "left",
          fontFamily: activeObjAny.fontFamily || "Arial",
          fontWeight: activeObjAny.fontWeight || "normal",
          fontStyle: activeObjAny.fontStyle || "normal",
          underline: activeObjAny.underline || false,
          linethrough: activeObjAny.linethrough || false,
          lineHeight: activeObjAny.lineHeight || 1.16,
          charSpacing: activeObjAny.charSpacing || 0,
          shadowBlur: activeObjAny.shadow?.blur || 0,
          shadowColor: activeObjAny.shadow?.color || "rgba(0,0,0,0.3)",
          shadowOffsetX: activeObjAny.shadow?.offsetX || 0,
          shadowOffsetY: activeObjAny.shadow?.offsetY || 0,
          isPattern: activeObj.fill instanceof fabric.Pattern,
          patternZoom: activeObjAny.patternZoom || 1,
          patternOffsetX: activeObjAny.patternOffsetX || 0,
          patternOffsetY: activeObjAny.patternOffsetY || 0,
        }));
      }
    };

    canvas.on("selection:created", updateProps);
    canvas.on("selection:updated", updateProps);
    canvas.on("selection:cleared", updateProps);
    canvas.on("object:modified", updateProps);
    canvas.on("object:scaling", updateProps);

    return () => {
      canvas.off("selection:created", updateProps);
      canvas.off("selection:updated", updateProps);
      canvas.off("selection:cleared", updateProps);
      canvas.off("object:modified", updateProps);
      canvas.off("object:scaling", updateProps);
    };
  }, [canvas]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updateProperty = (key: string, value: any) => {
    if (key.startsWith("project")) {
        setProps(prev => ({ ...prev, [key]: value }));
        return;
    }

    if (!selectedObject || !canvas) return;

    let finalValue = value;
    if (key === "width") {
      if (selectedObject.type === "textbox") {
        finalValue = value;
        selectedObject.set("scaleX", 1);
      } else {
        selectedObject.set("scaleX", value / selectedObject.width!);
        finalValue = undefined;
      }
    } else if (key === "height") {
      if (selectedObject.type === "textbox") {
        finalValue = value;
        selectedObject.set("scaleY", 1);
      } else {
        selectedObject.set("scaleY", value / selectedObject.height!);
        finalValue = undefined;
      }
    } else if (key === "opacity") {
      finalValue = value / 100;
    } else if (key.startsWith("shadow")) {
      const s = (selectedObject.shadow as fabric.Shadow) || new fabric.Shadow({ color: "rgba(0,0,0,0.3)", blur: 0, offsetX: 0, offsetY: 0 });
      if (key === "shadowBlur") s.blur = value;
      if (key === "shadowColor") s.color = value;
      if (key === "shadowOffsetX") s.offsetX = value;
      if (key === "shadowOffsetY") s.offsetY = value;
      selectedObject.set("shadow", s);
      finalValue = undefined;
    }

    if (finalValue !== undefined) {
      selectedObject.set(key as any, finalValue);
      if (key === "width" || key === "height" || key === "scaleX" || key === "scaleY" || key.startsWith("pattern")) {
        refreshPattern(selectedObject);
      }
      if (key === "fill" && typeof value === "string") {
        setProps(prev => ({ ...prev, isPattern: false, patternZoom: 1, patternOffsetX: 0, patternOffsetY: 0 }));
        selectedObject.set({ patternZoom: 1, patternOffsetX: 0, patternOffsetY: 0 });
      }
    }
    
    selectedObject.setCoords();
    canvas.requestRenderAll();
    setProps((prev) => ({ ...prev, [key]: value }));
  };

  const alignObject = (type: "left" | "center" | "right" | "top" | "middle" | "bottom") => {
    if (!canvas || !selectedObject) return;

    const activeObjects = canvas.getActiveObjects();
    const isMulti = activeObjects.length > 1;
    const canvasWidth = canvas.width!;
    const canvasHeight = canvas.height!;

    canvas.discardActiveObject();

    activeObjects.forEach((obj) => {
      const bound = obj.getBoundingRect();
      
      switch (type) {
        case "left":
          obj.set("left", obj.left! - bound.left);
          break;
        case "center":
          obj.set("left", (canvasWidth - bound.width) / 2 + (obj.left! - bound.left));
          break;
        case "right":
          obj.set("left", (canvasWidth - bound.width) + (obj.left! - bound.left));
          break;
        case "top":
          obj.set("top", obj.top! - bound.top);
          break;
        case "middle":
          obj.set("top", (canvasHeight - bound.height) / 2 + (obj.top! - bound.top));
          break;
        case "bottom":
          obj.set("top", (canvasHeight - bound.height) + (obj.top! - bound.top));
          break;
      }
      obj.setCoords();
    });

    const selection = isMulti 
      ? new fabric.ActiveSelection(activeObjects, { canvas }) 
      : activeObjects[0];
    
    canvas.setActiveObject(selection);
    canvas.requestRenderAll();
    // Use setTimeout to ensure the selection is fully updated before triggering props sync
    setTimeout(() => {
      // @ts-ignore
      canvas.fire("object:modified", { target: selection });
    }, 10);
  };

  const handleImageFill = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedObject || !canvas) return;

    const reader = new FileReader();
    reader.onload = async (f) => {
      const data = f.target?.result as string;
      
      // Create pattern from image with "cover" and "center" logic
      fabric.FabricImage.fromURL(data).then((img) => {
        const iw = img.width!;
        const ih = img.height!;
        
        // We use base width/height so the pattern scales with the object
        const sw = selectedObject.width!;
        const sh = selectedObject.height!;

        const rw = sw / iw;
        const rh = sh / ih;
        const scale = Math.max(rw, rh);

        // Calculate translation to center the scaled image within the base shape
        const tx = (sw - iw * scale) / 2;
        const ty = (sh - ih * scale) / 2;

        const pattern = new fabric.Pattern({
          source: img.getElement() as HTMLImageElement,
          repeat: 'no-repeat',
          patternTransform: [scale, 0, 0, scale, tx, ty]
        });

        selectedObject.set("fill", pattern);
        setProps(prev => ({ ...prev, isPattern: true }));
        canvas.requestRenderAll();
        canvas.fire("object:modified");
      });
    };
    reader.readAsDataURL(file);
    // Reset input
    e.target.value = "";
  };

  const [fontSearch, setFontSearch] = useState("");
  const [fontFilter, setFontFilter] = useState("all");
  const [isLoadingFont, setIsLoadingFont] = useState(false);
  const [availableFonts, setAvailableFonts] = useState<FontDefinition[]>(BUILTIN_FONTS);
  const [newFontCategory, setNewFontCategory] = useState<"script" | "serif" | "sans" | "display" | "mono">("script");
  const [isAddingFont, setIsAddingFont] = useState(false);
  const [fontMessage, setFontMessage] = useState<string | null>(null);

  const handleFontChange = async (font: string) => {
    updateProperty("fontFamily", font);
    setIsLoadingFont(true);
    try {
      await ensureFontLoaded(font);
      if (canvas) canvas.requestRenderAll();
    } catch (e) {
      console.error("Font failed to load", e);
    } finally {
      setIsLoadingFont(false);
    }
  };

  const handleSaveFontToLibrary = async () => {
    if (!fontSearch.trim()) return;
    const trimmed = fontSearch.trim();
    setIsAddingFont(true);
    setFontMessage(null);
    try {
      await ensureFontLoaded(trimmed);
      const added = await addCustomFont(trimmed, newFontCategory);
      const updated = combineFonts(availableFonts, [added]);
      setAvailableFonts(updated);
      loadFontPreviews(updated);
      handleFontChange(trimmed);
      setFontSearch("");
      setFontMessage(`Font "${trimmed}" added to library!`);
      setTimeout(() => setFontMessage(null), 4000);
    } catch (err: any) {
      setFontMessage(err.message || "Failed to add font");
      setTimeout(() => setFontMessage(null), 4000);
    } finally {
      setIsAddingFont(false);
    }
  };

  const handleDeleteFontFromLibrary = async (fontDef: FontDefinition, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!fontDef.id && !fontDef.name) return;
    try {
      await deleteCustomFont(fontDef.id || fontDef.name);
      setAvailableFonts((prev) => prev.filter((f) => f.name.toLowerCase() !== fontDef.name.toLowerCase()));
      setFontMessage(`Font "${fontDef.name}" removed from library`);
      setTimeout(() => setFontMessage(null), 3000);
    } catch (err: any) {
      setFontMessage(err.message || "Could not remove font");
      setTimeout(() => setFontMessage(null), 3000);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white">
      {/* Tabs Header */}
      <div className="flex border-b border-[#D1E1EF] bg-slate-50/50">
        <button
          onClick={() => setActiveTab("design")}
          className={`flex-1 flex flex-col items-center py-2 gap-1 transition-all border-b-2 ${
            activeTab === "design" 
              ? "border-[#1C75BC] text-[#1C75BC] bg-white" 
              : "border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100/50"
          }`}
        >
          <Settings2 className="w-4 h-4" />
          <span className="text-[9px] font-bold uppercase tracking-widest">Design</span>
        </button>
        <button
          onClick={() => setActiveTab("layers")}
          className={`flex-1 flex flex-col items-center py-2 gap-1 transition-all border-b-2 ${
            activeTab === "layers" 
              ? "border-[#1C75BC] text-[#1C75BC] bg-white" 
              : "border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100/50"
          }`}
        >
          <LayersIcon className="w-4 h-4" />
          <span className="text-[9px] font-bold uppercase tracking-widest">Layers</span>
        </button>
        <button
          onClick={() => setActiveTab("tools")}
          className={`flex-1 flex flex-col items-center py-2 gap-1 transition-all border-b-2 ${
            activeTab === "tools" 
              ? "border-[#1C75BC] text-[#1C75BC] bg-white" 
              : "border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100/50"
          }`}
        >
          <MousePointer2 className="w-4 h-4" />
          <span className="text-[9px] font-bold uppercase tracking-widest">Tools</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-6 scrollbar-thin scrollbar-thumb-slate-200">
        {activeTab === "layers" && (
          <div className="-mx-4 -my-4 h-full">
            <LayersPanel canvas={canvas} />
          </div>
        )}

        {activeTab === "tools" && (
          <div className="-mx-4 -my-4 h-full bg-slate-50/30">
            <ToolPalette canvas={canvas} />
          </div>
        )}

        {activeTab === "design" && (
          <>
            {/* Project Info */}
      <div className="pb-4 border-b border-slate-100">
        <h4 className="text-[10px] font-bold mb-3 text-slate-400 uppercase tracking-widest text-center">Admin Controls</h4>
        <div className="space-y-4">
          <div>
            <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase tracking-tight">Template Title</label>
            <input
              type="text"
              className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-2 py-1.5 text-xs text-slate-800 focus:ring-1 focus:ring-[#1C75BC] outline-none transition-all"
              value={props.projectTitle}
              onChange={(e) => updateProperty("projectTitle", e.target.value)}
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase tracking-tight">Category</label>
            <select
              className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-2 py-1.5 text-xs text-slate-800 focus:ring-1 focus:ring-[#1C75BC] outline-none transition-all appearance-none cursor-pointer"
              value={props.projectCategory}
              onChange={(e) => updateProperty("projectCategory", e.target.value)}
            >
                <option value="Invitation">Invitation</option>
                <option value="Wedding">Wedding</option>
                <option value="Birthday">Birthday</option>
                <option value="Corporate">Corporate</option>
            </select>
          </div>
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-tight">Bleed System</label>
              <div className="flex items-center gap-2">
                <span className="text-[9px] text-slate-400 font-bold uppercase">Guides</span>
                <button 
                  onClick={() => onShowBleedGuidesChange(!showBleedGuides)}
                  className={`w-8 h-4 rounded-full relative transition-colors ${showBleedGuides ? 'bg-[#1C75BC]' : 'bg-slate-200'}`}
                >
                  <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-transform ${showBleedGuides ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1">
                <button 
                  onClick={() => onBleedChange(Math.max(0, bleed - 1))}
                  className="w-8 h-8 flex items-center justify-center bg-slate-50 border border-[#D1E1EF] rounded hover:bg-slate-100 text-slate-600 active:bg-slate-200 transition-all"
                >
                  <PlusIcon className="w-3 h-3 rotate-45" />
                </button>
                <div className="flex-1 relative">
                  <input
                    type="number"
                    step="0.1"
                    className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-3 h-8 text-xs font-bold text-slate-800 outline-none focus:border-[#1C75BC] transition-all"
                    value={bleed}
                    onChange={(e) => onBleedChange(parseFloat(e.target.value) || 0)}
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-slate-400 font-bold uppercase">mm</span>
                </div>
                <button 
                  onClick={() => onBleedChange(bleed + 1)}
                  className="w-8 h-8 flex items-center justify-center bg-slate-50 border border-[#D1E1EF] rounded hover:bg-slate-100 text-slate-600 active:bg-slate-200 transition-all"
                >
                  <PlusIcon className="w-3 h-3" />
                </button>
              </div>
              <p className="text-[9px] text-slate-400 font-medium italic leading-tight">
                Recommended: 3mm to 5mm for professional printing.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Alignment Tools */}
      {selectedObject && (
        <div className="pb-4 border-b border-slate-100">
          <h4 className="text-[10px] font-bold mb-3 text-slate-400 uppercase tracking-widest">Alignment</h4>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => alignObject("left")}
              className="flex flex-col items-center justify-center p-2 bg-slate-50 border border-[#D1E1EF] rounded hover:bg-[#E8F1F8] hover:border-[#1C75BC] transition-all group"
              title="Align Left"
            >
              <div className="w-4 h-4 border-l-2 border-slate-400 group-hover:border-[#1C75BC] relative">
                <div className="absolute top-1 left-1 w-2 h-2 bg-slate-300 group-hover:bg-[#1C75BC]/30" />
              </div>
              <span className="text-[8px] mt-1 font-bold text-slate-500 uppercase">Left</span>
            </button>
            <button
              onClick={() => alignObject("center")}
              className="flex flex-col items-center justify-center p-2 bg-slate-50 border border-[#D1E1EF] rounded hover:bg-[#E8F1F8] hover:border-[#1C75BC] transition-all group"
              title="Align Horizontal Center"
            >
              <div className="w-4 h-4 border-x border-slate-400 group-hover:border-[#1C75BC] flex items-center justify-center">
                <div className="w-2 h-2 bg-slate-300 group-hover:bg-[#1C75BC]/30" />
              </div>
              <span className="text-[8px] mt-1 font-bold text-slate-500 uppercase">Center</span>
            </button>
            <button
              onClick={() => alignObject("right")}
              className="flex flex-col items-center justify-center p-2 bg-slate-50 border border-[#D1E1EF] rounded hover:bg-[#E8F1F8] hover:border-[#1C75BC] transition-all group"
              title="Align Right"
            >
              <div className="w-4 h-4 border-r-2 border-slate-400 group-hover:border-[#1C75BC] relative">
                <div className="absolute top-1 right-1 w-2 h-2 bg-slate-300 group-hover:bg-[#1C75BC]/30" />
              </div>
              <span className="text-[8px] mt-1 font-bold text-slate-500 uppercase">Right</span>
            </button>
            <button
              onClick={() => alignObject("top")}
              className="flex flex-col items-center justify-center p-2 bg-slate-50 border border-[#D1E1EF] rounded hover:bg-[#E8F1F8] hover:border-[#1C75BC] transition-all group"
              title="Align Top"
            >
              <div className="w-4 h-4 border-t-2 border-slate-400 group-hover:border-[#1C75BC] relative">
                <div className="absolute top-1 left-1 w-2 h-2 bg-slate-300 group-hover:bg-[#1C75BC]/30" />
              </div>
              <span className="text-[8px] mt-1 font-bold text-slate-500 uppercase">Top</span>
            </button>
            <button
              onClick={() => alignObject("middle")}
              className="flex flex-col items-center justify-center p-2 bg-slate-50 border border-[#D1E1EF] rounded hover:bg-[#E8F1F8] hover:border-[#1C75BC] transition-all group"
              title="Align Vertical Center"
            >
              <div className="w-4 h-4 border-y border-slate-400 group-hover:border-[#1C75BC] flex items-center justify-center">
                <div className="w-2 h-2 bg-slate-300 group-hover:bg-[#1C75BC]/30" />
              </div>
              <span className="text-[8px] mt-1 font-bold text-slate-500 uppercase">Middle</span>
            </button>
            <button
              onClick={() => alignObject("bottom")}
              className="flex flex-col items-center justify-center p-2 bg-slate-50 border border-[#D1E1EF] rounded hover:bg-[#E8F1F8] hover:border-[#1C75BC] transition-all group"
              title="Align Bottom"
            >
              <div className="w-4 h-4 border-b-2 border-slate-400 group-hover:border-[#1C75BC] relative">
                <div className="absolute bottom-1 left-1 w-2 h-2 bg-slate-300 group-hover:bg-[#1C75BC]/30" />
              </div>
              <span className="text-[8px] mt-1 font-bold text-slate-500 uppercase">Bottom</span>
            </button>
          </div>
        </div>
      )}

      {!selectedObject ? (
        <div className="flex flex-col items-center justify-center py-10 text-center opacity-40">
          <Type className="w-10 h-10 mb-3 text-slate-300" />
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-loose">
            Select an element<br/>to edit properties
          </p>
        </div>
      ) : (
        <>
          {/* Dimensions */}
          <div>
            <h4 className="text-[10px] font-bold mb-3 text-slate-400 uppercase tracking-widest">Dimensions ({unitLabel})</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase tracking-tight">X Position</label>
                <input
                  type="number"
                  step="0.1"
                   className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-2 py-1 text-xs text-slate-800 focus:ring-1 focus:ring-[#1C75BC] outline-none transition-all"
                  value={parseFloat(toUser(props.left).toFixed(2))}
                  onChange={(e) => updateProperty("left", fromUser(parseFloat(e.target.value)))}
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase tracking-tight">Y Position</label>
                <input
                  type="number"
                  step="0.1"
                   className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-2 py-1 text-xs text-slate-800 focus:ring-1 focus:ring-[#1C75BC] outline-none transition-all"
                  value={parseFloat(toUser(props.top).toFixed(2))}
                  onChange={(e) => updateProperty("top", fromUser(parseFloat(e.target.value)))}
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase tracking-tight">Width</label>
                <input
                  type="number"
                  step="0.1"
                   className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-2 py-1 text-xs text-slate-800 focus:ring-1 focus:ring-[#1C75BC] outline-none transition-all"
                  value={parseFloat(toUser(props.width).toFixed(2))}
                  onChange={(e) => updateProperty("width", fromUser(parseFloat(e.target.value)))}
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase tracking-tight">Height</label>
                <input
                  type="number"
                  step="0.1"
                   className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-2 py-1 text-xs text-slate-800 focus:ring-1 focus:ring-[#1C75BC] outline-none transition-all"
                  value={parseFloat(toUser(props.height).toFixed(2))}
                  onChange={(e) => updateProperty("height", fromUser(parseFloat(e.target.value)))}
                />
              </div>
            </div>
          </div>

          {/* Style */}
          <div>
            <h4 className="text-[10px] font-bold mb-3 text-slate-400 uppercase tracking-widest">Character Style</h4>
            <div className="space-y-4">
              {/* Opacity */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[10px] text-slate-500 font-bold">Opacity</label>
                  <span className="text-[10px] text-slate-800 font-bold">{Math.round(props.opacity)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  className="w-full accent-[#1C75BC]"
                  value={props.opacity}
                  onChange={(e) => updateProperty("opacity", parseInt(e.target.value))}
                />
              </div>

              {/* Colors */}
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="text-[10px] text-slate-500 block mb-1 font-bold">Fill</label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="color"
                      className="w-6 h-6 rounded cursor-pointer border-none p-0 bg-transparent disabled:opacity-30"
                      value={typeof props.fill === 'string' ? props.fill : "#ffffff"}
                      onChange={(e) => updateProperty("fill", e.target.value)}
                      disabled={props.isPattern}
                    />
                    <span className="text-[10px] font-mono text-slate-400">
                      {typeof props.fill === 'string' ? props.fill.toUpperCase() : "PATTERN"}
                    </span>
                  </div>
                </div>
                <div className="flex-1">
                  <label className="text-[10px] text-slate-500 block mb-1 font-bold">Stroke</label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="color"
                      className="w-6 h-6 rounded cursor-pointer border-none p-0 bg-transparent"
                      value={props.stroke}
                      onChange={(e) => updateProperty("stroke", e.target.value)}
                    />
                    <input
                      type="number"
                      className="w-12 bg-slate-50 border border-[#D1E1EF] rounded px-1 text-[10px] text-slate-800"
                      value={props.strokeWidth}
                      onChange={(e) => updateProperty("strokeWidth", parseInt(e.target.value))}
                    />
                  </div>
                </div>
              </div>

              {selectedObject.type === "textbox" && (
                <div className={`space-y-4 pt-2 border-t border-slate-100 mt-2 transition-opacity duration-300 ${isLoadingFont ? 'opacity-40 animate-pulse' : 'opacity-100'}`}>
                  {/* Text Content */}
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase tracking-tight">Text Content</label>
                    <textarea
                      className="w-full bg-white border border-[#D1E1EF] rounded px-3 py-2 text-xs text-slate-800 outline-none focus:ring-1 focus:ring-[#1C75BC] transition-all min-h-[60px] resize-none"
                      value={props.text}
                      onChange={(e) => updateProperty("text", e.target.value)}
                    />
                  </div>

                  {/* Font Size */}
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase tracking-tight">Font Size (pt)</label>
                    <div className="flex items-center gap-2">
                        <input
                            type="number"
                            className="flex-1 bg-white border border-[#D1E1EF] rounded px-3 py-1.5 text-xs text-slate-800 outline-none focus:ring-1 focus:ring-[#1C75BC] transition-all font-bold"
                            value={props.fontSize}
                            onChange={(e) => updateProperty("fontSize", parseInt(e.target.value) || 1)}
                        />
                        <div className="flex gap-1">
                            {[12, 16, 24, 32, 48, 64].map(size => (
                                <button
                                    key={size}
                                    onClick={() => updateProperty("fontSize", size)}
                                    className={`w-7 h-7 flex items-center justify-center rounded text-[10px] font-bold transition-all ${
                                        props.fontSize === size 
                                        ? "bg-[#1C75BC] text-white" 
                                        : "bg-slate-100 text-slate-400 hover:bg-slate-200"
                                    }`}
                                >
                                    {size}
                                </button>
                            ))}
                        </div>
                    </div>
                  </div>

                  {/* Font Family Picker */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-tight">Typography</label>
                        {isLoadingFont && <span className="text-[9px] font-bold text-amber-500 uppercase tracking-tighter">Preparing...</span>}
                    </div>
                    <div className="relative mb-2">
                        <input
                            type="text"
                            placeholder="Find any Google font..."
                            className="w-full bg-white border border-[#D1E1EF] rounded px-8 py-2 text-[10px] text-slate-800 outline-none focus:ring-1 focus:ring-[#1C75BC] transition-all font-bold uppercase tracking-tight"
                            value={fontSearch}
                            onChange={(e) => setFontSearch(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && fontSearch) {
                                    handleFontChange(fontSearch);
                                    setFontSearch("");
                                }
                            }}
                        />
                        <Search className="w-3 h-3 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>

                    <div className="flex gap-1 mb-2 overflow-x-auto pb-1 invisible-scrollbar">
                        {FONT_CATEGORIES.map(cat => (
                            <button
                                key={cat.id}
                                onClick={() => setFontFilter(cat.id)}
                                className={`px-2 py-1 rounded text-[9px] uppercase font-bold tracking-tighter whitespace-nowrap transition-all ${
                                    fontFilter === cat.id 
                                    ? "bg-[#1C75BC] text-white shadow-sm" 
                                    : "bg-slate-100 text-slate-400 hover:bg-slate-200"
                                }`}
                            >
                                {cat.label}
                            </button>
                        ))}
                    </div>

                    {fontMessage && (
                        <div className="mb-2 p-1.5 text-[11px] rounded bg-sky-50 border border-sky-200 text-sky-800 text-center font-medium animate-fade-in">
                            {fontMessage}
                        </div>
                    )}
                    
                    <div className="flex gap-1.5 flex-wrap max-h-48 overflow-y-auto p-1.5 bg-slate-50 rounded-lg border border-[#D1E1EF] custom-scrollbar">
                        {availableFonts
                            .filter(f => (fontFilter === 'all' || f.category === fontFilter) && f.name.toLowerCase().includes(fontSearch.toLowerCase().trim()))
                            .map(fontObj => (
                            <div
                                key={fontObj.name}
                                className="relative flex-grow flex"
                            >
                              <button
                                  type="button"
                                  onClick={() => handleFontChange(fontObj.name)}
                                  className={`w-full px-2.5 py-2 rounded text-[11px] whitespace-nowrap transition-all border text-center ${
                                      props.fontFamily === fontObj.name 
                                      ? "bg-[#1C75BC] border-[#1C75BC] text-white shadow-md font-bold scale-[1.02] z-10" 
                                      : "bg-white border-slate-200 text-slate-700 hover:border-[#1C75BC] hover:bg-slate-100"
                                  }`}
                                  style={{ fontFamily: fontObj.name }}
                              >
                                  {fontObj.name}
                              </button>
                              {fontObj.isCustom && (
                                <button
                                  type="button"
                                  title="Remove from custom fonts"
                                  onClick={(e) => handleDeleteFontFromLibrary(fontObj, e)}
                                  className="absolute right-1 top-1/2 -translate-y-1/2 text-slate-300 hover:text-red-500 p-0.5 text-xs font-bold leading-none rounded"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                        ))}
                        {fontSearch && !availableFonts.find(f => f.name.toLowerCase() === fontSearch.toLowerCase().trim()) && (
                             <div className="w-full flex flex-col gap-1.5 p-2 bg-emerald-50/70 border border-emerald-200 rounded-lg">
                                <span className="text-[10px] text-emerald-800 font-bold uppercase tracking-tight">Add "{fontSearch}" to Library:</span>
                                <div className="flex gap-1">
                                  <select
                                    value={newFontCategory}
                                    onChange={(e) => setNewFontCategory(e.target.value as any)}
                                    className="text-[10px] bg-white border border-emerald-300 rounded px-1.5 py-1 text-slate-700 outline-none"
                                  >
                                    <option value="script">Script</option>
                                    <option value="serif">Serif</option>
                                    <option value="sans">Sans</option>
                                    <option value="display">Display</option>
                                    <option value="mono">Mono</option>
                                  </select>
                                  <button
                                      type="button"
                                      disabled={isAddingFont}
                                      onClick={handleSaveFontToLibrary}
                                      className="px-2.5 py-1.5 rounded text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex-1 uppercase transition-all shadow-sm disabled:opacity-50"
                                  >
                                      {isAddingFont ? "Adding..." : "+ Add to Font Library"}
                                  </button>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { handleFontChange(fontSearch); setFontSearch(""); }}
                                    className="text-[10px] text-slate-500 hover:text-slate-700 underline text-center"
                                >
                                    Or just test on this object without saving
                                </button>
                             </div>
                        )}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button 
                      onClick={() => updateProperty("fontWeight", props.fontWeight === "bold" ? "normal" : "bold")}
                      className={`flex-1 p-2 rounded border ${props.fontWeight === "bold" ? "bg-[#1C75BC] border-[#1C75BC] text-white shadow-sm" : "bg-white border-[#D1E1EF] text-slate-600 hover:bg-slate-50"} transition-all`}
                    >
                      <Bold className="w-4 h-4 mx-auto" />
                    </button>
                    <button 
                      onClick={() => updateProperty("fontStyle", props.fontStyle === "italic" ? "normal" : "italic")}
                      className={`flex-1 p-2 rounded border ${props.fontStyle === "italic" ? "bg-[#1C75BC] border-[#1C75BC] text-white shadow-sm" : "bg-white border-[#D1E1EF] text-slate-600 hover:bg-slate-50"} transition-all`}
                    >
                      <Italic className="w-4 h-4 mx-auto" />
                    </button>
                    <button 
                      onClick={() => updateProperty("underline", !props.underline)}
                      className={`flex-1 p-2 rounded border ${props.underline ? "bg-[#1C75BC] border-[#1C75BC] text-white shadow-sm" : "bg-white border-[#D1E1EF] text-slate-600 hover:bg-slate-50"} transition-all`}
                    >
                      <Underline className="w-4 h-4 mx-auto" />
                    </button>
                  </div>

                  <div className="flex gap-1 bg-slate-50 p-1 rounded-lg border border-[#D1E1EF]">
                    <button onClick={() => updateProperty("textAlign", "left")} className={`flex-1 p-1 rounded ${props.textAlign === "left" ? "bg-white shadow-sm text-[#1C75BC]" : "text-slate-400"}`}><AlignLeft className="w-4 h-4 mx-auto" /></button>
                    <button onClick={() => updateProperty("textAlign", "center")} className={`flex-1 p-1 rounded ${props.textAlign === "center" ? "bg-white shadow-sm text-[#1C75BC]" : "text-slate-400"}`}><AlignCenter className="w-4 h-4 mx-auto" /></button>
                    <button onClick={() => updateProperty("textAlign", "right")} className={`flex-1 p-1 rounded ${props.textAlign === "right" ? "bg-white shadow-sm text-[#1C75BC]" : "text-slate-400"}`}><AlignRight className="w-4 h-4 mx-auto" /></button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1 font-bold">Line Height</label>
                      <input
                        type="number"
                        step="0.1"
                        className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-2 py-1 text-xs text-slate-800"
                        value={props.lineHeight}
                        onChange={(e) => updateProperty("lineHeight", parseFloat(e.target.value))}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1 font-bold">Spacing ({unitLabel})</label>
                      <div className="relative">
                        <input
                          type="number"
                          className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-2 py-1 text-xs text-slate-800 pr-6"
                          value={parseFloat(toUser(props.charSpacing).toFixed(2))}
                          onChange={(e) => updateProperty("charSpacing", fromUser(parseFloat(e.target.value)))}
                        />
                        <span className="text-[8px] text-slate-400 absolute right-1.5 top-1/2 -translate-y-1/2 uppercase font-bold">{unitLabel}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Image Fill (for shapes) */}
          {(selectedObject.type === "rect" || selectedObject.type === "circle" || selectedObject.type === "triangle" || selectedObject.type === "ellipse") && (
            <div>
              <h4 className="text-[10px] font-bold mb-3 text-slate-400 uppercase tracking-widest">Image Fill</h4>
              <div className="bg-slate-50 border border-[#D1E1EF] rounded-lg p-3">
                {props.isPattern ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded bg-white border border-slate-200 flex items-center justify-center overflow-hidden">
                        <ImageIcon className="w-4 h-4 text-[#1C75BC]" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-600 uppercase">Pattern Active</span>
                    </div>
                    <button 
                      onClick={() => updateProperty("fill", "#ffffff")}
                      className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded transition-colors"
                      title="Clear Image Fill"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center py-4 border-2 border-dashed border-slate-200 rounded-lg hover:border-[#1C75BC] hover:bg-white cursor-pointer transition-all group">
                    <ImageIcon className="w-6 h-6 mb-2 text-slate-300 group-hover:text-[#1C75BC]" />
                    <span className="text-[10px] font-bold text-slate-400 group-hover:text-[#1C75BC] uppercase tracking-wider">Add Image Fill</span>
                    <input 
                      type="file" 
                      className="hidden" 
                      accept="image/*"
                      onChange={handleImageFill}
                    />
                  </label>
                )}
              </div>

              {props.isPattern && (
                <div className="mt-4 space-y-4 px-1">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[10px] text-slate-500 font-bold uppercase">Image Zoom</label>
                      <span className="text-[10px] text-slate-800 font-bold">{Math.round(props.patternZoom * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="5"
                      step="0.01"
                      className="w-full accent-[#1C75BC]"
                      value={props.patternZoom}
                      onChange={(e) => updateProperty("patternZoom", parseFloat(e.target.value))}
                    />
                  </div>
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] text-slate-500 font-bold uppercase">X Position ({unitLabel})</label>
                        <span className="text-[10px] text-slate-800 font-bold">{toUser(props.patternOffsetX).toFixed(1)} {unitLabel}</span>
                      </div>
                      <input
                        type="range"
                        min={fromUser(-200)}
                        max={fromUser(200)}
                        step={fromUser(0.5)}
                        className="w-full accent-[#1C75BC]"
                        value={toUser(props.patternOffsetX)}
                        onChange={(e) => updateProperty("patternOffsetX", fromUser(parseFloat(e.target.value)))}
                      />
                    </div>
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] text-slate-500 font-bold uppercase">Y Position ({unitLabel})</label>
                        <span className="text-[10px] text-slate-800 font-bold">{toUser(props.patternOffsetY).toFixed(1)} {unitLabel}</span>
                      </div>
                      <input
                        type="range"
                        min={fromUser(-200)}
                        max={fromUser(200)}
                        step={fromUser(0.5)}
                        className="w-full accent-[#1C75BC]"
                        value={toUser(props.patternOffsetY)}
                        onChange={(e) => updateProperty("patternOffsetY", fromUser(parseFloat(e.target.value)))}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
          
          {/* Shadow */}
          <div>
            <h4 className="text-[10px] font-bold mb-3 text-slate-400 uppercase tracking-widest">Global Shadow</h4>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                   <label className="text-[10px] text-slate-500 block mb-1 font-bold">Blur ({unitLabel})</label>
                   <input
                    type="number"
                    step="0.1"
                    className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-2 py-1 text-xs text-slate-800"
                    value={parseFloat(toUser(props.shadowBlur).toFixed(1))}
                    onChange={(e) => updateProperty("shadowBlur", fromUser(parseFloat(e.target.value)))}
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1 font-bold">Color</label>
                  <input
                    type="color"
                    className="w-full h-7 bg-transparent rounded cursor-pointer border-none p-0"
                    value={props.shadowColor}
                    onChange={(e) => updateProperty("shadowColor", e.target.value)}
                  />
                </div>
                <div>
                   <label className="text-[10px] text-slate-500 block mb-1 font-bold">X Off ({unitLabel})</label>
                   <input
                    type="number"
                    step="0.1"
                    className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-2 py-1 text-xs text-slate-800"
                    value={parseFloat(toUser(props.shadowOffsetX).toFixed(1))}
                    onChange={(e) => updateProperty("shadowOffsetX", fromUser(parseFloat(e.target.value)))}
                  />
                </div>
                <div>
                   <label className="text-[10px] text-slate-500 block mb-1 font-bold">Y Off ({unitLabel})</label>
                   <input
                    type="number"
                    step="0.1"
                    className="w-full bg-slate-50 border border-[#D1E1EF] rounded px-2 py-1 text-xs text-slate-800"
                    value={parseFloat(toUser(props.shadowOffsetY).toFixed(1))}
                    onChange={(e) => updateProperty("shadowOffsetY", fromUser(parseFloat(e.target.value)))}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}
      </>
    )}
      </div>
    </div>
  );
}
