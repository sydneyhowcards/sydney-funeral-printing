"use client";

import { useState, useEffect } from "react";
import {
  RotateCw,
  Trash2,
  X,
  RotateCcw,
  Palette,
  Square,
  Circle,
  Triangle as TriangleIcon,
  Upload,
  Image as ImageIcon,
} from "lucide-react";
import type { ShapeElement } from "../user-editor/typs";
import { useDraggable } from "@/hooks/use-draggable";
import { useEditor } from "@/context/EditorContext";
import { BASE_COLORS } from "@/lib/colors";
import { normalizeUploadUrl } from "@/lib/image-url";
import { uploadMedia } from "@/lib/media-client";
import { ColorPaletteModal } from "./ColorPaletteModal";

interface ShapeEditModalProps {
  shape: ShapeElement;
  position: { x: number; y: number; width: number; height: number };
  onUpdate: (shape: ShapeElement) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function ShapeEditModal({
  shape,
  position,
  onUpdate,
  onDelete,
  onClose,
}: ShapeEditModalProps) {
  const [fill, setFill] = useState(shape.fill || "#cccccc");
  const [isPattern, setIsPattern] = useState(shape.isPattern || false);
  const [patternSource, setPatternSource] = useState(shape.patternSource || "");
  const [patternZoom, setPatternZoom] = useState(shape.patternZoom || 1);
  const [patternOffsetX, setPatternOffsetX] = useState(shape.patternOffsetX || 0);
  const [patternOffsetY, setPatternOffsetY] = useState(shape.patternOffsetY || 0);
  const [showPalette, setShowPalette] = useState(false);
  const [showColorPlate, setShowColorPlate] = useState(false);
  const [customColors, setCustomColors] = useState<string[]>([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const stored = localStorage.getItem("customColors");
        if (stored) setCustomColors(JSON.parse(stored));
      } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const { unit } = useEditor();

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

  // Center the modal on the screen initially
  const initialX =
    typeof window !== "undefined" ? (window.innerWidth - 600) / 2 : 50;
  const initialY =
    typeof window !== "undefined" ? (window.innerHeight - 400) / 2 : 100;

  const { position: modalPos, onPointerDown, onPointerMove, onPointerUp } = useDraggable(
    initialX,
    initialY,
    "sfp-shape-panel",
  );

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleRotate = () => {
    onUpdate({
      ...shape,
      rotation: ((shape.rotation || 0) + 90) % 360,
    });
  };

  const handleReset = () => {
    setFill("#cccccc");
    onUpdate({
      ...shape,
      fill: "#cccccc",
      rotation: 0,
    });
  };

  const updateColor = (color: string) => {
    setFill(color);
    setIsPattern(false);
    onUpdate({ ...shape, fill: color, isPattern: false });
  };

  const handleCustomColorAdd = (c: string) => {
    updateColor(c);
    const upperC = c.toUpperCase();
    const isBaseColor = BASE_COLORS.some(base => base.toUpperCase() === upperC);
    const isCustomColor = customColors.some(custom => custom.toUpperCase() === upperC);
    
    if (!isBaseColor && !isCustomColor) {
      const newColors = [...customColors, upperC].slice(-16);
      setCustomColors(newColors);
      localStorage.setItem("customColors", JSON.stringify(newColors));
    }
  };

  const handleImageUpdate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadMedia(file)
      .then((uploaded) => {
        const url = normalizeUploadUrl(uploaded.url);
        setIsPattern(true);
        setPatternSource(url);
        onUpdate({
          ...shape,
          isPattern: true,
          patternSource: url,
          patternZoom,
          patternOffsetX,
          patternOffsetY,
        });
      })
      .catch(() => {
        const reader = new FileReader();
        reader.onload = (event) => {
          const url = event.target?.result as string;
          setIsPattern(true);
          setPatternSource(url);
          onUpdate({
            ...shape,
            isPattern: true,
            patternSource: url,
            patternZoom,
            patternOffsetX,
            patternOffsetY,
          });
        };
        reader.readAsDataURL(file);
      });
  };

  // Click outside to close color plate
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (showColorPlate && !target.closest(".color-picker-container")) {
        setShowColorPlate(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showColorPlate]);

  const clearImageFill = () => {
    setIsPattern(false);
    onUpdate({ ...shape, isPattern: false });
  };

  const updatePattern = (key: string, value: number) => {
    if (key === "patternZoom") setPatternZoom(value);
    if (key === "patternOffsetX") setPatternOffsetX(value);
    if (key === "patternOffsetY") setPatternOffsetY(value);
    onUpdate({ ...shape, [key]: value });
  };

  const renderShapeIcon = () => {
    if (shape.shapeType === "circle") return <Circle className="w-4 h-4" />;
    if (shape.shapeType === "triangle") return <TriangleIcon className="w-4 h-4" />;
    return <Square className="w-4 h-4" />;
  };

  const renderShapePreview = () => {
    const commonStyle: React.CSSProperties = {
      transform: `rotate(${shape.rotation || 0}deg)`,
      backgroundColor: shape.shapeType === "rect" && !isPattern ? fill : "transparent",
      backgroundImage: isPattern ? `url(${normalizeUploadUrl(patternSource)})` : "none",
      backgroundSize: isPattern ? `${patternZoom * 100}%` : "auto",
      backgroundPosition: isPattern ? `${50 + patternOffsetX}% ${50 + patternOffsetY}%` : "center",
      width: "120px",
      height: "120px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    };

    if (shape.shapeType === "circle") {
      return (
        <div
          style={{
            ...commonStyle,
            backgroundColor: !isPattern ? fill : "transparent",
            borderRadius: "50%",
          }}
        />
      );
    }
    
    if (shape.shapeType === "triangle") {
      return (
        <div
          style={{
            ...commonStyle,
            width: 0,
            height: 0,
            backgroundColor: "transparent",
            borderLeft: "60px solid transparent",
            borderRight: "60px solid transparent",
            borderBottom: `120px solid ${!isPattern ? fill : "black"}`, // Simplified preview for pattern in triangle
          }}
        />
      );
    }

    if (shape.shapeType === "polygon" || shape.shapeType === "path") {
      // Generic representation for complex shapes
      return (
        <div
          style={{
            ...commonStyle,
            backgroundColor: !isPattern ? fill : "transparent",
            clipPath: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)", // Example pentagon
          }}
        />
      );
    }

    // Default to rect
    return <div style={{ ...commonStyle, backgroundColor: !isPattern ? fill : "transparent" }} />;
  };

  return (
    <div
      className={`fixed bg-white rounded-xl shadow-2xl border border-slate-200 flex flex-col z-[1000] transition-shadow duration-200 ${
        isMobile 
          ? "inset-4 w-auto h-auto max-w-none max-h-none" 
          : "w-[600px] max-w-[95vw] max-h-[90vh]"
      } overflow-hidden`}
      data-drag-panel="sfp-shape-panel"
      style={!isMobile ? {
        left: `${modalPos.x}px`,
        top: `${modalPos.y}px`,
      } : {}}
    >
      {/* Header */}
      <div
        className={`px-4 py-3 flex items-center justify-between bg-slate-50 border-b border-slate-200 ${!isMobile ? "cursor-move" : ""}`}
        onPointerDown={!isMobile ? onPointerDown : undefined}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ touchAction: "none" }}
      >
        <div className="flex items-center gap-2 text-slate-700">
          {renderShapeIcon()}
          <h3 className="text-sm font-semibold capitalize">Edit {shape.shapeType || 'Shape'}</h3>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 hover:bg-slate-200 rounded text-slate-500"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 border-b border-slate-200 bg-slate-50 overflow-y-auto max-h-[200px] sm:max-h-none">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <label className="h-10 px-3 border border-slate-300 rounded bg-white hover:bg-slate-100 flex items-center justify-center gap-2 text-sm text-slate-700 cursor-pointer">
            <Upload className="w-4 h-4" />
            Image Fill
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpdate}
            />
          </label>

          <button
            onClick={handleRotate}
            className="h-10 px-3 border border-slate-300 rounded bg-white hover:bg-slate-100 flex items-center justify-center gap-2 text-sm text-slate-700"
          >
            <RotateCw className="w-4 h-4" />
            Rotate 90°
          </button>

          <button
            onClick={handleReset}
            className="h-10 px-3 border border-slate-300 rounded bg-white hover:bg-slate-100 flex items-center justify-center gap-2 text-sm text-slate-700"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>

          <button
            onClick={() => onDelete(shape.id)}
            className="h-10 px-3 border border-rose-300 text-rose-600 rounded bg-white hover:bg-rose-50 flex items-center justify-center gap-2 text-sm"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        </div>
      </div>

      <div className="p-4 grid grid-cols-1 lg:grid-cols-[1fr_200px] gap-4 overflow-visible">
        <div className="border border-slate-300 rounded bg-slate-50 min-h-40 flex items-center justify-center p-4">
          {renderShapePreview()}
        </div>

        <div className="space-y-4 border border-slate-300 rounded bg-white p-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm text-slate-700">
              <span className="flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-sky-500" /> Color Fill
              </span>
            </div>
            <div className="relative color-picker-container">
              <button
                onClick={() => setShowColorPlate(!showColorPlate)}
                className={`flex items-center gap-3 p-2 border rounded-xl transition-all w-full shadow-sm group bg-white ${showColorPlate ? "border-sky-500 ring-2 ring-sky-100" : "border-slate-200 hover:bg-slate-50"}`}
              >
                <div 
                  className="w-10 h-10 rounded-lg border border-slate-100 shadow-inner transition-transform group-hover:scale-105"
                  style={{ backgroundColor: fill }}
                />
                <div className="flex flex-col items-start">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Current Fill</span>
                  <span className="text-xs font-mono text-slate-600 uppercase">{fill}</span>
                </div>
              </button>

              {showColorPlate && (
                <div className="absolute top-full left-0 mt-2 z-[100] bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 animate-in fade-in slide-in-from-top-2 duration-200 w-full min-w-48">
                  <div className="flex items-center justify-between mb-3 px-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Select Color</span>
                    <button onClick={() => setShowColorPlate(false)} className="text-slate-400 hover:text-slate-600 p-1">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="grid grid-cols-8 gap-1.5 mb-3">
                    {[...BASE_COLORS, ...customColors].map((c) => (
                      <button
                        key={c}
                        onClick={() => updateColor(c)}
                        className={`w-full aspect-square rounded-sm transition-transform hover:scale-110 ${
                          c.toUpperCase() === "#FFFFFF" ? "border-2 border-slate-300" : "border border-slate-200"
                        } ${
                          fill.toUpperCase() === c.toUpperCase() ? "ring-2 ring-sky-500 ring-offset-2" : ""
                        }`}
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      setShowPalette(true);
                      setShowColorPlate(false);
                    }}
                    className="w-full py-2.5 text-[11px] text-sky-600 font-bold hover:bg-sky-50 rounded-xl border border-sky-100 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                  >
                    <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-red-500 via-green-500 to-blue-500 shadow-sm" />
                    Custom Color
                  </button>
                </div>
              )}
            </div>
          </div>

          {isPattern && (
            <>
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <div className="flex items-center justify-between text-sm text-slate-700">
                  <span className="flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-sky-500" /> Image Adjustments
                  </span>
                  <button onClick={clearImageFill} className="text-rose-500 hover:text-rose-700 text-xs">Clear Image</button>
                </div>
                
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Zoom</span>
                    <span>{Math.round(patternZoom * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="5"
                    step="0.01"
                    value={patternZoom}
                    onChange={(e) => updatePattern("patternZoom", Number(e.target.value))}
                    className="w-full accent-sky-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>X Position</span>
                  </div>
                  <input
                    type="range"
                    min="-200"
                    max="200"
                    value={patternOffsetX}
                    onChange={(e) => updatePattern("patternOffsetX", Number(e.target.value))}
                    className="w-full accent-sky-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Y Position</span>
                  </div>
                  <input
                    type="range"
                    min="-200"
                    max="200"
                    value={patternOffsetY}
                    onChange={(e) => updatePattern("patternOffsetY", Number(e.target.value))}
                    className="w-full accent-sky-500"
                  />
                </div>
              </div>
            </>
          )}

          {/* Dimensions */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Dimensions ({unitLabel})</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase">X Position</label>
                <input
                  type="number"
                  step="0.1"
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 outline-none focus:border-sky-500"
                  value={parseFloat(toUser(shape.left).toFixed(2))}
                  onChange={(e) => onUpdate({ ...shape, left: fromUser(parseFloat(e.target.value) || 0) })}
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase">Y Position</label>
                <input
                  type="number"
                  step="0.1"
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 outline-none focus:border-sky-500"
                  value={parseFloat(toUser(shape.top).toFixed(2))}
                  onChange={(e) => onUpdate({ ...shape, top: fromUser(parseFloat(e.target.value) || 0) })}
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase">Width</label>
                <input
                  type="number"
                  step="0.1"
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 outline-none focus:border-sky-500"
                  value={parseFloat(toUser(shape.width).toFixed(2))}
                  onChange={(e) => onUpdate({ ...shape, width: fromUser(parseFloat(e.target.value) || 0) })}
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block mb-1 font-bold uppercase">Height</label>
                <input
                  type="number"
                  step="0.1"
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 outline-none focus:border-sky-500"
                  value={parseFloat(toUser(shape.height).toFixed(2))}
                  onChange={(e) => onUpdate({ ...shape, height: fromUser(parseFloat(e.target.value) || 0) })}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
        <button
          onClick={onClose}
          className="h-10 min-w-30 px-4 border border-sky-500 text-sky-600 rounded font-semibold text-sm hover:bg-sky-50"
        >
          CANCEL
        </button>
        <button
          onClick={onClose}
          className="h-10 min-w-30 px-4 bg-sky-500 text-white rounded font-semibold text-sm hover:bg-sky-600"
        >
          OK
        </button>
      </div>

      <ColorPaletteModal
        isOpen={showPalette}
        onClose={() => setShowPalette(false)}
        onSelect={handleCustomColorAdd}
        currentColor={fill}
      />
    </div>
  );
}
