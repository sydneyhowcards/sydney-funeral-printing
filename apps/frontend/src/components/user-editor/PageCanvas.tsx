/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as fabric from "fabric";
import { ensureFontLoaded, preloadDesignFonts } from "@/lib/font-loader";
import { applyImageBorderRender, applyImageFilters } from "@/lib/editor-canvas";
import { normalizeCanvasUrls, normalizeUploadUrl } from "@/lib/image-url";
import { isSamplePhoto } from "@/lib/sample-photo";
import {
  SHAPE_DEFAULT_COLOR,
  SHAPE_OBJECT_TYPES,
  applyShapeStyle,
  configureLineControls,
  isLineObject,
  syncCornerRadius,
} from "@/lib/shape-utils";

interface PageCanvasProps {
  page: any;
  selectedElement: string | null;
  onElementSelect: (
    id: string,
    position: { x: number; y: number; width: number; height: number },
    isFinal?: boolean,
  ) => void;
  onElementDoubleClick: (
    id: string,
    position: { x: number; y: number; width: number; height: number },
    fabricObj?: fabric.Object,
  ) => void;
  onCanvasReady?: (canvas: fabric.Canvas) => void;
  zoom?: number;
  /** Bleed value in mm. 0 = no bleed. Defaults to 0. */
  bleedMm?: number;
  showBleedGuides?: boolean;
  /** A customer is editing: show the pop-up hints, and ask for their photo on a sample. Off in the admin. */
  customerHints?: boolean;
  /** Explain how to change the wording, until they have done it a couple of times. */
  explainText?: boolean;
  /** Which edge is the fold when this page is shown beside its partner. That edge is cut at the trim line. */
  foldSide?: "left" | "right";
}

