"use client";
import { textPreviewColor } from "@/lib/website-editor";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  X,
  Search,
  Type,
  ChevronDown,
  Plus,
  Trash2,
} from "lucide-react";
import type { TextElement } from "../user-editor/typs";
import { useDraggable } from "@/hooks/use-draggable";
import { toast } from "react-hot-toast"; import { useAuth } from "@/context/AuthContext"; import { useEditor } from "@/context/EditorContext";
import { BASE_COLORS } from "@/lib/colors";
import { ColorPaletteModal } from "./ColorPaletteModal";

import {
  BUILTIN_FONTS,
  FONT_CATEGORIES,
  FontCategory,
  FontDefinition,
  combineFonts,
  loadFontPreviews,
} from '@/lib/fonts';
import { getCustomFonts, addCustomFont, deleteCustomFont } from '@/lib/custom-fonts-api';
import { ensureFontLoaded } from '@/lib/font-loader';

interface TextEditModalProps {
  text: TextElement;
  position: { x: number; y: number; width: number; height: number };
  onUpdate: (text: TextElement) => void;
  onSave: (text: TextElement) => void;
  onCancel: () => void;
  isAdminMode?: boolean;
  onOpenFontManager?: () => void;
}

export function TextEditModal({
  text,
  position: basePosition,
  onUpdate,
  onSave,
  onCancel,
  isAdminMode = false,
  onOpenFontManager,
}: TextEditModalProps) {
  const [content, setContent] = useState(text.content);
  const [fontSize, setFontSize] = useState(text.fontSize || 16);
  const [fontFamily, setFontFamily] = useState(text.fontFamily);
  const [color, setColor] = useState(text.color);
  const [bold, setBold] = useState(text.bold);
  const [italic, setItalic] = useState(text.italic);
  const [underline, setUnderline] = useState(text.underline);
  const [align, setAlign] = useState(text.align || "left");
  const [lineHeight, setLineHeight] = useState(text.lineHeight || 1.16);
  const [charSpacing, setCharSpacing] = useState(
    (text as any).charSpacing || 0,
  );
  const [isLoadingFont, setIsLoadingFont] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [showColorPlate, setShowColorPlate] = useState(false);
  const [showFontDropdown, setShowFontDropdown] = useState(false);
  const [fontSearch, setFontSearch] = useState("");
  const [fontCategory, setFontCategory] = useState<FontCategory>("all");
  const [availableFonts, setAvailableFonts] = useState<FontDefinition[]>(BUILTIN_FONTS);
  const [newFontCategory, setNewFontCategory] = useState<"script" | "serif" | "sans" | "display" | "mono">("script");
  const [isAddingFont, setIsAddingFont] = useState(false); const { adminUser } = useAuth(); const canManageFonts = isAdminMode && (adminUser?.role === "SUPER_ADMIN" || adminUser?.role === "ADMIN");

  const [left, setLeft] = useState(text.left);
  const [top, setTop] = useState(text.top);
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

  const lastSentValues = useRef<any>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Center the modal on the screen initially
  const initialX =
    typeof window !== "undefined" ? (window.innerWidth - 900) / 2 : 50;
  const initialY =
    typeof window !== "undefined" ? (window.innerHeight - 650) / 2 : 100;

  const { position: modalPos, onPointerDown, onPointerMove, onPointerUp } = useDraggable(
    initialX,
    initialY,
    "sfp-text-panel",
  );

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const syncFonts = () => {
      getCustomFonts().then((custom) => {
        if (!isMounted) return;
        const combined = combineFonts(BUILTIN_FONTS, custom);
        setAvailableFonts(combined);
        loadFontPreviews(combined);
      });
    };
    syncFonts();
    loadFontPreviews(BUILTIN_FONTS);
    window.addEventListener("sfp-fonts-updated", syncFonts);
    return () => {
      isMounted = false;
      window.removeEventListener("sfp-fonts-updated", syncFonts);
    };
  }, []);

  const handleSaveCustomFont = async () => {
    const trimmed = fontSearch.trim();
    if (!trimmed) return;
    setIsAddingFont(true);
    try {
      await ensureFontLoaded(trimmed);
      const added = await addCustomFont(trimmed, newFontCategory);
      const updated = combineFonts(availableFonts, [added]);
      setAvailableFonts(updated);
      loadFontPreviews(updated);
      window.dispatchEvent(new Event("sfp-fonts-updated"));
      await handleFontChange(trimmed);
      setFontSearch("");
      setShowFontDropdown(false);
    } catch (err: any) {
      toast.error(err?.message || "Failed to add font to library");
    } finally {
      setIsAddingFont(false);
    }
  };

  const handleDeleteCustomFont = async (fontDef: FontDefinition, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!fontDef.id && !fontDef.name) return;
    try {
      await deleteCustomFont(fontDef.id || fontDef.name);
      setAvailableFonts((prev) =>
        prev.filter((f) => f.name.toLowerCase() !== fontDef.name.toLowerCase())
      );
      window.dispatchEvent(new Event("sfp-fonts-updated"));
    } catch (err: any) {
      toast.error(err?.message || "Could not remove font");
    }
  };

  useEffect(() => {
    if (fontFamily) {
      const timer = setTimeout(() => {
        setIsLoadingFont(true);
        ensureFontLoaded(fontFamily).finally(() => setIsLoadingFont(false));
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [fontFamily]);

  const handleFontChange = async (font: string) => {
    setFontFamily(font);
    setIsLoadingFont(true);
    try {
      await ensureFontLoaded(font);
    } finally {
      setIsLoadingFont(false);
    }
  };

  const filteredFonts = availableFonts.filter((f) => {
    const matchesCategory = fontCategory === "all" || f.category === fontCategory;
    const matchesSearch = !fontSearch || f.name.toLowerCase().includes(fontSearch.toLowerCase().trim());
    return matchesCategory && matchesSearch;
  });

  const triggerUpdate = useCallback(() => {
    const currentValues = {
      content,
      fontSize,
      fontFamily,
      color,
      bold,
      italic,
      underline,
      align,
      lineHeight,
      charSpacing,
      left,
      top,
    };

    if (
      lastSentValues.current &&
      JSON.stringify(lastSentValues.current) === JSON.stringify(currentValues)
    ) {
      return;
    }

    lastSentValues.current = currentValues;
    onUpdate({ ...text, ...currentValues });
  }, [
    onUpdate,
    text,
    content,
    fontSize,
    fontFamily,
    color,
    bold,
    italic,
    underline,
    align,
    lineHeight,
    charSpacing,
    left,
    top,
  ]);

  useEffect(() => {
    triggerUpdate();
  }, [triggerUpdate]);

  const handleSave = () => {
    onSave({
      ...text,
      content,
      fontSize,
      fontFamily,
      color,
      bold,
      italic,
      underline,
      align,
      lineHeight,
      charSpacing,
      left,
      top,
    });
  };

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onCancel]);

  const [customColors, setCustomColors] = useState<string[]>([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const stored = localStorage.getItem("customColors");
        if (stored) setCustomColors(JSON.parse(stored));
      } catch (e) {}
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleCustomColorAdd = (c: string) => {
    setColor(c);
    const upperC = c.toUpperCase();
    const isBaseColor = BASE_COLORS.some(base => base.toUpperCase() === upperC);
    const isCustomColor = customColors.some(custom => custom.toUpperCase() === upperC);
    
    if (!isBaseColor && !isCustomColor) {
      const newColors = [...customColors, upperC].slice(-16); // keep up to 16 custom colors
      setCustomColors(newColors);
      localStorage.setItem("customColors", JSON.stringify(newColors));
    }
  };

  // Click outside to close color plate and font dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (showColorPlate && !target.closest(".color-picker-container")) {
        setShowColorPlate(false);
      }
      if (showFontDropdown && !target.closest(".font-picker-container")) {
        setShowFontDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showColorPlate, showFontDropdown]);

  return (
    <div
      className={`fixed bg-white rounded-xl shadow-2xl border border-slate-200 flex flex-col z-[1000] transition-shadow duration-200 ${
        isMobile 
          ? "inset-4 w-auto h-auto max-w-none max-h-none" 
          : "w-[920px] max-w-[95vw] max-h-[90vh]"
      }`}
      data-drag-panel="sfp-text-panel"
      style={!isMobile ? {
        left: `${modalPos.x}px`,
        top: `${modalPos.y}px`,
      } : {}}
    >
      <div
        className={`px-4 py-3 flex items-center justify-between bg-slate-50 border-b border-slate-200 ${!isMobile ? "cursor-move" : ""}`}
        onPointerDown={!isMobile ? onPointerDown : undefined}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ touchAction: "none" }}
      >
        <div className="flex items-center gap-2 text-slate-700">
          <Type className="w-4 h-4" />
          <h3 className="text-sm font-semibold">Edit Text</h3>
        </div>
        <button
          onClick={onCancel}
          className="p-1.5 hover:bg-slate-200 rounded text-slate-500"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-4 overflow-visible">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[150px] font-picker-container">
            <button
              onClick={() => setShowFontDropdown(!showFontDropdown)}
              className="w-full h-9 px-3 border border-slate-300 rounded bg-white text-sm outline-none focus:border-sky-500 flex items-center justify-between"
              style={{ fontFamily: fontFamily }}
              title="Font family"
            >
              <span className="truncate">{fontFamily}</span>
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </button>

            {showFontDropdown && (
              <div className="absolute top-full left-0 mt-1 w-72 sm:w-80 bg-white border border-slate-200 rounded-lg shadow-2xl z-[200] p-2.5 flex flex-col gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder={canManageFonts ? "Search or type Google Font to add..." : "Search fonts..."}
                    value={fontSearch}
                    onChange={(e) => setFontSearch(e.target.value)}
                    className="w-full pl-8 pr-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-sky-500 text-slate-800"
                    autoFocus
                  />
                </div>

                <div className="flex gap-1 overflow-x-auto pb-1 invisible-scrollbar">
                  {FONT_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setFontCategory(cat.id)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap transition-colors ${
                        fontCategory === cat.id
                          ? "bg-sky-500 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="max-h-60 overflow-y-auto space-y-0.5 custom-scrollbar pr-1">
                  {filteredFonts.map((font) => (
                    <div
                      key={font.name}
                      className={`w-full rounded flex items-center justify-between transition-colors ${
                        fontFamily === font.name
                          ? "bg-sky-50 text-sky-600 font-bold"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          handleFontChange(font.name);
                          setShowFontDropdown(false);
                        }}
                        className="flex-1 text-left px-2.5 py-2 text-sm flex items-center justify-between min-w-0"
                        style={{ fontFamily: font.name }}
                      >
                        <span className="truncate text-base">{font.name}</span>
                        <span className="text-[10px] text-slate-400 uppercase font-sans tracking-wider ml-2">
                          {font.category}
                        </span>
                      </button>
                      {canManageFonts && font.isCustom && (
                        <button
                          type="button"
                          title="Remove from custom font library"
                          onClick={(e) => handleDeleteCustomFont(font, e)}
                          className="p-1.5 mr-1 text-slate-400 hover:text-red-500 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {filteredFonts.length === 0 && !canManageFonts && (
                    <p className="text-xs text-slate-400 text-center py-4">No fonts found</p>
                  )}

                  {canManageFonts && fontSearch.trim() && !availableFonts.find((f) => f.name.toLowerCase() === fontSearch.toLowerCase().trim()) && (
                    <div className="p-2 mt-1 bg-emerald-50 border border-emerald-200 rounded-md space-y-1.5">
                      <div className="text-[10px] font-bold text-emerald-800 uppercase">
                        Add &quot;{fontSearch.trim()}&quot; to Library:
                      </div>
                      <div className="flex gap-1">
                        <select
                          value={newFontCategory}
                          onChange={(e) => setNewFontCategory(e.target.value as any)}
                          className="text-xs bg-white border border-emerald-300 rounded px-1.5 py-1 text-slate-700 outline-none"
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
                          onClick={handleSaveCustomFont}
                          className="flex-1 px-2 py-1 rounded text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold uppercase transition-colors disabled:opacity-50 flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          {isAddingFont ? "Adding..." : "Add to Library"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {isAdminMode && onOpenFontManager && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowFontDropdown(false);
                      onOpenFontManager();
                    }}
                    className="w-full py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold uppercase tracking-wider rounded flex items-center justify-center gap-1.5 border border-slate-200 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#1C75BC]" />
                    Open Font Library Manager
                  </button>
                )}
              </div>
            )}
          </div>

          <input
            type="number"
            min={8}
            max={240}
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            className="h-9 w-19.5 px-2 border border-slate-300 rounded bg-white text-sm outline-none focus:border-sky-500"
            title="Font size"
          />

          <button
            onClick={() => setBold(!bold)}
            className={`h-9 w-9 flex items-center justify-center border rounded ${bold ? "bg-sky-500 border-sky-500 text-white" : "bg-white border-slate-300 text-slate-700"}`}
            title="Bold"
          >
            <Bold className="w-4 h-4" />
          </button>

          <button
            onClick={() => setItalic(!italic)}
            className={`h-9 w-9 flex items-center justify-center border rounded ${italic ? "bg-sky-500 border-sky-500 text-white" : "bg-white border-slate-300 text-slate-700"}`}
            title="Italic"
          >
            <Italic className="w-4 h-4" />
          </button>

          <button
            onClick={() => setUnderline(!underline)}
            className={`h-9 w-9 flex items-center justify-center border rounded ${underline ? "bg-sky-500 border-sky-500 text-white" : "bg-white border-slate-300 text-slate-700"}`}
            title="Underline"
          >
            <Underline className="w-4 h-4" />
          </button>

          <div className="relative color-picker-container">
            <button
              onClick={() => setShowColorPlate(!showColorPlate)}
              className={`h-9 w-12 flex items-center justify-center border rounded bg-white cursor-pointer hover:bg-slate-50 transition-colors shadow-sm ${showColorPlate ? "border-sky-500 ring-2 ring-sky-100" : "border-slate-300"}`}
              title="Change color"
            >
              <div 
                className="w-6 h-6 rounded-sm border border-slate-200 shadow-inner"
                style={{ backgroundColor: color }}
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
                        setColor(c);
                        setShowColorPlate(false);
                      }}
                      className={`w-6 h-6 rounded-sm border transition-all hover:scale-110 ${color === c ? "border-black ring-1 ring-black/20" : c.toUpperCase() === '#FFFFFF' ? "border-slate-600" : "border-slate-100"}`}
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

          <select
            value={align}
            onChange={(e) => setAlign(e.target.value as any)}
            className="h-9 px-2 border border-slate-300 rounded bg-white text-sm outline-none focus:border-sky-500"
            title="Text alignment"
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
            <option value="justify">Justify</option>
          </select>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 items-center">
          <button
            onClick={() => setAlign("left")}
            className={`h-8 border rounded flex items-center justify-center ${align === "left" ? "border-sky-500 text-sky-600 bg-sky-50" : "border-slate-300 text-slate-600 bg-white"}`}
            title="Align Left"
          >
            <AlignLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setAlign("center")}
            className={`h-8 border rounded flex items-center justify-center ${align === "center" ? "border-sky-500 text-sky-600 bg-sky-50" : "border-slate-300 text-slate-600 bg-white"}`}
            title="Align Center"
          >
            <AlignCenter className="w-4 h-4" />
          </button>
          <button
            onClick={() => setAlign("right")}
            className={`h-8 border rounded flex items-center justify-center ${align === "right" ? "border-sky-500 text-sky-600 bg-sky-50" : "border-slate-300 text-slate-600 bg-white"}`}
            title="Align Right"
          >
            <AlignRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => setAlign("justify")}
            className={`h-8 border rounded flex items-center justify-center ${align === "justify" ? "border-sky-500 text-sky-600 bg-sky-50" : "border-slate-300 text-slate-600 bg-white"}`}
            title="Align Justify"
          >
            <AlignJustify className="w-4 h-4" />
          </button>

          <div className="h-8 border border-slate-300 rounded bg-white px-2 flex items-center gap-2">
            <span className="text-xs text-slate-500">Line</span>
            <input
              type="number"
              step="0.1"
              value={lineHeight}
              onChange={(e) => setLineHeight(Number(e.target.value))}
              className="w-full text-sm outline-none"
              title="Line spacing"
            />
          </div>

          <div className="h-8 border border-slate-300 rounded bg-white px-2 flex items-center gap-2">
            <span className="text-xs text-slate-500">Letter</span>
            <input
              type="number"
              value={charSpacing}
              onChange={(e) => setCharSpacing(Number(e.target.value))}
              className="w-full text-sm outline-none"
              title="Letter spacing"
            />
          </div>
        </div>
      </div>

        <div
          className={`p-4 bg-white ${isLoadingFont ? "opacity-60" : "opacity-100"}`}
        >
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full h-65 p-4 border border-slate-300 rounded bg-white resize-none focus:outline-none focus:border-sky-500 whitespace-pre"
          style={{
            fontSize: `${fontSize}px`,
            fontFamily: fontFamily,
            fontWeight: bold ? "bold" : "normal",
            fontStyle: italic ? "italic" : "normal",
            textDecoration: underline ? "underline" : "none",
            color: textPreviewColor(color),
            textAlign: align as any,
            lineHeight: lineHeight,
            letterSpacing: `${charSpacing / 1000}em`,
          }}
          autoFocus
        />
      </div>

      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
        <button
          onClick={onCancel}
          className="h-10 min-w-30 px-4 border border-sky-500 text-sky-600 rounded font-semibold text-sm hover:bg-sky-50"
        >
          CANCEL
        </button>
        <button
          onClick={handleSave}
          className="h-10 min-w-30 px-4 bg-sky-500 text-white rounded font-semibold text-sm hover:bg-sky-600"
        >
          OK
        </button>
      </div>

      <ColorPaletteModal
        isOpen={showPalette}
        onClose={() => setShowPalette(false)}
        onSelect={handleCustomColorAdd}
        currentColor={color}
      />
    </div>
  );
}
