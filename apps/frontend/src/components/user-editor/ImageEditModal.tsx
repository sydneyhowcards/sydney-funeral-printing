"use client";

import { useState, useEffect, useRef } from "react";
import {
  Upload,
  RotateCw,
  Trash2,
  X,
  Sun,
  Contrast as ContrastIcon,
  Droplets,
  RotateCcw,
  Camera,
  Crop,
  Ghost,
} from "lucide-react";
import type { ImageElement } from "../user-editor/typs";
import { useDraggable } from "@/hooks/use-draggable";
import { useEditor } from "@/context/EditorContext";
import { ImageCropModal } from "./ImageCropModal";
import { getAuthToken } from "@/lib/auth-token";
import { BASE_COLORS } from "@/lib/colors";
import { normalizeUploadUrl } from "@/lib/image-url";
import { uploadMedia } from "@/lib/media-client";
import { ColorPaletteModal } from "./ColorPaletteModal";

interface ImageEditModalProps {
  image: ImageElement;
  position: { x: number; y: number; width: number; height: number };
  onUpdate: (image: ImageElement) => void;
  onSave?: (image: ImageElement) => void;
  onCancel?: () => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  onRequestReplace?: () => void;
  /** Keep a cropped photo at the size it had on the card. */
  keepFrame?: boolean;
}