export function PageCanvas({
  page,
  selectedElement,
  onElementSelect,
  onElementDoubleClick,
  onCanvasReady,
  zoom = 1,
  bleedMm = 5,
  showBleedGuides = true,
  customerHints = false,
  explainText = true,
  foldSide,
}: PageCanvasProps) {
  const canvasEl = useRef<HTMLCanvasElement>(null);
  const fabricCanvasRef = useRef<fabric.Canvas | null>(null);

  const isReadyRef = useRef(false);
  // When objects are loaded from canvasData (via loadFromJSON), their positions
  // are already correct — the sync effect should NOT add bleedPt offset again.
  const loadedFromCanvasDataRef = useRef(false);
  const [canvasLoading, setCanvasLoading] = useState(true);
  const [hoveredObject, setHoveredObject] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
    type: string;
    isSample: boolean;
  } | null>(null);
  
  // True while any movable object extends past the trim line into the bleed.
  // Forces the bleed area visible even when the guides toggle is off.
  const [objectInBleed, setObjectInBleed] = useState(false);

  const PT_PER_MM = 72 / 25.4;
  const bleedPt = bleedMm * PT_PER_MM;
  // Fabric listeners are registered once per page, so read live values via refs.
  const trimRef = useRef({ bleedPt, width: page.width || 595.3, height: page.height || 841.9, foldSide });
  const zoomRef = useRef(zoom);
  useEffect(() => {
    trimRef.current = { bleedPt, width: page.width || 595.3, height: page.height || 841.9, foldSide };
    zoomRef.current = zoom;
  }, [bleedPt, page.width, page.height, foldSide, zoom]);

  // Use refs for callbacks to avoid stale closures in fabric listeners
  const onElementSelectRef = useRef(onElementSelect);
  const onElementDoubleClickRef = useRef(onElementDoubleClick);

  useEffect(() => {
    onElementSelectRef.current = onElementSelect;
    onElementDoubleClickRef.current = onElementDoubleClick;
  }, [onElementSelect, onElementDoubleClick]);

  const styleControls = useCallback((obj: any) => {
    if (!obj.controls) return;
    
    // In Fabric 7, controls are shared by reference. 
    // To have different colors for different controls on the same object,
    // we need to make sure we're not overwriting shared prototype controls.
    obj.controls = { ...obj.controls };

    const cornerColor = "#f97316"; // Orange for Scaling
    const rotationColor = "#22c55e"; // Green for Rotation
    const sideColor = "#ffffff";    // White for Stretching
    const sideStroke = "#3b82f6";   // Blue outline for sides
    
    const corners = ["tl", "tr", "bl", "br"];
    const middles = ["ml", "mt", "mr", "mb"];
    
    // Set general border style
    obj.set({
      transparentCorners: false,
      cornerSize: 10,
      cornerStyle: "rect",
      borderColor: cornerColor,
      borderDashArray: [4, 4],
    });

    // Explicitly set corner handles to Orange
    corners.forEach(key => {
      if (obj.controls[key]) {
        obj.controls[key] = Object.create(obj.controls[key]);
        obj.controls[key].cornerColor = cornerColor;
        obj.controls[key].cornerStrokeColor = cornerColor;
      }
    });

    // Explicitly set middle handles to White with Blue stroke
    middles.forEach(key => {
      if (obj.controls[key]) {
        obj.controls[key] = Object.create(obj.controls[key]);
        obj.controls[key].cornerColor = sideColor;
        obj.controls[key].cornerStrokeColor = sideStroke;
      }
    });
    
    // Set rotation handle to Green
    if (obj.controls.mtr) {
      obj.controls.mtr = Object.create(obj.controls.mtr);
      obj.controls.mtr.cornerColor = rotationColor;
      obj.controls.mtr.cornerStrokeColor = rotationColor;
      obj.controls.mtr.withConnection = true;
    }

    configureLineControls(obj);
    obj.setCoords();
  }, []);

  useEffect(() => {
    if (!canvasEl.current) return;
    isReadyRef.current = false;
    setCanvasLoading(true);
    let disposed = false;

    // Initialize fabric canvas with bleed
    const canvasWidth = (page.width || 595.3) + (bleedPt * 2);
    const canvasHeight = (page.height || 841.9) + (bleedPt * 2);

    const canvas = new fabric.Canvas(canvasEl.current, {
      width: canvasWidth,
      height: canvasHeight,
      backgroundColor: page.backgroundColor || "#ffffff",
      preserveObjectStacking: true,
      selection: true,
      selectionKey: "shiftKey",
    });

    fabricCanvasRef.current = canvas;

    // Objects added from outside PageCanvas (Add Text / Add Shape in the
    // editor) also get the editor's handle styling and line-specific controls.
    canvas.on("object:added", (e) => {
      if (e.target) styleControls(e.target);
    });

    if (onCanvasReady) {
      onCanvasReady(canvas);
    }

    // Load canvas data if available
    // Store canvasData in a local variable so it's not affected by React re-renders
    const canvasDataToLoad = page.canvasData
      ? normalizeCanvasUrls(page.canvasData)
      : null;
    // Also used by undo and redo, which put a whole page back exactly as it was.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const loadCanvasData = async (canvasDataToLoad: any) => {
        if (disposed || !fabricCanvasRef.current) return;
        loadedFromCanvasDataRef.current = true;
        isReadyRef.current = false;
        (canvas as any).__ready = false;

        // Load all fonts FIRST so Fabric has correct metrics during loadFromJSON
        try {
          await preloadDesignFonts([page]);
        } catch (fontErr) {
          console.warn("[PageCanvas] Warning preloading fonts:", fontErr);
        }
        if (disposed || !fabricCanvasRef.current) return;
        
        await canvas.loadFromJSON(canvasDataToLoad).then(() => {
          // Guard: if the canvas was disposed while loadFromJSON was resolving, bail out
          if (disposed || !fabricCanvasRef.current) return;
          
          const canvasObjects = canvas.getObjects();
          const jsonObjects = canvasDataToLoad.objects || [];

          // Helper to recursively assign IDs and properties
          const processObjects = (fabObjs: any[], jsonObjs: any[], parentId?: string) => {
            fabObjs.forEach((obj: any, index: number) => {
              const jsonObj = jsonObjs[index] || {};

              // Sync ID from JSON if missing on Fabric object
              if (!obj.id && jsonObj.id) {
                obj.id = jsonObj.id;
              }

              // Assign a unique DETERMINISTIC ID if still missing
              if (!obj.id) {
                obj.id = parentId ? `${parentId}-${index}` : `obj-${index}`;
              }

              // Ensure the ID is set as a property that Fabric's get('id') can see
              if (obj.set) {
                obj.set("id", obj.id);
              }

              // Check lock from raw JSON AND from the live Fabric object
              // (Fabric's loadFromJSON restores lockMovementX on the instance)
              const isJsonLocked = !!jsonObj.lockMovementX || !!obj.lockMovementX;
              obj.set({
                hasControls: !isJsonLocked && jsonObj.selectable !== false,
                lockScalingFlip: true,
                editable: false,
                // Respect lock properties from JSON
                selectable: !isJsonLocked && jsonObj.selectable !== false,
                evented: !isJsonLocked && jsonObj.evented !== false,
                // Preserve lock state set in the admin editor
                lockMovementX: isJsonLocked,
                lockMovementY: isJsonLocked,
                lockRotation: isJsonLocked,
                lockScalingX: isJsonLocked,
                lockScalingY: isJsonLocked,
              });

              styleControls(obj);

              if (obj.type === "image" || obj.type === "Image" || obj.type === "FabricImage") {
                const el = (page.elements || []).find((e: any) => e.id === obj.id);
                const isOval = Boolean(
                  jsonObj.isOval ??
                  (obj as any).isOval ??
                  el?.isOval ??
                  ((obj as any).clipPath && ['ellipse', 'circle'].includes((obj as any).clipPath?.type?.toLowerCase())) ??
                  (jsonObj.clipPath && ['ellipse', 'circle'].includes(jsonObj.clipPath?.type?.toLowerCase()))
                );
                const borderWidth = Number(
                  jsonObj.customBorderWidth ??
                  jsonObj.borderWidth ??
                  (obj as any).customBorderWidth ??
                  (obj as any).borderWidth ??
                  el?.borderWidth ??
                  (jsonObj.stroke && jsonObj.strokeWidth ? jsonObj.strokeWidth : ((obj as any).stroke && (obj as any).strokeWidth ? (obj as any).strokeWidth : 0))
                ) || 0;
                const borderColor = String(
                  jsonObj.customBorderColor ??
                  jsonObj.borderColor ??
                  (obj as any).customBorderColor ??
                  (obj as any).borderColor ??
                  el?.borderColor ??
                  jsonObj.stroke ??
                  (obj as any).stroke ??
                  "#000000"
                );

                (obj as any).isOval = isOval;
                (obj as any).customBorderWidth = borderWidth;
                (obj as any).customBorderColor = borderColor;

                if (isOval && !obj.clipPath) {
                  obj.clipPath = new fabric.Ellipse({
                    rx: obj.width! / 2,
                    ry: obj.height! / 2,
                    originX: 'center',
                    originY: 'center',
                  });
                }

                if (borderWidth > 0 && obj.strokeWidth) {
                  obj.set({ strokeWidth: 0 });
                }

                applyImageBorderRender(obj);
                if (obj.filters && obj.filters.length > 0 && typeof obj.applyFilters === 'function') {
                  obj.applyFilters();
                }
              }

              const nestedFabObjects =
                obj._objects || (obj.getObjects && obj.getObjects());
              if (nestedFabObjects && jsonObj.objects) {
                processObjects(nestedFabObjects, jsonObj.objects, obj.id);
              }
            });
          };

          processObjects(canvasObjects, jsonObjects);
          
          // Fonts are already loaded (pre-loaded above). Do a safety pass to
          // force Fabric to recalculate text metrics with the now-loaded fonts,
          // preserving all spatial properties.
          const refreshTextMetrics = (objects: fabric.Object[]) => {
            objects.forEach((obj: any) => {
              if (obj.type === "text" || obj.type === "IText" || obj.type === "textbox" || obj.type === "iText") {
                // Preserve ALL spatial properties before font refresh
                const savedLeft = obj.left;
                const savedTop = obj.top;
                const savedWidth = obj.width;
                const currentFont = (obj as any).fontFamily;
                const currentAlign = (obj as any).textAlign;
                const savedOriginX = obj.originX;
                const savedOriginY = obj.originY;

                // Force Fabric to clear its font cache and recalculate metrics
                obj.set('fontFamily', 'Arial');
                obj.set('fontFamily', currentFont);

                // Restore preserved properties
                obj.set({
                  left: savedLeft,
                  top: savedTop,
                  width: savedWidth,
                  textAlign: currentAlign,
                  originX: savedOriginX,
                  originY: savedOriginY,
                });
                obj.setCoords();
              }
              const nested = obj._objects || (obj.getObjects && obj.getObjects());
              if (nested) refreshTextMetrics(nested);
            });
          };
          refreshTextMetrics(canvasObjects);
          
          // Reactive listener: if web fonts finish downloading shortly after,
          // refresh text metrics and re-render canvas so the style is guaranteed.
          if (typeof document !== "undefined" && "fonts" in document) {
            document.fonts.ready.then(() => {
              if (disposed || !fabricCanvasRef.current) return;
              refreshTextMetrics(fabricCanvasRef.current.getObjects());
              fabricCanvasRef.current.requestRenderAll();
            }).catch(() => {});
          }
          
          // Restore canvas dimensions in case loadFromJSON overwrote them
          canvas.setDimensions({
            width: ((page.width || 595.3) + (bleedPt * 2)) * zoomRef.current,
            height: ((page.height || 841.9) + (bleedPt * 2)) * zoomRef.current
          });
          canvas.setZoom(zoomRef.current);

          // Ensure background color is maintained even if JSON lacks it
          if (!canvas.backgroundColor || canvas.backgroundColor === "transparent") {
            canvas.backgroundColor = page.backgroundColor || "#ffffff";
          }

          // Fabric.js bleed guides removed in favor of DOM overlay
          canvas.calcOffset();
          canvas.renderAll();
          
          // Give it a tiny bit of time for images to settle before starting sync
          setTimeout(() => {
            if (!fabricCanvasRef.current || disposed) return;
            isReadyRef.current = true;
            (canvas as any).__ready = true;
            setCanvasLoading(false);
          }, 100);
        }).catch((err: any) => {
          if (!disposed) {
            console.error('[PageCanvas] loadFromJSON error:', err);
            isReadyRef.current = true;
            (canvas as any).__ready = true;
            setCanvasLoading(false);
          }
        });
    };
    (canvas as any).__load = loadCanvasData;

    if (canvasDataToLoad) {
      loadedFromCanvasDataRef.current = true;
      // Use a small delay to let React settle, then load fonts, then loadFromJSON
      const loadTimer = setTimeout(() => loadCanvasData(canvasDataToLoad), 50);

      // Store timer ref for cleanup
      (canvas as any).__loadTimer = loadTimer;
    } else {
      setTimeout(() => {
        if (!disposed) {
          isReadyRef.current = true;
          (canvas as any).__ready = true;
          setCanvasLoading(false);
        }
      }, 0);
    }

    // Handle object selection
    canvas.on("selection:created", (e) => {
      const obj = canvas.getActiveObject();
      if (obj) {
        handleObjectSelection(obj);
      }
    });

    canvas.on("selection:updated", (e) => {
      const obj = canvas.getActiveObject();
      if (obj) {
        handleObjectSelection(obj);
      }
    });

    canvas.on("selection:cleared", () => {
      onElementSelectRef.current("", { x: 0, y: 0, width: 0, height: 0 });
    });

    canvas.on("mouse:over", (e) => {
      const obj = e.target as any;
      if (!obj) return;

      const objType = (obj.type || "").toLowerCase().replace("-", ""); // Fabric says "i-text"
      if (
        objType === "text" ||
        objType === "itext" ||
        objType === "textbox" ||
        objType === "image" ||
        SHAPE_OBJECT_TYPES.includes(objType)
      ) {
        const bound = obj.getBoundingRect();
        // No label for a background: it would show wherever the mouse goes.
        if (objType === "image" && bound.width * canvas.getZoom() >= canvas.getWidth() * 0.9 && bound.height * canvas.getZoom() >= canvas.getHeight() * 0.9) return;
        setHoveredObject({
          x: bound.left,
          y: bound.top,
          width: bound.width,
          height: bound.height,
          type: objType,
          isSample: isSamplePhoto(obj.getSrc?.()),
        });
      }
    });

    canvas.on("mouse:out", () => {
      setHoveredObject(null);
    });

    canvas.on("mouse:dblclick", (e) => {
      let obj = e.target as any;
      if (!obj) return;

      if (obj.type === "group") {
        const children = obj._objects || (obj.getObjects && obj.getObjects());
        if (children && children.length > 0) {
          const textChild = children.find((child: any) => {
            const t = (child.type || "").toLowerCase();
            return (
              t === "text" || t === "itext" || t === "textbox" || t === "image" || SHAPE_OBJECT_TYPES.includes(t)
            );
          });
          if (textChild) {
            obj = textChild;
          }
        }
      }

      const objType = (obj.type || "").toLowerCase();
      if (
        objType !== "text" &&
        objType !== "itext" &&
        objType !== "textbox" &&
        objType !== "image" &&
        !SHAPE_OBJECT_TYPES.includes(objType)
      ) {
        return;
      }

      const bound = obj.getBoundingRect();
      const currentZoom = canvas.getZoom();
      const id = obj.type.toLowerCase() === "activeselection" ? "__selection__" : (obj as any).id || "unknown";

      onElementDoubleClickRef.current(
        id,
        {
          x: bound.left / currentZoom,
          y: bound.top / currentZoom,
          width: bound.width / currentZoom,
          height: bound.height / currentZoom,
        },
        obj,
      );
    });

    // Handle object modifications (moving, scaling)
    canvas.on("object:moving", (e) => {
      const obj = e.target;
      if (obj) {
        handleObjectSelection(obj, false);
      }
    });

    canvas.on("object:scaling", (e) => {
      const obj = e.target;
      if (obj) {
        // Keep rounded corners circular while stretching a square.
        syncCornerRadius(obj);
        handleObjectSelection(obj, false);
      }
    });

    canvas.on("object:modified", (e) => {
      const obj = e.target;
      if (obj) {
        handleObjectSelection(obj, true);
      }
    });

    // Reveal the bleed while the selected object crosses the trim line.
    // Runs after every render so it also catches selection changes, modal
    // edits and other programmatic changes that never fire object:* events.
    const TOLERANCE_PT = 0.5; // ignore objects sitting exactly on the trim line
    let lastInBleed = false;
    const updateObjectInBleed = () => {
      const { bleedPt: b, width: trimW, height: trimH, foldSide: fold } = trimRef.current;
      let inBleed = false;
      if (b > 0) {
        // Only the current selection counts: the bleed shows while the customer
        // is working with an object that crosses the trim line, and hides when
        // it is deselected or moved back inside. Selection changes re-render
        // the canvas, so this re-runs on select / deselect too.
        for (const obj of canvas.getActiveObjects()) {
          const anyObj = obj as any;
          // Locked template elements (e.g. full-bleed decorations) are meant to
          // extend into the bleed and must not reveal it.
          if (!obj.visible || anyObj.lockMovementX || obj.selectable === false) continue;
          if (typeof anyObj.id === "string" && anyObj.id.startsWith("bleed-")) continue;
          // calcACoords is in scene (unzoomed) coordinates and always fresh,
          // unlike aCoords which can be stale after programmatic set().
          const { tl, tr, br, bl } = obj.calcACoords();
          const xs = [tl.x, tr.x, br.x, bl.x];
          const ys = [tl.y, tr.y, br.y, bl.y];
          if (
            // Crossing the fold is not running off the card
            (fold !== "left" && Math.min(...xs) < b - TOLERANCE_PT) ||
            Math.min(...ys) < b - TOLERANCE_PT ||
            (fold !== "right" && Math.max(...xs) > trimW + b + TOLERANCE_PT) ||
            Math.max(...ys) > trimH + b + TOLERANCE_PT
          ) {
            inBleed = true;
            break;
          }
        }
      }
      if (inBleed !== lastInBleed) {
        lastInBleed = inBleed;
        setObjectInBleed(inBleed);
      }
    };
    canvas.on("after:render", updateObjectInBleed);

    const handleObjectSelection = (obj: fabric.Object, isFinal: boolean = false) => {
      const bound = obj.getBoundingRect();
      const currentZoom = canvas.getZoom();
      // Ensure we get the ID from the object, checking custom properties if needed
      const id = obj.type.toLowerCase() === "activeselection" ? "__selection__" : (obj as any).id || (obj.get && (obj.get as any)("id"));
      console.log("Object selected in canvas:", obj.type, "ID:", id);

      onElementSelectRef.current(id || "unknown", {
        x: (bound.left / currentZoom) - bleedPt,
        y: (bound.top / currentZoom) - bleedPt,
        width: bound.width / currentZoom,
        height: bound.height / currentZoom,
      }, isFinal);
    };

    return () => {
      disposed = true;
      // Clear any pending loadFromJSON timer
      if ((canvas as any).__loadTimer) {
        clearTimeout((canvas as any).__loadTimer);
      }
      canvas.dispose();
    };
  }, [page.id, bleedMm]); // Re-initialize on page ID change or bleed change

  // Handle external updates to the canvas (e.g. from modals)
  useEffect(() => {
    let aborted = false;
    if (!fabricCanvasRef.current) return;

    const canvas = fabricCanvasRef.current;
    loadedFromCanvasDataRef.current = Boolean(page.canvasData);

    // CRITICAL: If page.elements is defined, it is our source of truth for what SHOULD exist.
    if (!page.elements) return;

    // Simple sync: find objects in canvas and update them based on page elements
    const syncElements = async () => {
      if (aborted || !fabricCanvasRef.current || !isReadyRef.current) return;

      let needsRender = false;
      const canvas = fabricCanvasRef.current;
      const currentObjects = canvas.getObjects();

      const orderedIds = page.elements.map((element: { id: string }) => element.id);
      const orderOf = (obj: fabric.FabricObject) => {
        const id = (obj as typeof obj & { id?: string }).id;
        const idx = id ? orderedIds.indexOf(id) : -1;
        return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
      };
      const orderedObjects = [...currentObjects].sort((a, b) => orderOf(a) - orderOf(b));
      orderedObjects.forEach((object, index) => canvas.moveObjectTo(object, index));
      // Collect ALL valid IDs from page.elements, including any nested IDs if they were expanded
      const elementIds = new Set(
        page.elements.map((el: any) => el.id).filter(Boolean),
      );

      // Pre-load fonts before applying properties
      const fontsToLoad = new Set<string>();
      page.elements.forEach((el: any) => {
        if ((el.type === "text" || el.type === "IText" || el.type === "textbox" || el.type === "iText") && el.fontFamily) {
          fontsToLoad.add(el.fontFamily);
        }
      });
      if (fontsToLoad.size > 0) {
        await Promise.all(Array.from(fontsToLoad).map(font => ensureFontLoaded(font)));
      }

      // Check aborted again after await
      if (aborted || !fabricCanvasRef.current) return;

      // Safety check: Don't remove if elementIds are not populated yet
      if (page.elements.length > 0 && elementIds.size === 0) {
        console.warn("Sync trace: elements exists but IDs are missing. Skipping sync to prevent data loss.");
        return;
      }

      // 1. Remove objects from canvas ONLY if they have an ID and that ID is definitely not in state.
      // We skip objects without IDs to avoid deleting internal Fabric objects or temporary layers.
      // IMPORTANT: We only do this if the number of elements in state has actually decreased,
      // to prevent mass-deletion during initial load or unrelated state updates.
      const canvasObjects = canvas.getObjects();

      // Safety check: if elementIds is empty but we have canvas objects,
      // it might mean the state hasn't loaded yet. Don't clear the canvas.
      if (elementIds.size === 0 && canvasObjects.length > 0) {
        console.warn(
          "Sync: elementIds is empty but canvas has objects. Skipping removal for safety.",
        );
      } else {
        canvasObjects.forEach((obj) => {
          const id = obj.type.toLowerCase() === "activeselection" ? "__selection__" : (obj as any).id || (obj.get && obj.get("id"));

          // Only process objects with a tracking ID
          if (id && id !== "unknown") {
            const existsInState = elementIds.has(id);

            if (!existsInState) {
              // Check if it's a child of a group that might still be in state
              let parent = obj.group;
              let parentInState = false;
              while (parent) {
                const parentId =
                  (parent as any).id || (parent.get && parent.get("id"));
                if (parentId && elementIds.has(parentId)) {
                  parentInState = true;
                  break;
                }
                parent = parent.group;
              }

              if (!parentInState) {
                console.log(
                  "Sync: Removing object from canvas that was deleted from state:",
                  id,
                );
                canvas.remove(obj);
                needsRender = true;
              }
            }
          }
        });
      }

      // Helper to find object by ID recursively
      const findObjectById = (
        objects: fabric.FabricObject[],
        id: string,
      ): fabric.FabricObject | null => {
        for (const obj of objects) {
          if ((obj as any).id === id) return obj;
          if ((obj as any)._objects) {
            const found = findObjectById((obj as any)._objects, id);
            if (found) return found;
          }
        }
        return null;
      };

      for (const el of page.elements) {
        if (aborted || !fabricCanvasRef.current) break;

        const obj = findObjectById(canvas.getObjects(), el.id);
        if (obj) {
          needsRender = true;

          // Sync position, rotation and scale (Universal for all objects)
          const isPosClose = (a: number, b: number) => Math.abs(a - b) < 0.1;
          const rotationChanged = el.rotation !== undefined && !isPosClose(obj.angle || 0, el.rotation || 0);
          const positionChanged = 
            !isPosClose(obj.left || 0, el.left || 0) || 
            !isPosClose(obj.top || 0, el.top || 0) || 
            rotationChanged ||
            (el.scaleX !== undefined && !isPosClose(obj.scaleX || 1, el.scaleX)) ||
            (el.scaleY !== undefined && !isPosClose(obj.scaleY || 1, el.scaleY));

          const isActive = canvas.getActiveObjects().includes(obj);

          // Always synchronize external rotation updates (e.g. from photo/shape editor modals) around center
          if (rotationChanged) {
            const center = obj.getCenterPoint();
            obj.set({ angle: el.rotation || 0 });
            obj.setPositionByOrigin(center, "center", "center");
            obj.setCoords();
            needsRender = true;
          }

          if (positionChanged && !isActive) {
            // If objects were loaded from canvasData (via loadFromJSON), their
            // positions are already in absolute canvas coordinates (including
            // bleed offset). Don't add bleedPt again or we'll double-offset.
            const offsetX = loadedFromCanvasDataRef.current ? 0 : bleedPt;
            const offsetY = loadedFromCanvasDataRef.current ? 0 : bleedPt;
            obj.set({
              left: (el.left ?? 0) + offsetX,
              top: (el.top ?? 0) + offsetY,
              scaleX: el.scaleX ?? obj.scaleX,
              scaleY: el.scaleY ?? obj.scaleY,
            });
            if (!rotationChanged) {
              obj.set({ angle: el.rotation ?? obj.angle });
            }
            obj.setCoords();
            needsRender = true;
          }

          // Sync visibility
          const isVisible = el.visible !== false;
          if (obj.visible !== isVisible) {
            obj.set("visible", isVisible);
            if (!isVisible && canvas.getActiveObjects().includes(obj)) {
              canvas.discardActiveObject();
            }
          }

          // Sync lock state from element
          const isLocked = !!el.locked;
          obj.set({
            lockMovementX: isLocked,
            lockMovementY: isLocked,
            lockRotation: isLocked,
            lockScalingX: isLocked,
            lockScalingY: isLocked,
            selectable: !isLocked,
            evented: !isLocked,
          });
          needsRender = true;

          if (
            el.type === "text" ||
            el.type === "IText" ||
            el.type === "textbox" ||
            el.type === "iText"
          ) {
            // Preserve spatial properties that initDimensions can corrupt
            const savedLeft = obj.left;
            const savedTop = obj.top;
            const savedOriginX = (obj as any).originX;
            const savedOriginY = (obj as any).originY;
            const savedWidth = el.width || (obj as any).width;

            (obj as any).set({
              text: el.content,
              fill: el.color,
              fontSize: el.fontSize,
              fontFamily: el.fontFamily,
              fontWeight: el.bold ? "bold" : "normal",
              fontStyle: el.italic ? "italic" : "normal",
              underline: el.underline,
              textAlign: el.align,
              lineHeight: el.lineHeight || 1.2,
              width: savedWidth,
            });
            if ((obj as any).initDimensions) {
              (obj as any).initDimensions();
            }
            // Restore spatial properties after initDimensions
            (obj as any).set({
              left: savedLeft,
              top: savedTop,
              width: savedWidth,
              textAlign: el.align,
              originX: savedOriginX,
              originY: savedOriginY,
            });
            obj.setCoords();
          } else if (el.type === "image" || el.type === "Image") {
            const imageObj = obj as fabric.FabricImage;

            // Update source if changed
            const currentSrc =
              (imageObj as any).getSrc?.() ||
              (imageObj as any)._element?.src ||
              (imageObj as any).src;

            // Use a more robust check for data URLs or just check if it's a different string
            const normalizedElUrl = normalizeUploadUrl(el.url);
            if (normalizedElUrl && normalizeUploadUrl(currentSrc) !== normalizedElUrl) {
              console.log("Updating image source for", el.id);
              try {
                // In Fabric 7, we can use fabric.util.loadImage
                const imgElement = await fabric.util.loadImage(normalizedElUrl, {
                  crossOrigin: "anonymous",
                });
                
                if (aborted || !fabricCanvasRef.current) return;

                imageObj.setElement(imgElement);
                imageObj.set({
                  cropX: 0,
                  cropY: 0,
                  width: imgElement.width,
                  height: imgElement.height,
                  ...el.photoCrop,
                });
                if ((imageObj as any).isOval) {
                  imageObj.clipPath = new fabric.Ellipse({
                    rx: imageObj.width! / 2,
                    ry: imageObj.height! / 2,
                    originX: "center",
                    originY: "center",
                  });
                }

                // If the object is in a group, we need to mark the group as dirty
                let parent = imageObj.group;
                while (parent) {
                  parent.set({ dirty: true });
                  parent = parent.group;
                }

                needsRender = true;
              } catch (err) {
                console.error("Error updating image source:", err);
              }
            }

            // ALWAYS sync scale/size if available in state, regardless of source changes
            if (el.width && el.height) {
              const targetScaleX = el.scaleX ?? el.width / imageObj.width!;
              const targetScaleY = el.scaleY ?? el.height / imageObj.height!;

              console.log("Syncing image size:", el.id, {
                targetScaleX,
                targetScaleY,
              });

              imageObj.set({ scaleX: targetScaleX, scaleY: targetScaleY });
              imageObj.setCoords();
              needsRender = true;
            }

            // Sync rotation around center if changed in state
            if (el.rotation !== undefined && Math.abs((imageObj.angle || 0) - el.rotation) > 0.1) {
              const center = imageObj.getCenterPoint();
              imageObj.set({ angle: el.rotation });
              imageObj.setPositionByOrigin(center, "center", "center");
              imageObj.setCoords();
              needsRender = true;
            }

            // Apply filters (brightness, contrast, saturation, ghosting)
            applyImageFilters(imageObj, el);

            // Apply oval shape (clipPath)
            if (el.isOval) {
              const rx = imageObj.width! / 2;
              const ry = imageObj.height! / 2;
              imageObj.clipPath = new fabric.Ellipse({
                rx,
                ry,
                originX: 'center',
                originY: 'center',
              });
            } else {
              imageObj.clipPath = undefined;
            }

            (imageObj as any).isOval = el.isOval;
            (imageObj as any).customBorderWidth = el.borderWidth;
            (imageObj as any).customBorderColor = el.borderColor;
            applyImageBorderRender(imageObj);

            imageObj.setCoords();
            needsRender = true;
          } else if (el.type === "shape") {
            const patternSrc = normalizeUploadUrl(el.patternSource);
            if (el.isPattern && patternSrc) {
              // Try to load the pattern image
              fabric.util.loadImage(patternSrc, { crossOrigin: "anonymous" }).then((imgElement) => {
                if (aborted || !fabricCanvasRef.current) return;
                
                const iw = imgElement.width || (imgElement as any).naturalWidth || 1;
                const ih = imgElement.height || (imgElement as any).naturalHeight || 1;
                const sw = obj.width || 100;
                const sh = obj.height || 100;
                const sx = Math.abs(obj.scaleX || 1);
                const sy = Math.abs(obj.scaleY || 1);
                
                const finalW = sw * sx;
                const finalH = sh * sy;
                const coverScale = Math.max(finalW / iw, finalH / ih);
                
                const pZoom = el.patternZoom || 1;
                const psx = (coverScale * pZoom) / sx;
                const psy = (coverScale * pZoom) / sy;
                
                const pOffX = el.patternOffsetX || 0;
                const pOffY = el.patternOffsetY || 0;
                const tx = ((sw - (iw * psx)) / 2) + pOffX;
                const ty = ((sh - (ih * psy)) / 2) + pOffY;

                const pattern = new fabric.Pattern({
                  source: imgElement as any,
                  repeat: 'no-repeat',
                  patternTransform: [psx, 0, 0, psy, tx, ty]
                });
                
                (obj as any).set({ fill: pattern });
                obj.setCoords();
                if (canvas) canvas.requestRenderAll();
              }).catch(err => {
                console.error("Error loading pattern image:", err);
                (obj as any).set({ fill: el.fill || "#3b82f6" });
              });
            } else if (!isLineObject(obj)) {
              // Only plain colours here — after a canvas snapshot el.fill may
              // be a serialised pattern object, which handled above or ignored.
              if (typeof el.fill === "string" || el.fill === undefined) {
                (obj as any).set({
                  fill: el.fill || SHAPE_DEFAULT_COLOR,
                });
              }
            }
            applyShapeStyle(obj, el);
            if (el.rotation !== undefined && Math.abs(((obj as any).angle || 0) - el.rotation) > 0.1) {
              const center = obj.getCenterPoint();
              obj.set({ angle: el.rotation });
              obj.setPositionByOrigin(center, "center", "center");
            }
            obj.setCoords();
            needsRender = true;
          }

        } else {
          // If object NOT found, it means it's a new element (e.g. from Paste)
          // We need to create it and add it to the canvas.
          if (
            el.type === "text" ||
            el.type === "IText" ||
            el.type === "textbox" ||
            el.type === "iText"
          ) {
            const textObj = new fabric.IText(el.content || "", {
              id: el.id,
              left: (el.left ?? 0) + bleedPt,
              top: (el.top ?? 0) + bleedPt,
              fill: el.color || "#000000",
              fontSize: el.fontSize || 20,
              fontFamily: el.fontFamily || "Arial",
              fontWeight: el.bold ? "bold" : "normal",
              fontStyle: el.italic ? "italic" : "normal",
              underline: el.underline || false,
              textAlign: el.align || "left",
              lineHeight: el.lineHeight || 1.2,
              scaleX: el.scaleX || 1,
              scaleY: el.scaleY || 1,
              angle: el.rotation || 0,
              lockMovementX: !!el.locked,
              lockMovementY: !!el.locked,
              lockRotation: !!el.locked,
              lockScalingX: !!el.locked,
              lockScalingY: !!el.locked,
              selectable: !el.locked,
              evented: !el.locked,
            } as any);
            styleControls(textObj);
            canvas.add(textObj);
            needsRender = true;
          } else if (el.type === "image" || el.type === "Image") {
            const normalizedElUrl = normalizeUploadUrl(el.url);
            if (normalizedElUrl) {
              try {
                const imgElement = await fabric.util.loadImage(normalizedElUrl, {
                  crossOrigin: "anonymous",
                });
                
                if (aborted || !fabricCanvasRef.current) return;

                const imageObj = new fabric.FabricImage(imgElement, {
                  id: el.id,
                  left: (el.left ?? 0) + bleedPt,
                  top: (el.top ?? 0) + bleedPt,
                  angle: el.rotation || 0,
                  scaleX: el.scaleX || el.width / imgElement.width || 1,
                  scaleY: el.scaleY || el.height / imgElement.height || 1,
                  ...el.photoCrop,
                  lockMovementX: !!el.locked,
                  lockMovementY: !!el.locked,
                  lockRotation: !!el.locked,
                  lockScalingX: !!el.locked,
                  lockScalingY: !!el.locked,
                  selectable: !el.locked,
                  evented: !el.locked,
                } as any);

                if (el.isOval) {
                  imageObj.clipPath = new fabric.Ellipse({
                    rx: imageObj.width! / 2,
                    ry: imageObj.height! / 2,
                    originX: 'center',
                    originY: 'center',
                  });
                }
                (imageObj as any).isOval = el.isOval;
                (imageObj as any).customBorderWidth = el.borderWidth;
                (imageObj as any).customBorderColor = el.borderColor;
                applyImageBorderRender(imageObj);
                applyImageFilters(imageObj, el);

                styleControls(imageObj);
                canvas.add(imageObj);
                needsRender = true;
              } catch (err) {
                console.error("Error adding image during sync:", err);
              }
            }
          } else if (el.type === "shape") {
            let shape: fabric.FabricObject;
            const commonProps = {
              id: el.id,
              left: (el.left ?? 0) + bleedPt,
              top: (el.top ?? 0) + bleedPt,
              fill: typeof el.fill === "string" ? el.fill : SHAPE_DEFAULT_COLOR,
              angle: el.rotation || 0,
              scaleX: el.scaleX || 1,
              scaleY: el.scaleY || 1,
              lockMovementX: !!el.locked,
              lockMovementY: !!el.locked,
              lockRotation: !!el.locked,
              lockScalingX: !!el.locked,
              lockScalingY: !!el.locked,
              selectable: !el.locked,
              evented: !el.locked,
            };

            if (el.shapeType === "rect") {
              shape = new fabric.Rect({
                ...commonProps,
                width: el.width || 100,
                height: el.height || 100,
              });
            } else if (el.shapeType === "circle") {
              shape = new fabric.Circle({
                ...commonProps,
                radius: (el.width || 100) / 2,
              });
            } else if (el.shapeType === "line") {
              shape = new fabric.Line([0, 0, el.width || 100, 0], commonProps as any);
            } else {
              shape = new fabric.Triangle({
                ...commonProps,
                width: el.width || 100,
                height: el.height || 100,
              });
            }
            applyShapeStyle(shape, el);
            styleControls(shape);
            canvas.add(shape);
            
            if (el.isPattern && el.patternSource) {
              const normalizedPatternSrc = normalizeUploadUrl(el.patternSource);
              if (normalizedPatternSrc) {
              fabric.util.loadImage(normalizedPatternSrc, { crossOrigin: "anonymous" }).then((imgElement) => {
                if (aborted || !fabricCanvasRef.current) return;
                
                const iw = imgElement.width || (imgElement as any).naturalWidth || 1;
                const ih = imgElement.height || (imgElement as any).naturalHeight || 1;
                const sw = shape.width || 100;
                const sh = shape.height || 100;
                const sx = Math.abs(shape.scaleX || 1);
                const sy = Math.abs(shape.scaleY || 1);
                
                const finalW = sw * sx;
                const finalH = sh * sy;
                const coverScale = Math.max(finalW / iw, finalH / ih);
                
                const pZoom = el.patternZoom || 1;
                const psx = (coverScale * pZoom) / sx;
                const psy = (coverScale * pZoom) / sy;
                
                const pOffX = el.patternOffsetX || 0;
                const pOffY = el.patternOffsetY || 0;
                const tx = ((sw - (iw * psx)) / 2) + pOffX;
                const ty = ((sh - (ih * psy)) / 2) + pOffY;

                const pattern = new fabric.Pattern({
                  source: imgElement as any,
                  repeat: 'no-repeat',
                  patternTransform: [psx, 0, 0, psy, tx, ty]
                });
                
                (shape as any).set({ fill: pattern });
                if (canvas) canvas.requestRenderAll();
              }).catch(err => {
                console.error("Error loading pattern image:", err);
              });
              }
            }
            
            needsRender = true;
          }
        }
      }


      if (needsRender && !aborted && fabricCanvasRef.current) {
        canvas.requestRenderAll();
      }
    };

    syncElements();

    return () => {
      aborted = true;
    };
  }, [page.elements, page.id, bleedPt]);

  // Synchronize selection state when element is deselected externally
  useEffect(() => {
    if (fabricCanvasRef.current && !selectedElement) {
      if (fabricCanvasRef.current.getActiveObjects().length > 0) {
        fabricCanvasRef.current.discardActiveObject();
        fabricCanvasRef.current.requestRenderAll();
      }
    }
  }, [selectedElement]);

  // Handle background color sync separately for smoothness
  useEffect(() => {
    if (fabricCanvasRef.current && page.backgroundColor) {
      fabricCanvasRef.current.set("backgroundColor", page.backgroundColor);
      fabricCanvasRef.current.renderAll();
    }
  }, [page.backgroundColor]);


  // Handle zoom changes natively in Fabric
  useEffect(() => {
    if (fabricCanvasRef.current && isReadyRef.current) {
      const canvasWidth = (page.width || 595.3) + (bleedPt * 2);
      const canvasHeight = (page.height || 841.9) + (bleedPt * 2);
      
      fabricCanvasRef.current.setDimensions({
        width: canvasWidth * zoom,
        height: canvasHeight * zoom
      });
      fabricCanvasRef.current.setZoom(zoom);
    }
    // canvasLoading: a page opened while zoomed must pick the zoom up once it has loaded.
  }, [zoom, page.width, page.height, bleedPt, canvasLoading]);

  // The bleed strip is shown when the user turns the guides on, or
  // automatically while any movable object extends into it.
  const bleedVisible = bleedMm > 0 && (showBleedGuides || objectInBleed);
  // Hidden: clip the strip away visually. clip-path does not change layout or
  // the canvas's bounding rect, so Fabric's pointer maths and drags into the
  // bleed keep working, and revealing it mid-drag causes no jump.
  const trimInsetPx = bleedPt * zoom + 1;
  const bleedInsetPx = bleedMm > 0 && !bleedVisible ? trimInsetPx : 0;
  const visibleInset = [
    bleedInsetPx,
    foldSide === "right" ? trimInsetPx : bleedInsetPx,
    bleedInsetPx,
    foldSide === "left" ? trimInsetPx : bleedInsetPx,
  ].map((px) => `${px}px`).join(" ");

  return (
    <div
      className="relative transition-all duration-300 ease-out"
      style={{
        width: ((page.width || 595.3) + (bleedPt * 2)) * zoom + 2,
        height: ((page.height || 841.9) + (bleedPt * 2)) * zoom + 2,
      }}
    >
      {/* Shadow tracks the visible area (card only, or card + bleed) */}
      <div
        className="absolute shadow-sm rounded-sm pointer-events-none transition-[inset] duration-200 ease-out"
        style={{ inset: visibleInset }}
      />
      <div
        className="absolute inset-0 bg-slate-200 p-[1px] rounded-sm transition-[clip-path] duration-200 ease-out"
        style={{ clipPath: `inset(${visibleInset})` }}
      >
      {/* Loading Overlay */}
      {canvasLoading && (
        <div className="absolute inset-0 z-[200] bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center rounded-sm">
          <div className="relative">
            <div className="w-10 h-10 border-[3px] border-blue-200 border-t-blue-500 rounded-full animate-spin" />
          </div>
          <p className="mt-3 text-xs font-semibold text-blue-500 uppercase tracking-widest animate-pulse">Loading Design...</p>
        </div>
      )}
      <div>
        <canvas ref={canvasEl} />
      </div>

      {/* Bleed/Trim Guide Overlay */}
      {bleedVisible && (
        <div 
          className="absolute inset-0 pointer-events-none z-50 flex flex-col"
        >
          {/* Grey Bleed Border overlay */}
          <div 
            className="w-full h-full"
            style={{
              borderWidth: bleedPt * zoom,
              borderColor: 'rgba(0, 0, 0, 0.3)',
              borderStyle: 'solid',
            }}
          >
            {/* Dashed trim line */}
            <div className="w-full h-full border border-dashed border-white/60 mix-blend-difference" />
          </div>
        </div>
      )}
      </div>

      {/* Bleed Information Text */}
      {bleedVisible && foldSide !== "left" && (
        <div className="absolute -bottom-20 left-0 right-0 flex items-center justify-center gap-3 text-[11px] text-slate-500 leading-tight">
          <div className="relative w-7 h-7 bg-slate-300 shrink-0">
             <div className="absolute top-1/4 left-1/4 right-0 bottom-0 bg-slate-100 border-l border-t border-dashed border-slate-500"></div>
          </div>
          <p className="max-w-[180px] text-left">
            The highlighted (grey) area around the card will be largely cut off after printing
          </p>
        </div>
      )}

      {/* Hover Tooltip/Alert */}
      {customerHints && hoveredObject && (explainText || !hoveredObject.type.includes("text")) && (
        <div
          className="absolute z-[100] pointer-events-none transition-all duration-200 ease-out"
          style={{
            left: (hoveredObject.x + hoveredObject.width / 2) * zoom,
            top: hoveredObject.y * zoom - 40,
            transform: "translateX(-50%)",
          }}
        >
          <div className="bg-blue-600/90 backdrop-blur-md text-white text-[11px] font-semibold px-3 py-1.5 rounded-full shadow-lg border border-blue-400/30 flex items-center gap-1.5 animate-in fade-in zoom-in duration-200">
            <span className="w-1.5 h-1.5 bg-blue-200 rounded-full animate-pulse" />
            {hoveredObject.isSample
              ? "Click to add your photo"
              : hoveredObject.type.includes("text")
                ? "Double click to change the words"
                : "Double click to edit"}
          </div>
          {/* Tooltip Arrow */}
          <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-blue-600/90 mx-auto" />
        </div>
      )}
    </div>
  );
}
