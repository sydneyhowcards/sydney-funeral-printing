"use client";

import { useState, useEffect } from "react";
import { X, Search, Plus, Trash2, CheckCircle2, AlertCircle, Type } from "lucide-react";
import {
  BUILTIN_FONTS,
  FONT_CATEGORIES,
  FontCategory,
  FontDefinition,
  combineFonts,
  loadFontPreviews,
} from "@/lib/fonts";
import {
  getCustomFonts,
  addCustomFont,
  deleteCustomFont,
} from "@/lib/custom-fonts-api";
import { ensureFontLoaded } from "@/lib/font-loader";

interface FontLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectFont?: (fontName: string) => void;
}

export function FontLibraryModal({
  isOpen,
  onClose,
  onSelectFont,
}: FontLibraryModalProps) {
  const [availableFonts, setAvailableFonts] = useState<FontDefinition[]>(BUILTIN_FONTS);
  const [newFontName, setNewFontName] = useState("");
  const [newFontCategory, setNewFontCategory] = useState<"script" | "serif" | "sans" | "display" | "mono">("script");
  const [previewLoadedName, setPreviewLoadedName] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [filterCategory, setFilterCategory] = useState<FontCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadLibrary = async () => {
    const custom = await getCustomFonts();
    const combined = combineFonts(BUILTIN_FONTS, custom);
    setAvailableFonts(combined);
    loadFontPreviews(combined);
  };

  useEffect(() => {
    if (isOpen) {
      void Promise.resolve().then(loadLibrary);
    }
  }, [isOpen]);

  // Live preview of typed Google Font
  useEffect(() => {
    const trimmed = newFontName.trim();
    if (!trimmed || trimmed.length < 2) {
      const clearTimer = setTimeout(() => setPreviewLoadedName(""), 0);
      return () => clearTimeout(clearTimer);
    }
    const timer = setTimeout(() => {
      ensureFontLoaded(trimmed).then(() => {
        setPreviewLoadedName(trimmed);
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [newFontName]);

  if (!isOpen) return null;

  const handleAddFont = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFontName.trim();
    if (!trimmed) return;

    setIsAdding(true);
    setStatusMessage(null);
    try {
      await ensureFontLoaded(trimmed);
      const added = await addCustomFont(trimmed, newFontCategory);
      const updated = combineFonts(availableFonts, [added]);
      setAvailableFonts(updated);
      loadFontPreviews(updated);
      window.dispatchEvent(new Event("sfp-fonts-updated"));
      setStatusMessage({
        type: "success",
        text: `Font "${trimmed}" added to the library for both Admin and Customers!`,
      });
      setNewFontName("");
      setPreviewLoadedName("");
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || "Failed to add font.",
      });
    } finally {
      setIsAdding(false);
    }
  };

  const handleDeleteFont = async (fontDef: FontDefinition) => {
    if (!fontDef.id && !fontDef.name) return;
    try {
      await deleteCustomFont(fontDef.id || fontDef.name);
      setAvailableFonts((prev) =>
        prev.filter((f) => f.name.toLowerCase() !== fontDef.name.toLowerCase())
      );
      window.dispatchEvent(new Event("sfp-fonts-updated"));
      setStatusMessage({
        type: "success",
        text: `Font "${fontDef.name}" removed from library.`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || "Failed to remove font.",
      });
    }
  };

  const filtered = availableFonts.filter((f) => {
    const matchCat = filterCategory === "all" || f.category === filterCategory;
    const matchSearch =
      !searchQuery ||
      f.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
    return matchCat && matchSearch;
  });

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#1C75BC]/10 text-[#1C75BC] flex items-center justify-center">
              <Type className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                Font Library Manager
              </h3>
              <p className="text-xs text-slate-500">
                Add any Google Font permanently for both Admin and Customer editors
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Add Font Form */}
        <div className="p-6 bg-emerald-50/40 border-b border-emerald-100 space-y-4">
          <form onSubmit={handleAddFont} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                  Google Font Name (from fonts.google.com)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Lavishly Yours, Niconne, Charmonman..."
                  value={newFontName}
                  onChange={(e) => setNewFontName(e.target.value)}
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1C75BC]"
                />
              </div>

              <div className="w-full sm:w-44">
                <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                  Category
                </label>
                <select
                  value={newFontCategory}
                  onChange={(e) => setNewFontCategory(e.target.value as any)}
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1C75BC]"
                >
                  <option value="script">Script / Calligraphy</option>
                  <option value="serif">Serif (Classic)</option>
                  <option value="sans">Sans-Serif (Modern)</option>
                  <option value="display">Display</option>
                  <option value="mono">Monospace</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={isAdding || !newFontName.trim()}
                  className="w-full sm:w-auto h-10 px-5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider rounded-lg flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {isAdding ? "Adding..." : "Add Font"}
                </button>
              </div>
            </div>

            {previewLoadedName && (
              <div className="p-3 bg-white border border-emerald-200 rounded-lg flex items-center justify-between">
                <span className="text-[11px] text-slate-400 uppercase font-sans font-semibold">
                  Live Preview:
                </span>
                <span
                  className="text-2xl text-slate-800 truncate max-w-md"
                  style={{ fontFamily: previewLoadedName }}
                >
                  In Loving Memory — {previewLoadedName}
                </span>
              </div>
            )}
          </form>

          {statusMessage && (
            <div
              className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
                statusMessage.type === "success"
                  ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                  : "bg-red-100 text-red-800 border border-red-200"
              }`}
            >
              {statusMessage.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}
        </div>

        {/* Filter & Browse Existing Library */}
        <div className="p-6 flex-1 overflow-y-auto space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Filter library..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-[#1C75BC]"
              />
            </div>

            <div className="flex gap-1 overflow-x-auto pb-1">
              {FONT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFilterCategory(cat.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    filterCategory === cat.id
                      ? "bg-[#1C75BC] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {filtered.map((font) => (
              <div
                key={font.name}
                className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white hover:border-[#1C75BC]/50 transition-colors group"
              >
                <div
                  className="min-w-0 flex-1 cursor-pointer"
                  onClick={() => {
                    if (onSelectFont) {
                      onSelectFont(font.name);
                      onClose();
                    }
                  }}
                >
                  <div
                    className="text-lg text-slate-800 truncate leading-snug"
                    style={{ fontFamily: font.name }}
                  >
                    {font.name}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[10px] font-sans uppercase font-bold text-slate-400 tracking-wider">
                      {font.category}
                    </span>
                    {font.isCustom && (
                      <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-700 text-[9px] font-bold rounded uppercase">
                        Custom
                      </span>
                    )}
                  </div>
                </div>

                {font.isCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteFont(font)}
                    title="Remove custom font"
                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors ml-2"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {filtered.length === 0 && (
            <p className="text-center text-sm text-slate-400 py-8">
              No fonts match your filter.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