export function ImageEditModal({
  image,
  position,
  onUpdate,
  onSave,
  onCancel,
  onDelete,
  onClose,
  onRequestReplace,
  keepFrame = false,
}: ImageEditModalProps) {
  const initialImageRef = useRef<ImageElement>({ ...image });
  const [ghosting, setGhosting] = useState(image.ghosting ?? 100);
  const [brightness, setBrightness] = useState(image.brightness ?? 100);
  const [contrast, setContrast] = useState(image.contrast ?? 100);
  const [saturation, setSaturation] = useState(image.saturation ?? 100);
  const [isCropping, setIsCropping] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [showColorPlate, setShowColorPlate] = useState(false);
  const [customColors, setCustomColors] = useState<string[]>([]);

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
    typeof window !== "undefined" ? (window.innerWidth - 850) / 2 : 50;
  const initialY =
    typeof window !== "undefined" ? (window.innerHeight - 600) / 2 : 100;

  const { position: modalPos, onPointerDown, onPointerMove, onPointerUp } = useDraggable(
    initialX,
    initialY,
    "sfp-image-panel",
  );


  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const checkMobile = () => setIsMobile(window.innerWidth < 768);
      checkMobile();
      window.addEventListener('resize', checkMobile);
      return () => window.removeEventListener('resize', checkMobile);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const stored = localStorage.getItem("customColors");
        if (stored) setCustomColors(JSON.parse(stored));
      } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleCustomColorAdd = (c: string) => {
    onUpdate({ ...image, borderColor: c });
    const upperC = c.toUpperCase();
    const isBaseColor = BASE_COLORS.some(base => base.toUpperCase() === upperC);
    const isCustomColor = customColors.some(custom => custom.toUpperCase() === upperC);
    
    if (!isBaseColor && !isCustomColor) {
      const newColors = [...customColors, upperC].slice(-16); // keep up to 16 custom colors
      setCustomColors(newColors);
      localStorage.setItem("customColors", JSON.stringify(newColors));
    }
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

  const handleRotate = () => {
    onUpdate({
      ...image,
      rotation: ((image.rotation || 0) + 90) % 360,
    });
  };

  const handleReset = () => {
    setGhosting(100);
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    onUpdate({
      ...image,
      ghosting: 100,
      opacity: 1,
      brightness: 100,
      contrast: 100,
      saturation: 100,
      rotation: 0,
    });
  };

  const updateFilter = (
    type: "ghosting" | "brightness" | "contrast" | "saturation",
    val: number,
  ) => {
    if (type === "ghosting") setGhosting(val);
    if (type === "brightness") setBrightness(val);
    if (type === "contrast") setContrast(val);
    if (type === "saturation") setSaturation(val);
    onUpdate({
      ...image,
      [type]: val,
      ...(type === "ghosting" ? { opacity: val / 100 } : {}),
    });
  };

  return (
    <div
      className={`fixed bg-white rounded-xl shadow-2xl border border-slate-200 flex flex-col z-[1000] transition-shadow duration-200 ${
        isMobile 
          ? "inset-4 w-auto h-auto max-w-none max-h-none" 
          : "w-[850px] max-w-[95vw] max-h-[90vh]"
      } overflow-hidden`}
      data-drag-panel="sfp-image-panel"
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
          <Camera className="w-4 h-4" />
          <h3 className="text-sm font-semibold">Edit Image</h3>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 hover:bg-slate-200 rounded text-slate-500"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 border-b border-slate-200 bg-slate-50">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          <button 
            onClick={onRequestReplace}
            className="h-10 px-3 border border-slate-300 rounded bg-white hover:bg-slate-100 flex items-center justify-center gap-2 text-sm text-slate-700 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Replace
          </button>

          <button
            onClick={handleRotate}
            className="h-10 px-3 border border-slate-300 rounded bg-white hover:bg-slate-100 flex items-center justify-center gap-2 text-sm text-slate-700"
          >
            <RotateCw className="w-4 h-4" />
            Rotate 90°
          </button>

          <button
            onClick={() => setIsCropping(true)}
            className="h-10 px-3 border border-slate-300 rounded bg-white hover:bg-slate-100 flex items-center justify-center gap-2 text-sm text-slate-700"
          >
            <Crop className="w-4 h-4" />
            Crop
          </button>

          <button
            onClick={handleReset}
            className="h-10 px-3 border border-slate-300 rounded bg-white hover:bg-slate-100 flex items-center justify-center gap-2 text-sm text-slate-700"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>

          <button
            onClick={() => onDelete(image.id)}
            className="h-10 px-3 border border-rose-300 text-rose-600 rounded bg-white hover:bg-rose-50 flex items-center justify-center gap-2 text-sm"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        </div>
      </div>

      <div className="p-4 grid grid-cols-1 md:grid-cols-[1fr_320px] gap-4 overflow-y-auto">
        <div 
          className="border border-slate-300 rounded min-h-[200px] md:min-h-75 flex items-center justify-center p-4"
          style={{
            backgroundImage: `linear-gradient(45deg, #e2e8f0 25%, transparent 25%), 
                              linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), 
                              linear-gradient(45deg, transparent 75%, #e2e8f0 75%), 
                              linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)`,
            backgroundSize: '16px 16px',
            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
            backgroundColor: '#f8fafc',
          }}
        >
          <div
            className="relative flex items-center justify-center"
            style={{
              transform: `rotate(${image.rotation || 0}deg)`,
              borderRadius: image.isOval ? '50%' : '0',
              border: image.borderWidth ? `${image.borderWidth}px solid ${image.borderColor || '#000000'}` : 'none',
              overflow: 'hidden',
              boxSizing: 'border-box',
              background: ghosting < 100 ? '#ffffff' : undefined, // ghosting fades to white
            }}
          >
            <img
              src={normalizeUploadUrl(image.url)}
              crossOrigin="anonymous"
              alt="Preview"
              className="max-h-90 max-w-full object-contain"
              style={{
                opacity: ghosting / 100,
                filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`,
                display: 'block',
              }}
            />
          </div>
        </div>

        <div className="space-y-4 border border-slate-300 rounded bg-white p-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm text-slate-700">
              <span className="flex items-center gap-1.5 font-medium">
                <Ghost className="w-4 h-4 text-indigo-500" /> Ghosting Back
              </span>
              <span className="font-semibold text-indigo-600">{ghosting}%</span>
            </div>
            <input
              type="range"
              min="5"
              max="100"
              step="1"
              value={ghosting}
              onChange={(e) =>
                updateFilter("ghosting", Number(e.target.value))
              }
              className="w-full accent-indigo-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 font-medium">
              <span>Faint</span>
              <span>Full strength</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm text-slate-700">
              <span className="flex items-center gap-1.5">
                <Sun className="w-4 h-4 text-amber-500" /> Brightness
              </span>
              <span className="font-medium">{brightness}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="200"
              value={brightness}
              onChange={(e) =>
                updateFilter("brightness", Number(e.target.value))
              }
              className="w-full accent-sky-500"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm text-slate-700">
              <span className="flex items-center gap-1.5">
                <ContrastIcon className="w-4 h-4 text-sky-500" /> Contrast
              </span>
              <span className="font-medium">{contrast}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="200"
              value={contrast}
              onChange={(e) => updateFilter("contrast", Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm text-slate-700">
              <span className="flex items-center gap-1.5">
                <Droplets className="w-4 h-4 text-fuchsia-500" /> Saturation
              </span>
              <span className="font-medium">{saturation}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="200"
              value={saturation}
              onChange={(e) =>
                updateFilter("saturation", Number(e.target.value))
              }
              className="w-full accent-sky-500"
            />
          </div>

          {/* Shape & Border */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Shape & Border</h4>
            
            <div className="flex items-center justify-between">
              <label className="text-sm text-slate-700 font-medium">Oval Shape</label>
              <button
                type="button"
                onClick={() => onUpdate({ ...image, isOval: !image.isOval })}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  image.isOval ? "bg-sky-500" : "bg-slate-300"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    image.isOval ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm text-slate-700">
                <span className="font-medium">Border Thickness</span>
                <span className="font-medium">{image.borderWidth || 0}px</span>
              </div>
              <input
                type="range"
                min="0"
                max="20"
                value={image.borderWidth || 0}
                onChange={(e) =>
                  onUpdate({ ...image, borderWidth: Number(e.target.value) })
                }
                className="w-full accent-sky-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm text-slate-700">
                <span className="font-medium">Border Color</span>
              </div>
              <div className="relative color-picker-container">
                <button
                  onClick={() => setShowColorPlate(!showColorPlate)}
                  className={`h-9 w-12 flex items-center justify-center border rounded bg-white cursor-pointer hover:bg-slate-50 transition-colors shadow-sm ${showColorPlate ? "border-sky-500 ring-2 ring-sky-100" : "border-slate-300"}`}
                  title="Change color"
                >
                  <div 
                    className="w-6 h-6 rounded-sm border border-slate-200 shadow-inner"
                    style={{ backgroundColor: image.borderColor || "#000000" }}
                  />
                </button>

                {showColorPlate && (
                  <div className="absolute bottom-full left-0 mb-2 z-[100] bg-white border border-slate-200 rounded-xl shadow-2xl p-3 animate-in fade-in slide-in-from-bottom-2 duration-200 min-w-[220px]">
                    <div className="flex items-center justify-between mb-2 px-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Select Color</span>
                      <button onClick={() => setShowColorPlate(false)} className="text-slate-400 hover:text-slate-600">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="grid grid-cols-8 gap-1.5 mb-3">
                      {[...BASE_COLORS, ...customColors].map((c) => (
                        <button
                          key={c}
                          onClick={() => {
                            onUpdate({ ...image, borderColor: c });
                            setShowColorPlate(false);
                          }}
                          className={`w-6 h-6 rounded-sm border transition-all hover:scale-110 ${(image.borderColor || "#000000") === c ? "border-black ring-1 ring-black/20" : c.toUpperCase() === '#FFFFFF' ? "border-slate-600" : "border-slate-100"}`}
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
                      className="w-full py-2 text-[10px] text-sky-600 font-bold hover:bg-sky-50 rounded-md border border-sky-100 flex items-center justify-center gap-2 transition-colors"
                    >
                      <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-red-500 via-green-500 to-blue-500" />
                      Custom Color
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
        <button
          onClick={() => {
            if (onCancel) {
              onCancel();
            } else {
              if (initialImageRef.current) {
                onUpdate(initialImageRef.current);
              }
              onClose();
            }
          }}
          className="h-10 min-w-30 px-4 border border-sky-500 text-sky-600 rounded font-semibold text-sm hover:bg-sky-50 cursor-pointer"
        >
          CANCEL
        </button>
        <button
          onClick={() => {
            if (onSave) {
              onSave(image);
            } else {
              onClose();
            }
          }}
          className="h-10 min-w-30 px-4 bg-sky-500 text-white rounded font-semibold text-sm hover:bg-sky-600 cursor-pointer"
        >
          OK
        </button>
      </div>

      {isCropping && (
        <ImageCropModal
          imageSrc={image.url}
          onCropComplete={async (newSrc) => {
            let finalUrl = newSrc;
            // Without an account the crop stays in the design and is stored when they save or order.
            // Trying to upload it would send them to the login page and lose their work.
            if (newSrc.startsWith("data:image/") && getAuthToken()) {
              try {
                const blob = await (await fetch(newSrc)).blob();
                const file = new File([blob], `cropped-${Date.now()}.jpg`, {
                  type: blob.type || "image/jpeg",
                });
                const uploaded = await uploadMedia(file);
                if (uploaded?.url) {
                  finalUrl = normalizeUploadUrl(uploaded.url);
                }
              } catch {
                // Keep data URL fallback if upload is unavailable (e.g. unauthenticated preview)
              }
            }
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
              // Customers: the cropped photo grows back to the size it had on the card.
              const scale = keepFrame
                ? Math.min(image.width / img.width, image.height / img.height)
                : Math.min(200 / img.width, 200 / img.height);
              onUpdate({
                ...image,
                url: finalUrl,
                photoCrop: undefined,
                width: img.width * scale,
                height: img.height * scale,
                ...(keepFrame && { scaleX: scale, scaleY: scale }),
              });
              setIsCropping(false);
            };
            img.onerror = () => {
              onUpdate({ ...image, url: finalUrl, photoCrop: undefined });
              setIsCropping(false);
            };
            img.src = finalUrl;
          }}
          onCancel={() => setIsCropping(false)}
        />
      )}

      <ColorPaletteModal
        isOpen={showPalette}
        onClose={() => setShowPalette(false)}
        onSelect={handleCustomColorAdd}
        currentColor={image.borderColor || "#000000"}
      />
    </div>
  );
}
