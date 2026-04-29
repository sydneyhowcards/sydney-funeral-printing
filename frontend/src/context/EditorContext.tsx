"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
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

  // Initialize from storage
  useEffect(() => {
    const initialize = async () => {
      // Try IndexedDB first
      try {
        const saved = await getFromDB("editor-state");
        if (saved) {
          if (saved.selectedBackground) setSelectedBackground(saved.selectedBackground);
          if (saved.pages && saved.pages.length > 0) {
            setPages(saved.pages);
          }
          if (saved.currentPage) setCurrentPage(saved.currentPage);
          return;
        }
      } catch (e) {
        console.warn("Failed to load from IndexedDB, trying localStorage", e);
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
        } catch (e) {
          console.error("Failed to load editor state from localStorage", e);
        }
      } else {
        // Initial default page
        setPages([{
          id: 1,
          elements: [],
          backgroundColor: "#ffffff",
          width: 794,
          height: 1123,
        }]);
      }
    };

    initialize();
  }, []);

  // Save to storage on changes
  useEffect(() => {
    if (pages.length > 0) {
      const state = { selectedBackground, pages, currentPage };
      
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
  }, [selectedBackground, pages, currentPage]);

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
        setHistoryState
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
