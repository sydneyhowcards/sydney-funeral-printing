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
  quote: { category: string; categoryId?: string; pages?: string; qty: string; price: string } | null;
  setQuote: React.Dispatch<React.SetStateAction<{ category: string; categoryId?: string; pages?: string; qty: string; price: string } | null>>;
  bleed: number;
  setBleed: React.Dispatch<React.SetStateAction<number>>;
  isReviewMode: boolean;
  setIsReviewMode: React.Dispatch<React.SetStateAction<boolean>>;
  isInitialized: boolean;
  saveProject: (overridePages?: any[]) => Promise<void>;
  resetEditor: () => void;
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
  const [quote, setQuote] = useState<{ category: string; categoryId?: string; pages?: string; qty: string; price: string } | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = sessionStorage.getItem("sfp-quote");
        if (stored) return JSON.parse(stored);
      } catch (e) {}
    }
    return null;
  });
  const [bleed, setBleed] = useState(0);
  const [isReviewMode, setIsReviewMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem("sfp-review-mode") === "true";
    }
    return false;
  });
  const [isInitialized, setIsInitialized] = useState(false);

  // Sync state to sessionStorage
  useEffect(() => {
    if (quote) {
      sessionStorage.setItem("sfp-quote", JSON.stringify(quote));
    } else {
      sessionStorage.removeItem("sfp-quote");
    }
  }, [quote]);

  useEffect(() => {
    sessionStorage.setItem("sfp-review-mode", String(isReviewMode));
  }, [isReviewMode]);

  // When an external source (template) has loaded pages, skip the async init
  const externallyLoadedRef = useRef(false);
  const markExternallyLoaded = () => {
    externallyLoadedRef.current = true;
  };

  // Initialize from storage
  useEffect(() => {
    // If pages were already loaded externally (e.g. from an admin template),
    // don't overwrite them with old saved state.
    if (externallyLoadedRef.current) {
      setIsInitialized(true);
      return;
    }

    // Initial default page
    setPages([{
      id: 1,
      elements: [],
      backgroundColor: "#ffffff",
      width: 595.3, // A4 at 72 DPI
      height: 841.9, // A4 at 72 DPI
    }]);
    
    setIsInitialized(true);
  }, []);

  // Manual Save function (now essentially a no-op for local storage, as we only save to cloud)
  const saveProject = async (overridePages?: any[]) => {
    // Since we are cloud-only, we do not save to IndexedDB or localStorage here anymore.
    // Cloud saving is handled explicitly by the Save buttons in the Editor components.
    return Promise.resolve();
  };

  const resetEditor = () => {
    setPages([]);
    setCurrentPage(1);
    setHistoryState({ history: [], index: -1 });
    externallyLoadedRef.current = false;
  };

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
        isReviewMode,
        setIsReviewMode,
        isInitialized,
        saveProject,
        resetEditor,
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
