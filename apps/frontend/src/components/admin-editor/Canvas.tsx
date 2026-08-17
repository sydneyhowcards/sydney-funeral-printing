"use client";

import {
  Plus,
  Upload,
  Trash2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  Undo2,
  Redo2,
  FileUp,
  FileText,
} from "lucide-react";
import React, { useState, useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from "react";
import dynamic from "next/dynamic";
import * as fabric from "fabric";
import { jsPDF } from "jspdf";

const JSON_KEYS = [
  'id', 'data', 'patternZoom', 'patternOffsetX', 'patternOffsetY',
  'lockMovementX', 'lockMovementY', 'lockRotation', 'lockScalingX', 'lockScalingY',
  'selectable', 'evented'
];

const preloadFonts = async (canvasData: any) => {
  if (!canvasData || !canvasData.objects) return;
  const fontsToLoad = new Set<string>();
  const collectFonts = (objects: any[]) => {
    if (!objects) return;
    objects.forEach((obj: any) => {
      if (obj.fontFamily) fontsToLoad.add(obj.fontFamily);
      if (obj.objects) collectFonts(obj.objects);
    });
  };
  collectFonts(canvasData.objects);
  
  for (const font of fontsToLoad) {
    const linkId = `google-font-${font.replace(/\s+/g, '-').toLowerCase()}`;
    let link = document.getElementById(linkId) as HTMLLinkElement;
    let isNew = false;
    
    if (!link) {
      link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${font.replace(/\s+/g, '+')}:ital,wght@0,300;0,400;0,700;0,900;1,300;1,400;1,700;1,900&display=swap`;
      isNew = true;
      document.head.appendChild(link);
    }
    
    if (isNew) {
      await new Promise((resolve) => {
        link.onload = resolve;
        link.onerror = resolve;
      });
    }

    try {
      await (document as any).fonts.load(`1em "${font}"`);
    } catch (e) {
      console.warn(`Failed to preload font ${font}`, e);
    }
  }
  // Wait until all fonts are fully ready
  try {
    await (document as any).fonts.ready;
  } catch {}
};

// Preserve spatial properties on text objects after loadFromJSON
// Fabric's initDimensions can corrupt width/position when fonts change
const refreshTextAfterLoad = (canvas: fabric.Canvas) => {
  const process = (objects: any[]) => {
    objects.forEach((obj: any) => {
      const t = obj.type?.toLowerCase();
      if (t === 'text' || t === 'itext' || t === 'textbox' || t === 'i-text') {
        const savedLeft = obj.left;
        const savedTop = obj.top;
        const savedWidth = obj.width;
        const savedOriginX = obj.originX;
        const savedOriginY = obj.originY;
        const savedAlign = obj.textAlign;
        const font = obj.fontFamily;

        // Force Fabric to recalculate metrics with loaded font
        obj.set('fontFamily', 'Arial');
        obj.set('fontFamily', font);

        // Restore spatial properties
        obj.set({
          left: savedLeft,
          top: savedTop,
          width: savedWidth,
          originX: savedOriginX,
          originY: savedOriginY,
          textAlign: savedAlign,
        });
        obj.setCoords();
      }
      const nested = obj._objects || (obj.getObjects && obj.getObjects());
      if (nested) process(nested);
    });
  };
  process(canvas.getObjects());
  canvas.requestRenderAll();
};

const FabricCanvas = dynamic(() => import("./FabricCanvas"), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-white" />,
});

export interface CanvasHandle {
  handleExport: () => void;
  triggerImport: () => void;
  handleDownloadPDF: () => void;
  handleClear: () => void;
  /** Get all pages with their serialized canvas JSON data. */
  getPagesData: () => any[];
  /** Get project metadata (title, category). */
  getProjectMeta?: () => { title: string; category: string };
}

export const Canvas = forwardRef<
  CanvasHandle,
  {
    onCanvasActive?: (canvas: fabric.Canvas | null) => void;
    bleed?: number;
    showBleedGuides?: boolean;
    unit?: 'mm' | 'px' | 'pt';
    onBleedChange?: (val: number) => void;
  }
>(({ onCanvasActive, bleed = 0, showBleedGuides = true, unit = 'mm', onBleedChange }, ref) => {
  interface Page {
    id: number;
    name: string;
    width: number;
    height: number;
    backgroundImage: string | null;
    hasContent: boolean;
  }

  const [pages, setPages] = useState<Page[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem('admin_editor_design');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        } catch (e) {
          console.error("Failed to load saved design from localStorage on init", e);
        }
      }
    }
    return [];
  });
  const [activePageId, setActivePageId] = useState<number | null>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem('admin_editor_design');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed[0].id;
          }
        } catch (e) {
          console.error("Failed to load active page from localStorage on init", e);
        }
      }
    }
    return null;
  });
  const [showCustomSizeModal, setShowCustomSizeModal] = useState(false);
  const [customWidth, setCustomWidth] = useState("210");
  const [customHeight, setCustomHeight] = useState("297");
  const canvasRefs = useRef<Map<number, fabric.Canvas>>(new Map());
  // Track which pages are still loading (fonts + JSON)
  const [loadingPages, setLoadingPages] = useState<Set<number>>(new Set());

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

  // History state
  const [historyState, setHistoryState] = useState<{
    history: Page[][];
    index: number;
  }>({
    history: [[]],
    index: 0,
  });

  const PT_PER_MM = 72 / 25.4;

  useEffect(() => {
    canvasRefs.current.forEach(canvas => {
      (canvas as any).refreshBleed?.();
    });
  }, [bleed, showBleedGuides, pages]);

  const saveToHistory = useCallback((currentPages: Page[]) => {
    setHistoryState((prev) => {
      // Avoid duplicates
      const last = prev.history[prev.index];
      if (JSON.stringify(last) === JSON.stringify(currentPages)) return prev;

      const newHistory = prev.history.slice(0, prev.index + 1);
      newHistory.push(JSON.parse(JSON.stringify(currentPages)));
      
      // Limit history to 50 steps
      if (newHistory.length > 50) newHistory.shift();
      
      return {
        history: newHistory,
        index: newHistory.length - 1,
      };
    });
  }, []);

  const prevBleedRef = useRef(bleed);

  // Offset objects when bleed changes to keep design centered in trim area
  useEffect(() => {
    const diff = (bleed - prevBleedRef.current) * PT_PER_MM;
    if (diff === 0) return;

    canvasRefs.current.forEach(canvas => {
      const objects = canvas.getObjects().filter(o => !(o as any).id?.startsWith('bleed-'));
      objects.forEach(obj => {
        obj.set({
          left: (obj.left || 0) + diff,
          top: (obj.top || 0) + diff
        });
        obj.setCoords();
      });
      canvas.requestRenderAll();
    });

    prevBleedRef.current = bleed;
  }, [bleed]);

  const undo = useCallback(() => {
    setHistoryState((prev) => {
      if (prev.index <= 0) return prev;
      const nextIndex = prev.index - 1;
      const previousPages = prev.history[nextIndex];
      
      setPages(previousPages);
      
      // Sync canvases
      setTimeout(() => {
        previousPages.forEach(async (pageData: any) => {
          const canvas = canvasRefs.current.get(pageData.id);
          if (canvas && pageData.canvasData) {
            await preloadFonts(pageData.canvasData);
            await canvas.loadFromJSON(pageData.canvasData);
            if (!canvas.backgroundColor || canvas.backgroundColor === "transparent") {
              canvas.backgroundColor = pageData.backgroundColor || "#ffffff";
            }
            refreshTextAfterLoad(canvas);
            canvas.requestRenderAll();
          }
        });
      }, 0);

      return { ...prev, index: nextIndex };
    });
  }, []);

  const redo = useCallback(() => {
    setHistoryState((prev) => {
      if (prev.index >= prev.history.length - 1) return prev;
      const nextIndex = prev.index + 1;
      const nextPages = prev.history[nextIndex];
      
      setPages(nextPages);
      
      // Sync canvases
      setTimeout(() => {
        nextPages.forEach(async (pageData: any) => {
          const canvas = canvasRefs.current.get(pageData.id);
          if (canvas && pageData.canvasData) {
            await preloadFonts(pageData.canvasData);
            await canvas.loadFromJSON(pageData.canvasData);
            if (!canvas.backgroundColor || canvas.backgroundColor === "transparent") {
              canvas.backgroundColor = pageData.backgroundColor || "#ffffff";
            }
            refreshTextAfterLoad(canvas);
            canvas.requestRenderAll();
          }
        });
      }, 0);

      return { ...prev, index: nextIndex };
    });
  }, []);
 
  const [clipboard, setClipboard] = useState<any>(null);

  const syncState = useCallback(() => {
    const currentPages = pages.map((page) => {
        const c = canvasRefs.current.get(page.id);
        return {
          ...page,
          canvasData: c ? (c as any).toJSON(JSON_KEYS) : null,
        };
    });
    saveToHistory(currentPages);
    // Persist to localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem('admin_editor_design', JSON.stringify(currentPages));
    }
  }, [pages, saveToHistory]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const activeCanvas = activePageId ? canvasRefs.current.get(activePageId) : null;
      if (!activeCanvas) return;

      // Don't trigger shortcuts if user is typing in a text field
      const targetTag = (e.target as HTMLElement).tagName.toLowerCase();
      const isInput = targetTag === "input" || targetTag === "textarea" || (e.target as HTMLElement).isContentEditable;
      if (isInput) return;

      if (e.ctrlKey || e.metaKey) {
        switch (e.key.toLowerCase()) {
          case "z":
            e.preventDefault();
            if (e.shiftKey) redo();
            else undo();
            break;
          case "y":
            e.preventDefault();
            redo();
            break;
          case "a":
            e.preventDefault();
            const allObjs = activeCanvas.getObjects();
            if (allObjs.length > 0) {
              const selection = new fabric.ActiveSelection(allObjs, {
                canvas: activeCanvas,
              });
              activeCanvas.setActiveObject(selection);
              activeCanvas.requestRenderAll();
            }
            break;
          case "c":
            const copyObj = activeCanvas.getActiveObject();
            if (copyObj) {
              e.preventDefault();
              copyObj.clone(["id", "data"]).then((cloned: any) => {
                setClipboard(cloned);
              });
            }
            break;
          case "v":
            if (clipboard) {
              e.preventDefault();
              clipboard.clone(["id", "data"]).then((cloned: any) => {
                activeCanvas.discardActiveObject();
                cloned.set({
                  left: (cloned.left || 0) + 20,
                  top: (cloned.top || 0) + 20,
                  id: `id_${Date.now()}`,
                });
                if (cloned.type === "activeSelection") {
                  cloned.canvas = activeCanvas;
                  cloned.forEachObject((obj: any) => activeCanvas.add(obj));
                  cloned.setCoords();
                } else {
                  activeCanvas.add(cloned);
                }
                activeCanvas.setActiveObject(cloned);
                activeCanvas.requestRenderAll();
                syncState();
              });
            }
            break;
          case "d":
            const duplicateObj = activeCanvas.getActiveObject();
            if (duplicateObj) {
              e.preventDefault();
              duplicateObj.clone(["id", "data"]).then((cloned: any) => {
                activeCanvas.discardActiveObject();
                cloned.set({
                  left: (duplicateObj.left || 0) + 10,
                  top: (duplicateObj.top || 0) + 10,
                  id: `id_${Date.now()}`,
                });
                if (cloned.type === "activeSelection") {
                  cloned.canvas = activeCanvas;
                  cloned.forEachObject((obj: any) => activeCanvas.add(obj));
                  cloned.setCoords();
                } else {
                  activeCanvas.add(cloned);
                }
                activeCanvas.setActiveObject(cloned);
                activeCanvas.requestRenderAll();
                syncState();
              });
            }
            break;
          case "g":
            e.preventDefault();
            const activeSelectionGroup = activeCanvas.getActiveObject();
            if (!activeSelectionGroup) break;
            if (e.shiftKey) {
              if (activeSelectionGroup.type === "group") {
                (activeSelectionGroup as any).toActiveSelection();
                activeCanvas.requestRenderAll();
                syncState();
              }
            } else {
              const activeObjs = activeCanvas.getActiveObjects();
              if (activeObjs.length > 1) {
                const group = new fabric.Group(activeObjs, {
                  subTargetCheck: true,
                } as any);
                (group as any).id = `id_${Date.now()}`;
                activeObjs.forEach((obj) => activeCanvas.remove(obj));
                activeCanvas.add(group);
                activeCanvas.setActiveObject(group);
                activeCanvas.requestRenderAll();
                syncState();
              }
            }
            break;
        }
      } else {
        if (e.key === "Delete" || e.key === "Backspace") {
          const activeObj = activeCanvas.getActiveObject();
          if (activeObj && (activeObj.type !== "textbox" || !(activeObj as any).isEditing)) {
            const selected = activeCanvas.getActiveObjects();
            activeCanvas.discardActiveObject();
            selected.forEach((obj) => activeCanvas.remove(obj));
            activeCanvas.requestRenderAll();
            syncState();
          }
        }
      }
    },
    [activePageId, undo, redo, syncState, clipboard]
  );

  useEffect(() => {
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);


  const handleCanvasReady = (pageId: number, canvas: fabric.Canvas) => {
    canvasRefs.current.set(pageId, canvas);

    if (activePageId === pageId && onCanvasActive) {
      onCanvasActive(canvas);
    }

    // Load saved design for this page if available
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem('admin_editor_design');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          const pageData = parsed.find((p: any) => p.id === pageId);
          if (pageData && pageData.canvasData) {
            // Mark page as loading
            setLoadingPages(prev => {
              const next = new Set(prev);
              next.add(pageId);
              return next;
            });

            preloadFonts(pageData.canvasData).then(() => {
              canvas.loadFromJSON(pageData.canvasData).then(() => {
                if (!(canvas as any)._isDisposed) {
                  if (!canvas.backgroundColor || canvas.backgroundColor === "transparent") {
                    canvas.backgroundColor = pageData.backgroundColor || "#ffffff";
                  }
                  refreshTextAfterLoad(canvas);
                  canvas.requestRenderAll();
                }
                // Mark page as loaded
                setLoadingPages(prev => {
                  const next = new Set(prev);
                  next.delete(pageId);
                  return next;
                });
              }).catch(e => {
                console.warn("Failed to load JSON", e);
                setLoadingPages(prev => {
                  const next = new Set(prev);
                  next.delete(pageId);
                  return next;
                });
              });
            });
          }
        } catch (e) {
          console.error("Failed to load saved design for page", pageId, e);
        }
      }
    }

    const updateBleedSystem = (targetCanvas: fabric.Canvas, targetPageId: number) => {
      // 1. Remove existing guides
      targetCanvas.getObjects().forEach(o => {
        if ((o as any).id?.startsWith('bleed-')) {
          targetCanvas.remove(o);
        }
      });

      const pageObj = pages.find(p => p.id === targetPageId);
      if (!pageObj) return;

      // Self-correcting logic: Calculate bleed from actual canvas vs page dimensions
      // This is more robust than relying on the bleed prop which might be stale during init
      const currentZoom = targetCanvas.getZoom() || 1;
      const actualCanvasWidth = targetCanvas.width! / currentZoom;
      const actualCanvasHeight = targetCanvas.height! / currentZoom;
      
      const horizontalBleed = (actualCanvasWidth - pageObj.width) / 2;
      const verticalBleed = (actualCanvasHeight - pageObj.height) / 2;

      if (!showBleedGuides || (horizontalBleed <= 0 && verticalBleed <= 0)) {
        targetCanvas.backgroundColor = "#ffffff";
        targetCanvas.requestRenderAll();
        return;
      }

      targetCanvas.backgroundColor = "#ffffff";
      targetCanvas.requestRenderAll();
    };

    // Ensure bleed system is updated after a short delay to allow canvas to settle
    setTimeout(() => {
      if (canvasRefs.current.has(pageId)) {
        updateBleedSystem(canvas, pageId);
      }
    }, 50);

    (canvas as any).refreshBleed = () => updateBleedSystem(canvas, pageId);

    // Also attach selection listeners to update active canvas if needed
    canvas.on("mouse:down", () => {
      if (activePageId !== pageId) {
        setActivePageId(pageId);
      }
      if (onCanvasActive) onCanvasActive(canvas);
    });

    // Handle Textbox resizing (reflow instead of scale)
    canvas.on("object:scaling", (e) => {
      const target = e.target;
      if (!target) return;

      if (target.type === "textbox") {
        const textbox = target as fabric.Textbox;
        // Only reflow if scaling horizontally via side controls
        // Fabric uses transform.action to indicate which control is being used, but it's internal
        // However, we can just check if scaleX changed and update width, then reset scaleX

        // Standard "reflow" behavior:

        // If scaleX changed significantly but scaleY didn't (indicating side pull likely)
        // Or just always force width update for Textbox?
        // Usually we want to allow font scaling via corner controls, and reflow via side controls.
        // But distinguishing them in 'object:scaling' is tricky without checking which control was clicked.
        // Fabric v6 exposes 'transform' object in the event or on canvas.

        // Let's assume user wants reflow on width change.
        // We can update width and reset scaleX.

        const transform = (canvas as any)._currentTransform;
        if (!transform) return;

        const sX = textbox.scaleX || 1;

        if (transform.corner === "mr" || transform.corner === "ml") {
          // Side scaling -> Update width only (reflow)
          const newWidth = textbox.width! * sX;
          textbox.set({
            width: newWidth,
            scaleX: 1,
          });
        } else if (
          transform.corner === "tl" ||
          transform.corner === "tr" ||
          transform.corner === "bl" ||
          transform.corner === "br"
        ) {
          // Corner scaling -> Update font size (prevent distortion)
          const newFontSize = Math.round(textbox.fontSize! * sX);
          // Also update width proportionally to maintain aspect ratio during scaling
          const newWidth = textbox.width! * sX;
          textbox.set({
            fontSize: newFontSize,
            width: newWidth,
            scaleX: 1,
            scaleY: 1,
          });
        }
      }
    });

    // Smart Guides (Center Snapping)
    const guidelines: fabric.Line[] = [];

    const clearGuidelines = () => {

      guidelines.forEach((line) => canvas.remove(line));
      guidelines.length = 0;
      canvas.requestRenderAll();
    };


    const enforceSingleSelection = (e: any) => {
      if (e.selected && e.selected.length > 1) {
        canvas.discardActiveObject();
        canvas.requestRenderAll();
      }
    };
    
    canvas.on("selection:created", enforceSingleSelection);
    canvas.on("selection:updated", enforceSingleSelection);

    canvas.on("object:modified", syncState);
    canvas.on("object:added", syncState);
    canvas.on("object:removed", syncState);

    canvas.on("object:scaling", (opt) => {
      const obj = opt.target;
      if (obj && obj.fill instanceof fabric.Pattern && obj.fill.source) {
        const pattern = obj.fill as fabric.Pattern;
        const imgSource = pattern.source as HTMLImageElement;
        
        const iw = imgSource.width || (imgSource as any).naturalWidth;
        const ih = imgSource.height || (imgSource as any).naturalHeight;
        
        if (iw && ih) {
          const sw = obj.width!;
          const sh = obj.height!;
          const sx = Math.abs(obj.scaleX || 1);
          const sy = Math.abs(obj.scaleY || 1);
          
          const finalW = sw * sx;
          const finalH = sh * sy;
          
          const coverScale = Math.max(finalW / iw, finalH / ih);
          
          // Pattern scale compensates for object scale to prevent stretching
          const pZoom = (obj as any).patternZoom || 1;
          const psx = (coverScale * pZoom) / sx;
          const psy = (coverScale * pZoom) / sy;
          
          // Translation to center (in base object coordinates) + manual offset
          const pOffX = (obj as any).patternOffsetX || 0;
          const pOffY = (obj as any).patternOffsetY || 0;
          const tx = ((sw - (iw * psx)) / 2) + pOffX;
          const ty = ((sh - (ih * psy)) / 2) + pOffY;
          
          pattern.patternTransform = [psx, 0, 0, psy, tx, ty];
        }
      }
    });

    canvas.on("mouse:up", () => {
        clearGuidelines();
        syncState();
    });

    canvas.on("object:moving", (opt) => {
      const obj = opt.target;
      if (!obj) return;

      const canvasWidth = canvas.width!;
      const canvasHeight = canvas.height!;
      const centerX = canvasWidth / 2;
      const centerY = canvasHeight / 2;
      const threshold = 10;

      // Clear previous guidelines but don't render yet
      guidelines.forEach((line) => canvas.remove(line));
      guidelines.length = 0;

      let snappedX = false;
      let snappedY = false;

      const objCenter = obj.getCenterPoint();

      // Snap to Vertical Center (X axis)
      if (Math.abs(objCenter.x - centerX) < threshold) {
        obj.setPositionByOrigin(
          new fabric.Point(centerX, objCenter.y),
          "center",
          "center",
        );
        snappedX = true;

        const line = new fabric.Line([centerX, 0, centerX, canvasHeight], {
          stroke: "#ff0077",
          strokeWidth: 1,
          selectable: false,
          evented: false,
          strokeDashArray: [4, 4],
          opacity: 0.8,
        });
        canvas.add(line);
        guidelines.push(line);
      }

      // Snap to Horizontal Center (Y axis)
      if (Math.abs(objCenter.y - centerY) < threshold) {
        const currentCenter = obj.getCenterPoint();
        obj.setPositionByOrigin(
          new fabric.Point(currentCenter.x, centerY),
          "center",
          "center",
        );
        snappedY = true;

        const line = new fabric.Line([0, centerY, canvasWidth, centerY], {
          stroke: "#ff0077",
          strokeWidth: 1,
          selectable: false,
          evented: false,
          strokeDashArray: [4, 4],
          opacity: 0.8,
        });
        canvas.add(line);
        guidelines.push(line);
      }

      if (snappedX || snappedY) {
        canvas.requestRenderAll();
      }
    });




    // Custom selection logic for Groups:
    // - Single click (detail === 1): Select the parent Group
    // - Double click (detail === 2): Select the specific Child (Fabric handles this if subTargetCheck=true)
    canvas.on("mouse:down", (opt) => {
      const evt = opt.e as MouseEvent;
      const target = opt.target;

      // Check if we clicked an object that is part of a group
      if (target && target.group) {
        // If it's a single click, force selection of the group
        if (evt.detail === 1) {
          // If the group is already the active object, don't re-select it
          // This allows default interactions (like scaling/rotating via controls) to work
          const activeObject = canvas.getActiveObject();
          if (activeObject === target.group || activeObject === target) {
            return;
          }

          canvas.setActiveObject(target.group);
          canvas.requestRenderAll();
        }
        // If it's a double click (detail === 2), we let Fabric select the child
        // (which it does because we set subTargetCheck: true on the group)
      }
    });
  };

  // Update active canvas when activePageId changes
  useEffect(() => {
    if (activePageId !== null) {
      const canvas = canvasRefs.current.get(activePageId);
      if (canvas && onCanvasActive) {
        onCanvasActive(canvas);
      }
    } else if (onCanvasActive) {
      onCanvasActive(null);
    }
  }, [activePageId, onCanvasActive]);

  const [zoom, setZoom] = useState(1);
  const [selectedPageSize, setSelectedPageSize] = useState("custom");

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.1, 3));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.1, 0.1));
  const handleResetZoom = () => setZoom(1);

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault();
      const delta = e.deltaY;
      if (delta > 0) {
        handleZoomOut();
      } else {
        handleZoomIn();
      }
    }
  };

  const handleExport = () => {
    // 1. Gather all pages and their canvas data
    const projectData = {
      pages: pages.map((page) => {
        const canvas = canvasRefs.current.get(page.id);
        return {
          ...page,
          canvasData: canvas ? (canvas as any).toJSON(JSON_KEYS) : null,
        };
      }),
      bleed,
      unit,
      version: "1.1.0",
      timestamp: Date.now(),
    };

    // 2. Convert to JSON string
    const jsonString = JSON.stringify(projectData, null, 2);

    // 3. Create a blob and download link
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `project-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    if (window.confirm("Are you sure you want to clear the full design? This cannot be undone.")) {
      // Clear all canvases
      canvasRefs.current.forEach(canvas => {
        try {
          canvas.clear();
          canvas.backgroundColor = "#ffffff";
          canvas.requestRenderAll();
        } catch (e) {
          console.warn("Failed to clear canvas", e);
        }
      });
      
      // Reset pages
      setPages([]);
      setActivePageId(null);
      
      // Clear localStorage
      localStorage.removeItem('admin_editor_design');
      
      // Reset history
      setHistoryState({
        history: [[]],
        index: 0,
      });
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const jsonContent = event.target?.result as string;
        const projectData = JSON.parse(jsonContent);

        if (!projectData.pages || !Array.isArray(projectData.pages)) {
          alert("Invalid project file format");
          return;
        }

        // 1. Restore bleed and unit if present
        if (projectData.bleed !== undefined) {
          onBleedChange?.(projectData.bleed);
        }

        // 2. Restore pages state
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const newPages = projectData.pages.map((p: any) => ({
          id: p.id,
          name: p.name,
          width: p.width,
          height: p.height,
          backgroundImage: p.backgroundImage,
          hasContent: p.hasContent,
        }));
        setPages(newPages);

        if (newPages.length > 0) {
          setActivePageId(newPages[0].id);
        } else {
          setActivePageId(null);
        }

        // 2. We need to wait for React to render the new canvases (via updated pages state)
        // This is tricky because we need the refs to be populated.
        // We use a retry mechanism to wait until all newly created pages have their canvasRefs available.
        const attemptLoad = (retries = 20) => {
          const allCanvasesReady = projectData.pages.every((p: any) => canvasRefs.current.has(p.id));
          if (allCanvasesReady) {
            projectData.pages.forEach(async (pageData: any) => {
              const canvas = canvasRefs.current.get(pageData.id);
              if (canvas && pageData.canvasData) {
                try {
                  await preloadFonts(pageData.canvasData);
                  await canvas.loadFromJSON(pageData.canvasData);
                  if (!canvas.backgroundColor || canvas.backgroundColor === "transparent") {
                    canvas.backgroundColor = pageData.backgroundColor || "#ffffff";
                  }
                  refreshTextAfterLoad(canvas);
                  canvas.requestRenderAll();
                } catch (err) {
                  console.error("Failed to load canvas JSON", err);
                }
              }
            });
          } else if (retries > 0) {
            setTimeout(() => attemptLoad(retries - 1), 50);
          } else {
            console.error("Failed to import: Canvases did not initialize in time.");
          }
        };
        attemptLoad();
      } catch (error) {
        console.error("Error importing project:", error);
        alert("Failed to import project");
      }
      // Reset input
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsText(file);
  };

  const getPagesData = () => {
    return pages.map((page) => {
      const canvas = canvasRefs.current.get(page.id);
      return {
        ...page,
        canvasData: canvas
          ? (canvas as any).toJSON(JSON_KEYS)
          : null,
      };
    });
  };

  useImperativeHandle(ref, () => ({
    handleExport,
    triggerImport: () => fileInputRef.current?.click(),
    handleDownloadPDF,
    getPagesData,
    handleClear,
  }));

  const handleDownloadPDF = async () => {
    if (pages.length === 0) return;

    // Initialize PDF with the dimensions of the first page
    // (Assuming all pages are same size for now, or we can change size per page)
    // jsPDF uses mm by default, but we can pass points (pt) or pixels (px).
    // Let's use points which are 1/72 inch. Fabric pixels are usually 96dpi or 72dpi depending on context.
    // Ideally we match the pixel dimensions 1:1.
    const ptToMm = 25.4 / 72;
    
    // First page dimensions including bleed
    const firstPage = pages[0];
    const firstFullWidthMm = (firstPage.width * ptToMm) + (bleed * 2);
    const firstFullHeightMm = (firstPage.height * ptToMm) + (bleed * 2);

    const pdf = new jsPDF({
      orientation: firstPage.width > firstPage.height ? "landscape" : "portrait",
      unit: "mm",
      format: [firstFullWidthMm, firstFullHeightMm],
    });

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const canvas = canvasRefs.current.get(page.id);

      if (canvas) {
        // Temporarily hide bleed guides and clear selection for clean export
        const bleedGuides = canvas.getObjects().filter(o => (o as any).id?.startsWith('bleed-'));
        bleedGuides.forEach(o => o.set('visible', false));
        
        const activeObject = canvas.getActiveObject();
        canvas.discardActiveObject();
        canvas.requestRenderAll();

        const pdfPageWidthMm = (page.width * ptToMm) + (bleed * 2);
        const pdfPageHeightMm = (page.height * ptToMm) + (bleed * 2);

        // Add page if not the first one
        if (i > 0) {
          pdf.addPage([pdfPageWidthMm, pdfPageHeightMm], page.width > page.height ? "landscape" : "portrait");
        }

        const dataUrl = canvas.toDataURL({
          format: "png",
          quality: 1,
          multiplier: 4, 
          left: 0,
          top: 0,
          width: canvas.width!,
          height: canvas.height!
        });

        pdf.addImage(dataUrl, "PNG", 0, 0, pdfPageWidthMm, pdfPageHeightMm);

        // Add Crop Marks at Trim Corners (White corner marks as requested)
        if (bleed > 0) {
          pdf.setDrawColor(255, 255, 255);
          pdf.setLineWidth(0.3); // Thinner line for precision (~0.85pt)
          
          const markLen = 4; // 4mm mark length
          const gap = 1; // 1mm gap from trim line to mark to avoid touching the design

          // Top Left
          pdf.line(bleed, bleed - gap - markLen, bleed, bleed - gap);
          pdf.line(bleed - gap - markLen, bleed, bleed - gap, bleed);

          // Top Right
          pdf.line(pdfPageWidthMm - bleed, bleed - gap - markLen, pdfPageWidthMm - bleed, bleed - gap);
          pdf.line(pdfPageWidthMm - bleed + gap + markLen, bleed, pdfPageWidthMm - bleed + gap, bleed);

          // Bottom Left
          pdf.line(bleed, pdfPageHeightMm - bleed + gap + markLen, bleed, pdfPageHeightMm - bleed + gap);
          pdf.line(bleed - gap - markLen, pdfPageHeightMm - bleed, bleed - gap, pdfPageHeightMm - bleed);

          // Bottom Right
          pdf.line(pdfPageWidthMm - bleed, pdfPageHeightMm - bleed + gap + markLen, pdfPageWidthMm - bleed, pdfPageHeightMm - bleed + gap);
          pdf.line(pdfPageWidthMm - bleed + gap + markLen, pdfPageHeightMm - bleed, pdfPageWidthMm - bleed + gap, pdfPageHeightMm - bleed);
        }

        // Restore visibility and selection
        bleedGuides.forEach(o => o.set('visible', true));
        if (activeObject) {
          canvas.setActiveObject(activeObject);
          canvas.requestRenderAll();
        }
      }
    }

    pdf.save(`project-${Date.now()}.pdf`);
  };

  const MM_TO_PT = 72 / 25.4;

  const pageSizes = [
    { label: "Custom Size", value: "custom", width: 800, height: 600 },
    { label: "A5 Portrait (148x210mm)", value: "a5-portrait", width: 148 * MM_TO_PT, height: 210 * MM_TO_PT },
    { label: "A5 Landscape (210x148mm)", value: "a5-landscape", width: 210 * MM_TO_PT, height: 148 * MM_TO_PT },
    { label: "A4 Portrait (210x297mm)", value: "a4-portrait", width: 210 * MM_TO_PT, height: 297 * MM_TO_PT },
    { label: "A4 Landscape (297x210mm)", value: "a4-landscape", width: 297 * MM_TO_PT, height: 210 * MM_TO_PT },
    { label: "A3 Portrait (297x420mm)", value: "a3-portrait", width: 297 * MM_TO_PT, height: 420 * MM_TO_PT },
    { label: "A3 Landscape (420x297mm)", value: "a3-landscape", width: 420 * MM_TO_PT, height: 297 * MM_TO_PT },
    { label: "Letter (216x279mm)", value: "letter", width: 215.9 * MM_TO_PT, height: 279.4 * MM_TO_PT },
    { label: "Legal (216x356mm)", value: "legal", width: 215.9 * MM_TO_PT, height: 355.6 * MM_TO_PT },
    { label: "Tabloid (279x432mm)", value: "tabloid", width: 279.4 * MM_TO_PT, height: 431.8 * MM_TO_PT },
  ];

  const addPage = () => {
    if (selectedPageSize === "custom") {
      setShowCustomSizeModal(true);
      return;
    }

    const selectedSize =
      pageSizes.find((size) => size.value === selectedPageSize) || pageSizes[0];
    const newPage = {
      id: Date.now(),
      name: `Artboard ${pages.length + 1}`,
      width: selectedSize.width,
      height: selectedSize.height,
      backgroundImage: null,
      hasContent: false,
      backgroundColor: "#ffffff",
    };
    setPages([...pages, newPage]);
    setActivePageId(newPage.id);
  };

  const handleCustomSizeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Convert current user unit to px (72 dpi)
    const width = fromUser(parseFloat(customWidth) || 800);
    const height = fromUser(parseFloat(customHeight) || 600);

    const newPage = {
      id: Date.now(),
      name: `Artboard ${pages.length + 1}`,
      width: width,
      height: height,
      backgroundImage: null,
      hasContent: false,
      backgroundColor: "#ffffff",
    };

    setPages([...pages, newPage]);
    setActivePageId(newPage.id);
    setShowCustomSizeModal(false);
  };

  const deletePage = (id: number) => {
    // Clean up canvas instance
    if (canvasRefs.current.has(id)) {
      canvasRefs.current.get(id)?.dispose();
      canvasRefs.current.delete(id);
    }
    setPages(pages.filter((page) => page.id !== id));
    if (activePageId === id) {
      setActivePageId(null);
    }
  };

  const updatePageName = (id: number, newName: string) => {
    setPages(pages.map(page => page.id === id ? { ...page, name: newName } : page));
  };

  const handlePageSizeChange = (value: string) => {
    setSelectedPageSize(value);

    // If a page is active, update its size
    if (activePageId) {
      const selectedSize = pageSizes.find((size) => size.value === value);
      if (selectedSize && selectedSize.value !== "custom") {
        setPages(
          pages.map((page) =>
            page.id === activePageId
              ? {
                  ...page,
                  width: selectedSize.width,
                  height: selectedSize.height,
                }
              : page,
          ),
        );
      }
    }
  };

  const handleImageUpload = async (
    pageId: number,
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (file && (file.type === "image/svg+xml" || file.type.includes("svg"))) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const svgContent = e.target?.result as string;
        const canvas = canvasRefs.current.get(pageId);

        if (canvas) {
          try {
            // Check if loadSVGFromURL or loadSVGFromString is available and how to use it in v7
            // Assuming loadSVGFromString returns a promise resolving to {objects, options} or similar
            // For v6/v7:
            const { objects, options: _options } =
              await fabric.loadSVGFromString(svgContent);

            console.log(_options); // Suppress unused warning

            // Convert Text objects to Textbox for editing and better wrapping support
            const editableObjects = objects
              .map((obj) => {
                if (obj && (obj.type === "text" || obj.type === "i-text")) {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const textObj = obj as any;
                  // Exclude 'type' from options as it is read-only on the instance
                  const { type: _type, ...options } = textObj.toObject();
                  console.log(_type); // Suppress unused warning
                  // Ensure ID is preserved
                  if (textObj.id) options.id = textObj.id;

                  // Use Textbox instead of IText/Text
                  // This allows wrapping (areatext) and better editing
                  return new fabric.Textbox(textObj.text || "", {
                    ...options,
                    width: textObj.width, // Preserve original width
                    splitByGrapheme: false,
                  });
                }
                // Ensure subTargetCheck is true for groups to allow deep selection if needed
                if (obj && obj.type === "group") {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  (obj as any).subTargetCheck = true;
                }
                return obj;
              })
              .filter(
                (obj) => obj !== null && obj !== undefined,
              ) as fabric.Object[];

            // Create a temporary group to handle scaling and positioning
            const group = new fabric.Group(editableObjects, {
              interactive: true,
              subTargetCheck: true,
            });

            // Use SVG dimensions if available to update canvas size
            // Parse dimensions as they might be strings (e.g., "500px")
            const svgWidth =
              typeof _options.width === "number"
                ? _options.width
                : parseFloat(_options.width) || group.width || 800;
            const svgHeight =
              typeof _options.height === "number"
                ? _options.height
                : parseFloat(_options.height) || group.height || 600;

            // Update page state to show we have content
            setPages(
              pages.map((page) =>
                page.id === pageId
                  ? {
                      ...page,
                      hasContent: true,
                    }
                  : page,
              ),
            );

            // Get existing page dimensions
            const pageW = pages.find(p => p.id === pageId)?.width || svgWidth;
            const pageH = pages.find(p => p.id === pageId)?.height || svgHeight;

            // Position the content in the center of the existing dimensions
            group.set({
              left: pageW / 2,
              top: pageH / 2,
              originX: "center",
              originY: "center",
            });

            canvas.add(group);
            canvas.setActiveObject(group);
            canvas.requestRenderAll();
          } catch (error) {
            console.error("Error loading SVG:", error);
          }
        }
      };
      reader.readAsText(file);
    } else if (file) {
      // Fallback for non-SVG images (load as image)
      const reader = new FileReader();
      reader.onload = (e) => {
        const imageUrl = e.target?.result as string;
        // Logic for regular images if needed, or just warn user
        // For now, let's just allow background image behavior as fallback or load Image object
        // But user specifically asked for SVG editing.
        // We will implement simple image loading onto canvas too.
        const canvas = canvasRefs.current.get(pageId);
        if (canvas) {
          const imgElement = new Image();
          imgElement.src = imageUrl;
          imgElement.onload = () => {
            const imgInstance = new fabric.Image(imgElement);
            // Scale to fit
            if (
              imgInstance.width! > canvas.width! ||
              imgInstance.height! > canvas.height!
            ) {
              imgInstance.scaleToWidth(canvas.width! * 0.8);
            }
            imgInstance.set({
              left: canvas.width! / 2,
              top: canvas.height! / 2,
              originX: "center",
              originY: "center",
            });
            canvas.add(imgInstance);
            canvas.renderAll();
            setPages(
              pages.map((page) =>
                page.id === pageId ? { ...page, hasContent: true } : page,
              ),
            );
          };
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex-1 bg-[#E8F1F8] overflow-hidden relative flex flex-col">
      {/* Top Controls */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white border border-[#D1E1EF] rounded-lg px-4 py-2 flex items-center gap-4 shadow-lg z-10">
        <div className="flex items-center gap-2 border-r border-[#D1E1EF] pr-4 mr-2">
          <button
            onClick={undo}
            disabled={historyState.index <= 0}
            className="p-1 hover:bg-slate-100 rounded text-slate-600 disabled:opacity-30"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={redo}
            disabled={historyState.index >= historyState.history.length - 1}
            className="p-1 hover:bg-slate-100 rounded text-slate-600 disabled:opacity-30"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-[#D1E1EF] mx-2" />
          <button
            onClick={handleZoomOut}
            className="p-1 hover:bg-slate-100 rounded text-slate-600"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs text-slate-500 w-12 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={handleZoomIn}
            className="p-1 hover:bg-slate-100 rounded text-slate-600"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={handleResetZoom}
            className="p-1 hover:bg-slate-100 rounded text-slate-600 ml-2"
            title="Reset Zoom"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>


        <label className="text-sm text-slate-500">Page Size:</label>
        <select
          value={selectedPageSize}
          onChange={(e) => handlePageSizeChange(e.target.value)}
          className="bg-slate-50 text-sm text-slate-700 outline-none border border-[#D1E1EF] rounded px-2 py-1"
        >
          {pageSizes.map((size) => (
            <option key={size.value} value={size.value}>
              {size.label}
            </option>
          ))}
        </select>

        <div className="w-px h-4 bg-[#D1E1EF]" />

        <div className="flex items-center gap-2">
          <label className="text-sm text-slate-500">Bleed:</label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              step="0.1"
              value={bleed}
              onChange={(e) => onBleedChange?.(parseFloat(e.target.value) || 0)}
              className="w-16 bg-slate-50 text-sm text-slate-700 outline-none border border-[#D1E1EF] rounded px-2 py-1"
            />
            <span className="text-[10px] text-slate-400 font-bold uppercase">mm</span>
          </div>
        </div>

        <div className="w-px h-4 bg-[#D1E1EF]" />

        <button
          onClick={addPage}
          className="flex items-center gap-2 text-sm text-white hover:text-white transition-colors bg-[#1C75BC] hover:bg-[#1664a0] px-3 py-1 rounded"
        >
          <Plus className="w-4 h-4" />
          Add Page
        </button>

        <div className="w-px h-4 bg-[#D1E1EF]" />

      </div>

      {/* Artboards */}
      <div className="flex-1 overflow-auto p-8" onWheel={handleWheel}>
        <div
          className="min-h-full flex flex-col items-center justify-start gap-16 py-16 origin-top transition-transform duration-200 ease-out"
        >
          {pages.map((page) => {
            const totalW = page.width + (bleed * PT_PER_MM * 2);
            const totalH = page.height + (bleed * PT_PER_MM * 2);
            
            return (
              <div key={page.id} className="relative group/page">
                <div
                  className={`bg-white shadow-2xl relative transition-shadow ${
                    activePageId === page.id ? "ring-2 ring-[#1C75BC]" : ""
                  }`}
                  style={{ width: totalW * zoom, height: totalH * zoom }}
                  onClick={() => setActivePageId(page.id)}
                >
                  <FabricCanvas
                    width={totalW}
                    height={totalH}
                    zoom={zoom}
                    onCanvasReady={(canvas) => handleCanvasReady(page.id, canvas)}
                    onCanvasUnmount={() => canvasRefs.current.delete(page.id)}
                  />

                  {/* Loading Overlay */}
                  {loadingPages.has(page.id) && (
                    <div className="absolute inset-0 z-[100] bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center">
                      <div className="w-10 h-10 border-[3px] border-blue-200 border-t-blue-500 rounded-full animate-spin" />
                      <p className="mt-3 text-xs font-semibold text-blue-500 uppercase tracking-widest animate-pulse">Loading Design...</p>
                    </div>
                  )}
                {/* User Editor Style CSS Bleed/Trim Guide Overlay */}
                {showBleedGuides && bleed > 0 && (
                  <div 
                    className="absolute pointer-events-none border-2 border-dashed border-red-500/60 z-50 animate-pulse"
                    style={{
                      left: bleed * PT_PER_MM * zoom,
                      top: bleed * PT_PER_MM * zoom,
                      width: page.width * zoom,
                      height: page.height * zoom,
                    }}
                  >
                    <div className="absolute -top-6 left-0 bg-red-500 text-white text-[10px] px-2 py-0.5 rounded-sm font-bold uppercase tracking-wider shadow-sm" style={{ transform: `scale(${1/Math.max(0.5, zoom)})`, transformOrigin: 'top left' }}>
                      Bleed Area / Trim Line
                    </div>
                  </div>
                )}
                
                {/* Artboard Label */}
                <div className="absolute -top-10 left-0 text-xs text-slate-500 font-medium flex items-center gap-2 z-50 bg-[#E8F1F8] px-2 py-1 rounded group-hover/page:bg-white transition-colors">
                  <input 
                    type="text" 
                    value={page.name}
                    className="bg-transparent border-none focus:ring-1 focus:ring-[#1C75BC] rounded px-1 outline-none font-bold"
                    onChange={(e) => {
                      const newPages = pages.map(p => p.id === page.id ? { ...p, name: e.target.value } : p);
                      setPages(newPages);
                    }}
                  />
                  <span className="text-slate-400 font-normal">
                    {toUser(page.width).toFixed(1)} x {toUser(page.height).toFixed(1)} {unitLabel}
                    {bleed > 0 && <span className="text-[#1C75BC] ml-1"> + {bleed.toFixed(1)}{unitLabel} Bleed</span>}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deletePage(page.id);
                    }}
                    className="p-1 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded opacity-0 group-hover/page:opacity-100 transition-all"
                    title="Delete Page"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Size Modal */}
      {showCustomSizeModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100]">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-80 border border-slate-200">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">
              Custom Canvas Size
            </h3>
            <form onSubmit={handleCustomSizeSubmit}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">
                    Width ({unitLabel})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={customWidth}
                    onChange={(e) => setCustomWidth(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1C75BC] focus:border-transparent"
                    placeholder={`e.g. ${toUser(210).toFixed(1)}`}
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">
                    Height ({unitLabel})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={customHeight}
                    onChange={(e) => setCustomHeight(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1C75BC] focus:border-transparent"
                    placeholder="e.g. 297"
                  />
                </div>
              </div>
              <div className="mt-6 flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => setShowCustomSizeModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1C75BC] hover:bg-[#155a8e] rounded-md transition-colors shadow-sm"
                >
                  Create Page
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Hidden input for Import JSON */}
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept=".json"
        onChange={handleImport}
      />
    </div>
  );
});

Canvas.displayName = "Canvas";
