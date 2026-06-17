"use client";

import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { saveToDB, getFromDB } from "@/lib/storage";

interface EditorContextType {
  currentStep: number;
  setCurrentStep: React.Dispatch<React.SetStateAction<number>>;
  selectedBackground: string | null;
  setSelectedBackground: React.Dispatch<React.SetStateAction<string | null>>;
  pages: any[];
  setPages: React.Dispatch<React.SetStateAction<any[]>>;
  currentPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  zoom: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  historyState: { history: string[]; index: number };
  setHistoryState: React.Dispatch<React.SetStateAction<{ history: string[]; index: number }>>;
  /** Call this BEFORE setting pages from an external source (e.g. template) 
   *  to prevent the async context initialization from overwriting them. */
  markExternallyLoaded: () => void;
  unit: 'mm' | 'px' | 'pt';
  setUnit: React.Dispatch<React.SetStateAction<'mm' | 'px' | 'pt'>>;
  quote: { category: string; pages?: string; qty: string; price: string } | null;
  setQuote: React.Dispatch<React.SetStateAction<{ category: string; pages?: string; qty: string; price: string } | null>>;
  bleed: number;
  setBleed: React.Dispatch<React.SetStateAction<number>>;
  isInitialized: boolean;
}

const EditorContext = createContext<EditorContextType | undefined>(undefined);

export function EditorProvider({ children }: { children: React.ReactNode }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedBackground, setSelectedBackground] = useState<string | null>(null);
  const [pages, setPages] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [historyState, setHistoryState] = useState({
    history: [] as string[],
    index: -1,
  });
  const [unit, setUnit] = useState<'mm' | 'px' | 'pt'>('mm');
  const [quote, setQuote] = useState<{ category: string; pages?: string; qty: string; price: string } | null>(null);
  const [bleed, setBleed] = useState(0);
  const [isInitialized, setIsInitialized] = useState(false);

  // When an external source (template) has loaded pages, skip the async init
  const externallyLoadedRef = useRef(false);
  const markExternallyLoaded = () => {
    externallyLoadedRef.current = true;
  };

  // Initialize from storage
  useEffect(() => {
    const initialize = async () => {
      // If pages were already loaded externally (e.g. from an admin template),
      // don't overwrite them with old saved state.
      if (externallyLoadedRef.current) {
        setIsInitialized(true);
        return;
      }

      // Try IndexedDB first
      try {
        const saved = await getFromDB("editor-state");

        // Re-check after await — template loading may have happened while we waited
        if (externallyLoadedRef.current) {
          setIsInitialized(true);
          return;
        }

        if (saved) {
          if (saved.selectedBackground) setSelectedBackground(saved.selectedBackground);
          if (saved.pages && saved.pages.length > 0) {
            setPages(saved.pages);
          }
          if (saved.currentPage) setCurrentPage(saved.currentPage);
          if (saved.quote) setQuote(saved.quote);
          if (saved.bleed !== undefined) setBleed(saved.bleed);
          if (saved.unit) setUnit(saved.unit);
          setIsInitialized(true);
          return;
        }
      } catch (e) {
        console.warn("Failed to load from IndexedDB, trying localStorage", e);
      }

      // Re-check after catch
      if (externallyLoadedRef.current) {
        setIsInitialized(true);
        return;
      }

      // Fallback to localStorage
      const legacySaved = localStorage.getItem("editor-state");
      if (legacySaved) {
        try {
          const state = JSON.parse(legacySaved);
          if (state.selectedBackground) setSelectedBackground(state.selectedBackground);
          if (state.pages && state.pages.length > 0) {
            setPages(state.pages);
          }
          if (state.currentPage) setCurrentPage(state.currentPage);
          if (state.quote) setQuote(state.quote);
          if (state.bleed !== undefined) setBleed(state.bleed);
          if (state.unit) setUnit(state.unit);
        } catch (e) {
          console.error("Failed to load editor state from localStorage", e);
        }
      } else {
        // Initial default page
        setPages([{
          id: 1,
          elements: [],
          backgroundColor: "#ffffff",
          width: 595.3, // A4 at 72 DPI
          height: 841.9, // A4 at 72 DPI
        }]);
      }
      setIsInitialized(true);
    };

    initialize();
  }, []);

  // Save to storage on changes
  useEffect(() => {
    if (pages.length > 0) {
      const state = { selectedBackground, pages, currentPage, quote, bleed, unit };
      
      // Save to IndexedDB (no size limit issues)
      saveToDB("editor-state", state).catch(e => {
        console.error("Failed to save to IndexedDB", e);
      });

      // Also try saving to localStorage for legacy reasons, but handle quota errors
      try {
        localStorage.setItem("editor-state", JSON.stringify(state));
      } catch (e) {
        // Ignore quota errors in localStorage as we have IndexedDB as primary
      }
    }
  }, [selectedBackground, pages, currentPage, quote, bleed, unit]);

  return (
    <EditorContext.Provider
      value={{
        currentStep,
        setCurrentStep,
        selectedBackground,
        setSelectedBackground,
        pages,
        setPages,
        currentPage,
        setCurrentPage,
        zoom,
        setZoom,
        historyState,
        setHistoryState,
        markExternallyLoaded,
        unit,
        setUnit,
        quote,
        setQuote,
        bleed,
        setBleed,
        isInitialized,
      }}
    >
      {children}
    </EditorContext.Provider>
  );
}

export function useEditor() {
  const context = useContext(EditorContext);
  if (context === undefined) {
    throw new Error("useEditor must be used within an EditorProvider");
  }
  return context;
}
