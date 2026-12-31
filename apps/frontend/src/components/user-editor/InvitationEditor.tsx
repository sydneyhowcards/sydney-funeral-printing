/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useAuth } from "@/context/AuthContext";
import { buildLoginRedirectUrl, getCurrentBrowserUrl } from "@/lib/auth-redirect";
import { getTemplateIndex } from "@/lib/template-storage";
import { saveUserDesign, updateUserDesign } from "@/lib/user-designs-api";
import { addToCart } from "@/lib/cart-api";
import type { TemplateDesign } from "@/lib/template-storage";
import { categoriesData } from "@/lib/categoriesData";

const getCategoryData = (categoryId?: string, categoryName?: string) => {
  if (!categoryId && !categoryName) return undefined;
  
  const cat = categoriesData.find(c => c.id === categoryId) ||
            categoriesData.find(c => c.name === categoryName);
            
  if (cat) return cat;
  
  const id = categoryId || "";
  const name = (categoryName || "").toLowerCase();
  
  if (id === "cat-174" || name.includes("booklet")) {
    return categoriesData.find(c => c.id === "cat-001");
  }
  if (id === "cat-916" || name.includes("folded")) {
    return categoriesData.find(c => c.id === "cat-002");
  }
  if (id === "cat-357" || name.includes("flat")) {
    return categoriesData.find(c => c.id === "cat-003");
  }
  if (id === "cat-375" || name.includes("bookmark")) {
    return categoriesData.find(c => c.id === "cat-004");
  }
  
  return undefined;
};

import { storeEmbeddedPhotos } from "@/lib/embedded-photos";
import { fillFrame, isSamplePhoto, readPhotoCrop } from "@/lib/sample-photo";
import { uploadMedia } from "@/lib/media-client";
import { clearAuthSession } from "@/lib/auth-token";
import { normalizeCanvasUrls, normalizeUploadUrl } from "@/lib/image-url";
import { toast } from "react-hot-toast";
import { preloadDesignFonts } from "@/lib/font-loader";
import { buildPrintPdf } from "@/lib/print-pdf";
import {
  SHAPE_DEFAULT_COLOR,
  SHAPE_LABELS,
  SHAPE_OBJECT_TYPES,
  applyShapeStyle,
  createShapeObject,
  isLineObject,
  newShapeId,
  readShapeStyle,
  type ShapeKind,
} from "@/lib/shape-utils";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useEditor } from "@/context/EditorContext";
import NextImage from "next/image";
import {
  Type,
  Image as LucideImage,
  Trash2,
  Eye,
  EyeOff,
  AlignLeft,
  AlignRight,
  AlignStartVertical as AlignTop,
  AlignCenterVertical as AlignMiddle,
  AlignEndVertical as AlignBottom,
  AlignCenterHorizontal as CenterHorizontal,
  BringToFront,
  SendToBack,
  Undo2,
  Redo2,
  Copy,
  ClipboardPaste,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Move,
  Palette,
  Square,
  Circle,
  Triangle as TriangleIcon,
  Plus,
  ChevronLeft,
  ChevronRight,
  AlignCenter,
  AlignJustify,
  Grid3X3 as CenterIcon,
  X,
  Sun,
  Minus,
  Settings2,
  Sparkles,
  Download,
  Edit,
  Shapes,
  ChevronDown,
} from "lucide-react";

const SHAPE_MENU_ITEMS: { kind: ShapeKind; Icon: typeof Square }[] = [
  { kind: "rect", Icon: Square },
  { kind: "circle", Icon: Circle },
  { kind: "triangle", Icon: TriangleIcon },
  { kind: "line", Icon: Minus },
];

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import * as fabric from "fabric";
import { matchingContents } from "@/lib/matching-pages";
import { findPartner, foldOverlap, isImage, mirrorPhoto, partnerId, type Spread } from "@/lib/spread-images";
import { pageLabel, pagesInView } from "@/lib/website-editor";
import {
  captureCanvas,
  reorderSelection,
  nudgeSelection,
  applyImageBorderRender,
  centreSelection,
  applyImageFilters,
  extractImageAdjustments,
} from "@/lib/editor-canvas";
import { useDraggable } from "@/hooks/use-draggable";
import { ImageEditModal } from "./ImageEditModal";
import { ImageElement, TextElement, ShapeElement, Page } from "./typs";
import { PageCanvas } from "./PageCanvas";
import { TextEditModal } from "./TextEditModal";
import { ImageGalleryModal } from "./ImageGalleryModal";
import { QuantityDialog } from "./QuantityDialog";
import { SaveProjectDialog } from "./SaveProjectDialog";
import { useProductPrice } from "@/lib/product-price";
import { ShapeEditModal } from "./ShapeEditModal";
import { FontLibraryModal } from "./FontLibraryModal";

const backgrounds = [
  {
    id: "upload",
    name: "Upload your own",
    color: "bg-white",
    isUpload: true,
  },
  { id: "plane", name: "Plane/Blank", color: "bg-[#76b86e]" },
  { id: "floral1", name: "Floral/Blossom 1", color: "bg-[#413f4d]" },
  { id: "floral2", name: "Floral/Blossom 2", color: "bg-[#f2eee5]" },
  { id: "classic", name: "Classic", color: "bg-white" },
  { id: "ornate", name: "Ornate", color: "bg-[#fcf8f3]" },
  { id: "clouds", name: "Clouds", color: "bg-[#e6f3f7]" },
  { id: "mountains", name: "Mountains", color: "bg-[#8fa0ab]" },
  { id: "garden", name: "Garden", color: "bg-[#d4e8d2]" },
  { id: "rainbow", name: "Rainbow", color: "bg-[#fde2e4]" },
];

const PT_PER_MM_THUMB = 72 / 25.4;
/** Width in px of the thumbnail uploaded when a design is saved. */
const SAVED_THUMBNAIL_WIDTH = 600;

/** Crop rect (viewport px) that trims the bleed off, so thumbnails show the finished card. */
function trimCropRect(page: { width?: number; height?: number }, bleedMm: number, zoom = 1) {
  const bleedPt = (bleedMm || 0) * PT_PER_MM_THUMB;
  return {
    left: bleedPt * zoom,
    top: bleedPt * zoom,
    width: (page.width || 595.3) * zoom,
    height: (page.height || 841.9) * zoom,
  };
}

/**
 * Render a page's thumbnail off-screen from its saved canvasData. Used for pages
 * that aren't mounted in the editor. Returns undefined if the page has no data.
 */
async function renderThumbnailFromData(page: Page, bleedMm: number, targetWidth?: number): Promise<string | undefined> {
  const hasObjects = (page.canvasData?.objects && page.canvasData.objects.length > 0) || (page.elements && page.elements.length > 0);
  if (!hasObjects || !page.canvasData) {
    // Blank page: a plain swatch of the background colour.
    const el = document.createElement("canvas");
    el.width = 100;
    el.height = 140;
    const ctx = el.getContext("2d");
    if (!ctx) return undefined;
    ctx.fillStyle = page.backgroundColor || "#ffffff";
    ctx.fillRect(0, 0, 100, 140);
    return el.toDataURL("image/png");
  }

  await preloadDesignFonts([page]);
  const bleedPt = (bleedMm || 0) * PT_PER_MM_THUMB;
  const w = (page.width || 595.3) + bleedPt * 2;
  const h = (page.height || 841.9) + bleedPt * 2;
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const staticCanvas = new fabric.StaticCanvas(el, { width: w, height: h });
  try {
    await staticCanvas.loadFromJSON({
      ...page.canvasData,
      objects: (page.canvasData.objects || []).filter((obj: any) => !obj.id?.startsWith("bleed-")),
    });
    staticCanvas.getObjects().forEach((obj: any) => {
      if (obj.type === "image" || obj.type === "Image" || obj.type === "FabricImage") {
        applyImageBorderRender(obj);
        if (obj.filters && obj.filters.length > 0 && typeof obj.applyFilters === "function") obj.applyFilters();
      }
    });
    staticCanvas.renderAll();
    const multiplier = targetWidth ? targetWidth / (page.width || 595.3) : 1;
    return staticCanvas.toDataURL({ format: "png", multiplier, ...trimCropRect(page, bleedMm) });
  } finally {
    staticCanvas.dispose();
  }
}

/**
 * Draw a fresh thumbnail of `page` at save time — from the live canvas when the
 * page is mounted (exactly what the user sees), otherwise from its canvasData.
 * Output width is fixed, so it does not depend on the editor's zoom level.
 */
async function renderSaveThumbnail(page: Page | undefined, liveCanvas: fabric.Canvas | undefined, bleedMm: number): Promise<string | undefined> {
  if (!page) return undefined;
  if (liveCanvas && !(liveCanvas as any).destroyed) {
    try {
      const zoom = liveCanvas.getZoom() || 1;
      liveCanvas.renderAll();
      return liveCanvas.toDataURL({
        format: "png",
        multiplier: SAVED_THUMBNAIL_WIDTH / ((page.width || 595.3) * zoom),
        ...trimCropRect(page, bleedMm, zoom),
      });
    } catch { /* fall back to the saved data below */ }
  }
  return renderThumbnailFromData(page, bleedMm, SAVED_THUMBNAIL_WIDTH);
}

/** How long a visitor can design before being asked whether they would like to save. */
const SAVE_PROMPT_DELAY_MS = 60_000;

/** What a visitor was doing when asked to sign up, so it can carry on afterwards. */
type SignUpReason = "prompt" | "save" | "cart" | "buy";

interface InvitationEditorProps {
  /** Admin-saved template design to initialize from */
  template?: TemplateDesign | null;
  /** Flag to indicate if the editor is in admin mode */
  isAdminMode?: boolean;
  /** Callback for admin to save the template */
  onAdminSave?: (title: string, description: string, category: string, isPublic: boolean, customDimensions?: { width: number; height: number }, pagesData?: any, thumbnailUrl?: string, saveAsNew?: boolean) => void;
  adminSaving?: boolean;
  /** Fixed category if navigated from a category page */
  initialCategory?: string;
  /** Category ID for looking up configuration */
  initialCategoryId?: string;
  /** The current design ID (even if not saved yet) */
  designId?: string;
  isUserDesign?: boolean;
}

export function InvitationEditor({ template, isAdminMode, onAdminSave, initialCategory, initialCategoryId, designId, isUserDesign, adminSaving }: InvitationEditorProps) {
  const router = useRouter();
  const { user } = useAuth();
  const {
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
  } = useEditor();

  const [categoryConfig, setCategoryConfig] = useState<any>(null);
  const [configLoaded, setConfigLoaded] = useState(!initialCategoryId && !template?.categoryId);
  const pagesRef = useRef(pages);
  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);
  const currentCategoryIdentifier = categoryConfig?.name || initialCategory || template?.category || quote?.category || categoryConfig?.id || initialCategoryId || template?.categoryId || quote?.categoryId || '';
  const isBookletProduct = /booklet/i.test(currentCategoryIdentifier) || ['cat-001', 'cat-174'].includes(currentCategoryIdentifier);

  useEffect(() => {
    let active = true;
    async function loadConfig() {
      const targetCategoryId = template?.categoryId || initialCategoryId;
      if (!targetCategoryId) {
        if (active) setConfigLoaded(true);
        return;
      }
      try {
        const mod = await import("@/lib/category-config");
        const config = await mod.getCategoryConfigAsync(targetCategoryId || null);
        if (active && config) {
          setCategoryConfig(config);
        }
      } catch (err) {
        console.warn("Could not load category config:", err);
      } finally {
        if (active) setConfigLoaded(true);
      }
    }
    loadConfig();
    return () => { active = false; };
  }, [initialCategoryId, template?.categoryId]);


  // Track whether we loaded from a template (so sync effect can behave differently)
  const templateLoadedRef = useRef(false);

  const [loading, setLoading] = useState(true);

  const handlePageChange = (newId: number) => {
    if (currentPage && canvasInstances[currentPage]) {
      const activeCanvas = canvasInstances[currentPage];
      const json = captureCanvas(activeCanvas);
      setPages((prev) => prev.map((p) => (p.id === currentPage ? { ...p, canvasData: json } : p)));
    }
    setCurrentPage(newId);
  };

  /** Clicking the other page of an open pair makes it the one the tools work on. */
  const activatePage = (id: number) => {
    if (id === currentPage) return;
    const previous = canvasInstances[currentPage];
    const selected = previous?.getActiveObjects() || [];
    // A photo across the fold is selected on both pages, so its handles work from either side.
    if (selected.length === 1 && findPartner(selected[0], canvasInstances[id])) {
      setSelectedElement(partnerId((selected[0] as any).id));
      handlePageChange(id);
      return;
    }
    if (previous && !(previous as any).destroyed) {
      previous.discardActiveObject();
      previous.requestRenderAll();
    }
    setSelectedElement(null);
    setElementPosition(null);
    handlePageChange(id);
  };

  const [activeDesignId, setActiveDesignId] = useState<string | undefined>(designId);
  const [activeIsUserDesign, setActiveIsUserDesign] = useState<boolean>(!!isUserDesign);
  const [saveStatus, setSaveStatus] = useState<"Save" | "Saving..." | "Saved" | "Auto-saving..." | "Saved ✓">("Save");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const initialLoadRef = useRef(true);

  useEffect(() => {
    if (loading) return;
    if (initialLoadRef.current) {
      initialLoadRef.current = false;
      return;
    }
    setHasUnsavedChanges(true);
  }, [pages, selectedBackground, bleed, unit, loading]);

  const [sessionDesignId] = useState(() => "session-" + Math.random().toString(36).substring(2, 11));

  // Visitors can design without an account; saving and ordering ask them to sign up in a
  // popup, so the design underneath is never lost.
  const [signUpReason, setSignUpReason] = useState<SignUpReason | null>(null);
  const [afterSignUp, setAfterSignUp] = useState<SignUpReason | null>(null);
  const [orderAwaitingQty, setOrderAwaitingQty] = useState<"cart" | "buy" | null>(null);
  const savePromptShownRef = useRef(false);
  // The label over the wording is only needed while they are learning.
  const [wordingEdits, setWordingEdits] = useState(0);
  const storedPhotosRef = useRef(new Map<string, string>());

  useEffect(() => {
    if (isAdminMode || user || loading || savePromptShownRef.current) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startTimer = () => {
      if (timer) return;
      timer = setTimeout(() => {
        savePromptShownRef.current = true;
        setSignUpReason((current) => current ?? "prompt");
      }, SAVE_PROMPT_DELAY_MS);
    };
    window.addEventListener("pointerdown", startTimer);
    window.addEventListener("keydown", startTimer);
    return () => {
      window.removeEventListener("pointerdown", startTimer);
      window.removeEventListener("keydown", startTimer);
      if (timer) clearTimeout(timer);
    };
  }, [isAdminMode, user, loading]);

  const productPrice = useProductPrice(
    categoryConfig?.id || template?.categoryId || quote?.categoryId || initialCategoryId || undefined,
    pages.length,
    !isAdminMode,
  );

  const chooseQuantity = (qty: string) => {
    const price = productPrice.priceFor(qty);
    setQuote((previous) => ({
      ...(previous || {
        category: template?.category || initialCategory || "",
        categoryId: template?.categoryId || initialCategoryId,
        pages: String(pages.length),
      }),
      qty,
      price: price === null ? "" : `$${price.toFixed(2)}`,
    }));
  };

  const startOrder = (order: "cart" | "buy") => {
    if (!user) setSignUpReason(order);
    else if (!quote?.qty) setOrderAwaitingQty(order);
    else void handleAddToCart(order === "buy");
  };

  // While the sample person is still on the page, a new photo takes their place.
  const openPhotoPicker = () => {
    const sample = isAdminMode
      ? undefined
      : canvasInstances[currentPage]?.getObjects().find((obj: any) => isSamplePhoto(obj.getSrc?.()));
    if (sample) setReplaceImageId((sample as any).id);
    setIsImagePickerOpen(true);
  };

  const handleSaveClick = () => {
    if (!isAdminMode && !user) setSignUpReason("save");
    else void handleManualSave();
  };

  // Runs once the new sign-in has reached this component, then picks up where they left off.
  useEffect(() => {
    if (!user || !afterSignUp) return;
    const reason = afterSignUp;
    setAfterSignUp(null);
    void (async () => {
      if (reason === "cart" || reason === "buy") {
        startOrder(reason);
        return;
      }
      await handleManualSave({ stay: true });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, afterSignUp]);

  const handleAddToCart = async (isBuyNow = false, qty = quote?.qty) => {
    if (!user) return;
    try {
      const updatedPages = syncAllPagesData();

      const sanitizedPages = await storeEmbeddedPhotos(updatedPages.map((p, index) => ({
        ...p,
        name: p.name || pageLabel(index, updatedPages.length, currentCategoryIdentifier || isBookletProduct),
        canvasData: p.canvasData || { version: "5.3.0", objects: [] },
      })), storedPhotosRef.current, designId || template?.id || sessionDesignId);

      // Generate & Upload Thumbnail for cart item
      const firstPageThumb = await captureSaveThumbnail(sanitizedPages);
      let uploadedThumbnailUrl = template?.thumbnailUrl || "";
      if (firstPageThumb) {
        try {
          const base64ToBlob = (base64Data: string, contentType = "image/png") => {
            const sliceSize = 1024;
            const byteCharacters = atob(base64Data.split(",")[1]);
            const byteArrays = [];
            for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
              const slice = byteCharacters.slice(offset, offset + sliceSize);
              const byteNumbers = new Array(slice.length);
              for (let i = 0; i < slice.length; i++) {
                byteNumbers[i] = slice.charCodeAt(i);
              }
              const byteArray = new Uint8Array(byteNumbers);
              byteArrays.push(byteArray);
            }
            return new Blob(byteArrays, { type: contentType });
          };
          const blob = base64ToBlob(firstPageThumb);
          const file = new File([blob], `design-thumb-${template?.id || sessionDesignId}.png`, { type: "image/png" });
          const uploadRes = await uploadMedia(file);
          if (uploadRes?.url) {
            uploadedThumbnailUrl = uploadRes.url;
          }
        } catch (err) {
          console.error("Failed to generate/upload thumbnail for cart:", err);
        }
      }

      const trimWidth = sanitizedPages[0]?.width || categoryConfig?.canvasWidth || 595.28;
      const trimHeight = sanitizedPages[0]?.height || categoryConfig?.canvasHeight || 841.89;
      const bleedPt = (bleed || 0) * (72 / 25.4);
      const data = {
        title: userDesignTitle,
        category: categoryConfig?.name || initialCategory || "",
        categoryId: categoryConfig?.id || template?.categoryId || quote?.categoryId || initialCategoryId || "",
        pages: sanitizedPages,
        canvasSize: { width: trimWidth, height: trimHeight },
        bleed,
        finalSize: { width: trimWidth + bleedPt * 2, height: trimHeight + bleedPt * 2 },
        thumbnailUrl: uploadedThumbnailUrl,
        tempDesignId: sessionDesignId,
      };

      let designResult;
      if (activeIsUserDesign && activeDesignId) {
        designResult = await updateUserDesign(activeDesignId, data);
      } else {
        designResult = await saveUserDesign(data);
        if (designResult?.data?._id) {
          setActiveDesignId(designResult.data._id);
          setActiveIsUserDesign(true);
        }
      }

      if (designResult?.data?._id) {
        const selectedQty = parseInt(qty || "", 10);
        if (!selectedQty) throw new Error("Please choose a quantity first.");
        // Display only: the server always works out the real price itself.
        const selectedPrice = productPrice.priceFor(String(selectedQty)) ?? 0;
        const unitPrice = selectedQty > 0 ? selectedPrice / selectedQty : selectedPrice;

        await addToCart({
          designId: designResult.data._id,
          quantity: selectedQty,
          price: unitPrice,
        });
        
        toast.success("Added to cart!");
        if (isBuyNow) {
          router.push("/checkout?buyNow=true");
        } else {
          router.push("/cart");
        }
      }
    } catch (e: any) {
      console.error("Error adding design to cart:", e);
      if (e.message === "Session Expired") {
        localStorage.removeItem("sfp-access-token");
        toast.error("Session expired. Please log in again to add to cart.");
        router.push(buildLoginRedirectUrl(getCurrentBrowserUrl()));
      } else {
        toast.error(e.message || "Failed to add to cart");
      }
    }
  };

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = "You have unsaved changes. Are you sure you want to leave?";
        return e.returnValue;
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const [adminTemplateTitle, setAdminTemplateTitle] = useState(template?.title || "Untitled Template");
  const [adminTemplateCustomThumbnail, setAdminTemplateCustomThumbnail] = useState<string | undefined>(undefined);
  const [userDesignTitle, setUserDesignTitle] = useState(template?.title || "My Design");
  const [adminTemplateDescription, setAdminTemplateDescription] = useState(template?.description || "");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [adminTemplateIsPublic, setAdminTemplateIsPublic] = useState((template as any)?.isPublic ?? true);
  const adminTemplateCategory = initialCategory || template?.category || "Booklets";

  // Customers see only the trimmed card by default (bleed still auto-reveals
  // when an object crosses the trim line); admins authoring templates need it.
  const [showBleedGuides, setShowBleedGuides] = useState(!!isAdminMode);

  // Auto-update price when pages change for Booklets
  useEffect(() => {
    if (isBookletProduct || template?.categoryId === "cat-174" || template?.categoryId === "cat-001" || /booklet/i.test(template?.category || initialCategory || quote?.category || "")) {
      const catData = getCategoryData(template?.categoryId || initialCategoryId || quote?.categoryId || "cat-001", template?.category || initialCategory || quote?.category || "Booklets");
      if (catData && ((catData as any)?.id === "cat-001" || (catData as any)?.id === "cat-174" || (catData as any)?.slug === "booklets") && catData.pricing?.prices) {
        const pagesStr = pages.length.toString();
        const pagePrices = (catData.pricing.prices as Record<string, Record<string, number>>)[pagesStr];
        if (pagePrices) {
          const currentQty = quote?.qty || "100";
          const newPrice = pagePrices[currentQty] || 0;
          const newPriceStr = `$${newPrice.toFixed(2)}`;
          if (!quote || quote.price !== newPriceStr || quote.pages !== pagesStr) {
            setQuote(prev => ({
              ...(prev || {
                category: template?.category || initialCategory || "Booklets",
                categoryId: template?.categoryId || initialCategoryId || "cat-001",
                qty: currentQty
              }),
              pages: pagesStr, 
              price: newPriceStr 
            }));
          }
        }
      }
    }
  }, [pages.length, quote?.qty, isBookletProduct]);
  const [selectedElement, setSelectedElement] = useState<string | null>(null);
  const [canvasInstances, setCanvasInstances] = useState<
    Record<number, fabric.Canvas>
  >({});
  const [editingText, setEditingText] = useState<TextElement | null>(null);
  const [editingImage, setEditingImage] = useState<ImageElement | null>(null);
  const initialEditingImageRef = useRef<ImageElement | null>(null);
  const [editingShape, setEditingShape] = useState<ShapeElement | null>(null);
  const [isImagePickerOpen, setIsImagePickerOpen] = useState(false);
  const [isFontManagerOpen, setIsFontManagerOpen] = useState(false);
  const [replaceImageId, setReplaceImageId] = useState<string | null>(null);
  // Quick Tools "Shape" dropdown (desktop panel and mobile toolbar)
  const [showShapePicker, setShowShapePicker] = useState(false);
  // Debounces undo snapshots while dragging sliders in the shape modal.
  const shapeHistoryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [elementPosition, setElementPosition] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isUndoRedoAction = useRef(false);

  const canvasInstancesRef = useRef(canvasInstances);
  useEffect(() => { canvasInstancesRef.current = canvasInstances; }, [canvasInstances]);
  const historyRef = useRef(historyState);
  useEffect(() => { historyRef.current = historyState; }, [historyState]);
  const historyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * An undo step is every page exactly as it is on its canvas, so undo can put it back exactly.
   * (Rebuilding from the element list used to lose grouped items and shift the rest by the bleed.)
   */
  const recordHistory = (retries = 20) => {
    if (historyTimerRef.current) clearTimeout(historyTimerRef.current);
    historyTimerRef.current = null;
    let waiting = false;
    const snapshot = pagesRef.current.map((p) => {
      const canvas = canvasInstancesRef.current[p.id] as any;
      if (!canvas || canvas.destroyed || !canvas.__ready) return p;
      const data = captureCanvas(canvas);
      // A pasted item is drawn a moment after it joins the list; wait for it.
      const drawn = new Set(data.objects.map((o: any) => o.id));
      if ((p.elements || []).some((el: any) => /^(text|image|shape)-/.test(el.id || "") && !drawn.has(el.id))) waiting = true;
      return { ...p, canvasData: { ...data, background: p.backgroundColor || data.background } };
    });
    if (waiting && retries > 0) {
      historyTimerRef.current = setTimeout(() => recordHistory(retries - 1), 150);
      return;
    }
    const pagesJson = JSON.stringify(snapshot);
    const { history, index } = historyRef.current;
    if (history[index] === pagesJson) return;
    // Keep the last 50 steps
    const kept = [...history.slice(0, index + 1), pagesJson].slice(-50);
    historyRef.current = { history: kept, index: kept.length - 1 };
    setHistoryState(historyRef.current);
  };
  /** Called after any change; the step is taken once React and the canvases have settled. */
  const saveToHistory = (_changed?: any[]) => {
    if (isUndoRedoAction.current) return;
    if (historyTimerRef.current) clearTimeout(historyTimerRef.current);
    historyTimerRef.current = setTimeout(() => recordHistory(), 150);
  };
  const [clipboard, setClipboard] = useState<any[] | null>(null);
  // Track which pages have been mounted (visited) to avoid initializing canvas in display:none
  const [mountedPages, setMountedPages] = useState<Set<number>>(new Set());
  // Cache page thumbnails so they show even for unmounted pages
  const [pageThumbnails, setPageThumbnails] = useState<Record<number, string>>({});

  const snapshotPage = (page: Page, data: ReturnType<typeof captureCanvas>): Page => {
    const previous = new Map((page.elements || []).map(element => [element.id, element]));
    const elements = data.objects.map((object: any) => {
      const old = previous.get(object.id);
      return { ...old, ...object, ...(object.src && !old?.url ? { url: object.src } : {}), id: object.id, type: old?.type || object.type?.toLowerCase(), rotation: object.angle || 0,
        ...(old?.type === 'text' ? { content: object.text, color: object.fill } : {}),
        // Fabric's own borderColor is the colour of the selection outline, not the photo's border.
        ...(object.type?.toLowerCase() === 'image'
          ? { photoCrop: readPhotoCrop(object), borderWidth: object.customBorderWidth ?? old?.borderWidth ?? 0, borderColor: object.customBorderColor ?? old?.borderColor ?? '#000000' }
          : {}) };
    });
    return { ...page, canvasData: data, elements };
  };

  // ── Photos across the fold ── (see lib/spread-images.ts)
  const spreadRef = useRef<{ left: Page; right: Page; open: boolean; bleedPt: number } | null>(null);
  const selectionSyncOff = useRef(false);
  const withoutSelectionSync = (action: () => void) => {
    const before = selectionSyncOff.current;
    selectionSyncOff.current = true;
    try { action(); } finally { selectionSyncOff.current = before; }
  };
  /** The page facing this one, if it is one of the open pair and its canvas is ready. */
  const facingPage = (pageId: number) => {
    const spread = spreadRef.current;
    if (!spread || (pageId !== spread.left.id && pageId !== spread.right.id)) return null;
    const side: Spread["side"] = pageId === spread.left.id ? "left" : "right";
    const id = side === "left" ? spread.right.id : spread.left.id;
    const canvas = canvasInstancesRef.current[id] as any;
    if (!canvas || canvas.destroyed || !canvas.__ready) return null;
    return {
      id,
      canvas: canvas as fabric.Canvas,
      open: spread.open,
      geometry: { side, leftWidth: spread.left.width || 595.3, bleedPt: spread.bleedPt } as Spread,
    };
  };
  type FacingChange = { id: number; data: ReturnType<typeof captureCanvas> } | null;
  /** Bring the facing page into line with these photos (default: the selected ones). */
  const mirrorPhotos = (pageId: number, objects?: any[]): FacingChange => {
    const facing = facingPage(pageId);
    const canvas = canvasInstancesRef.current[pageId];
    if (!facing || !canvas) return null;
    const chosen = objects || canvas.getActiveObjects();
    let changed = false;
    withoutSelectionSync(() => {
      // Positions inside a multiple selection are relative to it, so let go while measuring.
      const multiple = !objects && chosen.length > 1;
      if (multiple) canvas.discardActiveObject();
      chosen.forEach((obj) => { if (mirrorPhoto(obj, facing.canvas, facing.geometry, facing.open)) changed = true; });
      if (multiple) canvas.setActiveObject(new fabric.ActiveSelection(chosen, { canvas }));
    });
    return changed ? { id: facing.id, data: captureCanvas(facing.canvas) } : null;
  };
  const withFacing = (list: Page[], change: FacingChange) =>
    change ? list.map((p) => (p.id === change.id ? snapshotPage(p, change.data) : p)) : list;
  /** Select the other half of a photo when one half is selected, and let go of it afterwards. */
  const syncFacingSelection = (pageId: number) => {
    if (selectionSyncOff.current) return;
    const facing = facingPage(pageId);
    const canvas = canvasInstancesRef.current[pageId];
    if (!facing || !canvas) return;
    const selected = canvas.getActiveObjects();
    const partner = selected.length === 1 ? findPartner(selected[0], facing.canvas) : undefined;
    withoutSelectionSync(() => {
      if (partner) facing.canvas.setActiveObject(partner);
      else facing.canvas.discardActiveObject();
      facing.canvas.requestRenderAll();
    });
  };
  /** After a photo is dropped: update both pages, handing it over if it now sits wholly on the other. */
  const commitPhoto = (pageId: number, obj: any) => {
    const change = mirrorPhotos(pageId, [obj]);
    const canvas = canvasInstancesRef.current[pageId];
    const facing = facingPage(pageId);
    const partner = facing && findPartner(obj, facing.canvas);
    if (facing && partner && foldOverlap(obj, facing.geometry).own <= 0) {
      withoutSelectionSync(() => { canvas.discardActiveObject(); canvas.remove(obj); facing.canvas.setActiveObject(partner); });
      setCurrentPage(facing.id);
      setSelectedElement((partner as any).id);
    }
    const data = captureCanvas(canvas);
    setPages((previous) => withFacing(previous.map((p) => (p.id === pageId ? snapshotPage(p, data) : p)), change));
    setHasUnsavedChanges(true);
    saveToHistory();
  };

  const commitCanvas = (canvas: fabric.Canvas) => {
    const facing = mirrorPhotos(currentPage);
    const data = captureCanvas(canvas);
    setPages(previous => {
      const updated = withFacing(previous.map(page => page.id === currentPage ? snapshotPage(page, data) : page), facing);
      saveToHistory(updated);
      return updated;
    });
    setHasUnsavedChanges(true);
  };

  const syncAllPagesData = useCallback((): Page[] => {
    const updated = pages.map((p, index) => {
      const canvas = canvasInstances[p.id];
      const canvasData = canvas && !(canvas as any).destroyed
        ? captureCanvas(canvas)
        : p.canvasData || { version: "5.3.0", objects: [] };
      return {
        ...p,
        name: p.name || pageLabel(index, pages.length, currentCategoryIdentifier || isBookletProduct),
        canvasData,
      };
    });
    setPages(updated);
    return updated;
  }, [pages, canvasInstances, currentCategoryIdentifier, isBookletProduct]);

  /**
   * Thumbnail for a save: drawn fresh from the first page as it is right now.
   * The cached `pageThumbnails` entry is only a fallback — it can lag behind the
   * canvas, which is why saved designs used to keep an outdated thumbnail.
   */
  const captureSaveThumbnail = async (syncedPages: Page[]): Promise<string | undefined> => {
    const first = syncedPages[0];
    if (!first) return undefined;
    try {
      const fresh = await renderSaveThumbnail(first, canvasInstances[first.id], bleed || 0);
      if (fresh) return fresh;
    } catch (err) {
      console.warn("[Thumbnail] Could not render save thumbnail:", err);
    }
    return pageThumbnails[first.id];
  };
  // Guards the async thumbnail render before onAdminSave sets adminSaving.
  const [preparingAdminSave, setPreparingAdminSave] = useState(false);
  const runAdminSave = async (save: (thumb: string | undefined, syncedPages: Page[]) => void, customThumb?: string) => {
    if (!onAdminSave || adminSaving || preparingAdminSave) return;
    setPreparingAdminSave(true);
    try {
      const syncedPages = syncAllPagesData();
      const thumb = customThumb || await captureSaveThumbnail(syncedPages);
      save(thumb, syncedPages);
    } finally {
      setPreparingAdminSave(false);
    }
  };

  // Auto-Save Effect (Removed per request)
  // useEffect(() => {
  //   // auto save logic was here
  // }, [pages, selectedBackground, bleed, unit, user, isAdminMode, loading]);

  /** `stay` keeps the customer in the editor after saving, instead of going to My Designs. */
  const handleManualSave = async ({ stay = false }: { stay?: boolean } = {}) => {
    if (isAdminMode && !isUserDesign) { setCurrentStep(3); return; }
    setSaveStatus("Saving...");

    const updatedPages = syncAllPagesData();

    try {
      // Ensure all pages have required fields before saving
      const sanitizedPages = await storeEmbeddedPhotos(updatedPages.map((p, index) => ({
        ...p,
        name: p.name || pageLabel(index, updatedPages.length, currentCategoryIdentifier || isBookletProduct),
        canvasData: p.canvasData || { version: "5.3.0", objects: [] },
      })), storedPhotosRef.current, designId || template?.id || sessionDesignId);

      // Generate & Upload Thumbnail
      const firstPageThumb = await captureSaveThumbnail(sanitizedPages);
      let uploadedThumbnailUrl = template?.thumbnailUrl || "";
      if (firstPageThumb) {
        try {
          const base64ToBlob = (base64Data: string, contentType = "image/png") => {
            const sliceSize = 1024;
            const byteCharacters = atob(base64Data.split(",")[1]);
            const byteArrays = [];
            for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
              const slice = byteCharacters.slice(offset, offset + sliceSize);
              const byteNumbers = new Array(slice.length);
              for (let i = 0; i < slice.length; i++) {
                byteNumbers[i] = slice.charCodeAt(i);
              }
              const byteArray = new Uint8Array(byteNumbers);
              byteArrays.push(byteArray);
            }
            return new Blob(byteArrays, { type: contentType });
          };
          const blob = base64ToBlob(firstPageThumb);
          const file = new File([blob], `design-thumb-${Date.now()}.png`, { type: "image/png" });
          const uploadRes = await uploadMedia(file);
          if (uploadRes?.url) {
            uploadedThumbnailUrl = uploadRes.url;
          }
        } catch (err) {
          console.error("Failed to generate/upload thumbnail:", err);
        }
      }

      const trimWidth = sanitizedPages[0]?.width || categoryConfig?.canvasWidth || 595.28;
      const trimHeight = sanitizedPages[0]?.height || categoryConfig?.canvasHeight || 841.89;
      const bleedPt = (bleed || 0) * (72 / 25.4);
      const data = {
        title: userDesignTitle,
        category: categoryConfig?.name || initialCategory || "",
        categoryId: categoryConfig?.id || template?.categoryId || quote?.categoryId || initialCategoryId || "",
        pages: sanitizedPages,
        canvasSize: { width: trimWidth, height: trimHeight },
        bleed: bleed,
        finalSize: { width: trimWidth + bleedPt * 2, height: trimHeight + bleedPt * 2 },
        thumbnailUrl: uploadedThumbnailUrl,
        tempDesignId: sessionDesignId,
      };

      if (activeIsUserDesign && activeDesignId) {
        await updateUserDesign(activeDesignId, data);
        toast.success("Design updated successfully!");
        if (isAdminMode) {
          const editingOrderId = typeof window !== "undefined" ? localStorage.getItem("admin_editing_order_id") : null;
          if (editingOrderId) {
            localStorage.removeItem("admin_editing_order_id");
            localStorage.removeItem("admin_editing_order_number");
            localStorage.removeItem("admin_editing_design_id");
            localStorage.removeItem("admin_editor_design");
          }
          router.push("/admin/orders");
          return;
        }
        router.push("/my-designs");
        return;
      } else {
        const result = await saveUserDesign(data);
        if (result?.data?._id) {
          setActiveDesignId(result.data._id);
          setActiveIsUserDesign(true);
        }
        toast.success(stay ? "Your project is saved. You can keep designing." : "Design saved successfully!");
        if (stay) {
          setHasUnsavedChanges(false);
          setSaveStatus("Save");
          return;
        }
        router.push("/my-designs");
        return; // exit early since we are redirecting
      }
    } catch (e: any) {
      console.error("Error saving user design:", e);
      if (e.message === "Session Expired") {
        clearAuthSession("customer");
        toast.error("Session expired. Please log in again to save your design.");
        router.push(buildLoginRedirectUrl(getCurrentBrowserUrl()));
      } else {
        toast.error(e.message || "Failed to save design");
      }
      setSaveStatus("Save");
      return;
    }
    setSaveStatus("Saved");
    setTimeout(() => {
      setSaveStatus("Save");
    }, 2000);
  };

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(prev + 0.1, 5));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => Math.max(prev - 0.1, 0.1));
  }, []);

  const handleZoomReset = useCallback(() => {
    setZoom(1);
  }, []);

  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== "undefined" ? document.documentElement.clientWidth : 1280,
  );
  useEffect(() => {
    const onResize = () => setViewportWidth(document.documentElement.clientWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const [editArea, setEditArea] = useState({ left: 0, width: viewportWidth });
  const editAreaRef = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const measure = () => setEditArea({ left: node.getBoundingClientRect().left, width: node.clientWidth });
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Quick Tools start to the left of the page, below the step bar so "Previous Page" stays clear,
  // and a little further out when pages open in pairs. Measured from the editing area, not the
  // window, because admin has a side menu.
  const hasSpreads =
    pages.length > 2 && pagesInView(1, pages.length, currentCategoryIdentifier || isBookletProduct).length === 2;
  const toolsHomeX = Math.max(
    editArea.left + 8,
    editArea.left / 2 + viewportWidth / 2 - 625 - (hasSpreads ? 45 : 0),
  );
  const { position: sideToolsPos, onMouseDown: handleSideToolsDrag } = useDraggable(
    toolsHomeX,
    typeof window !== "undefined" ? Math.max(262, window.innerHeight / 2 - 200) : 262,
  );

  const handleCopy = () => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;

    const activeObjects = canvas.getActiveObjects();
    if (activeObjects.length === 0) return;

    const idsToCopy = activeObjects
      .map((obj) => (obj as any).id || (obj.get && (obj.get as any)("id")))
      .filter((id) => id && id !== "unknown");

    if (idsToCopy.length === 0) return;

    // Find the elements in state corresponding to these IDs
    const currentPageData = pages.find((p) => p.id === currentPage);
    if (!currentPageData) return;

    const elementsToCopy = (currentPageData.elements || []).filter((el: any) =>
      idsToCopy.includes(el.id),
    );

    if (elementsToCopy.length > 0) {
      setClipboard(JSON.parse(JSON.stringify(elementsToCopy)));
    }
  };

  const handlePaste = () => {
    if (!clipboard || clipboard.length === 0) return;

    const currentPageData = pages.find((p) => p.id === currentPage);
    if (!currentPageData) return;

    const canvasWidth = currentPageData.width || 595.3;
    const canvasHeight = currentPageData.height || 841.9;

    // Calculate group center of clipboard items to align with canvas center
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    clipboard.forEach((el: any) => {
      minX = Math.min(minX, el.left || 0);
      minY = Math.min(minY, el.top || 0);
      maxX = Math.max(maxX, (el.left || 0) + (el.width || 50));
      maxY = Math.max(maxY, (el.top || 0) + (el.height || 50));
    });

    const clipboardCenterX = (minX + maxX) / 2;
    const clipboardCenterY = (minY + maxY) / 2;

    const offsetX = canvasWidth / 2 - clipboardCenterX;
    const offsetY = canvasHeight / 2 - clipboardCenterY;

    setPages((prevPages) => {
      const updated = prevPages.map((p) => {
        if (p.id !== currentPage) return p;

        const newElements = clipboard.map((el) => {
          return {
            ...el,
            id: `${el.type || "element"}-${Math.random().toString(36).substr(2, 9)}`,
            left: (el.left || 0) + offsetX,
            top: (el.top || 0) + offsetY,
          };
        });

        return {
          ...p,
          elements: [...(p.elements || []), ...newElements],
        };
      });
      saveToHistory(updated);
      return updated;
    });
  };

  const handleDuplicate = async () => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;
    const activeObjects = canvas.getActiveObjects();
    if (!activeObjects.length) return;

    const clonedObjects: any[] = [];

    for (const obj of activeObjects) {
      // In Fabric v7.x, clone() returns a Promise.
      const cloned = await obj.clone(["id", "data", "selectable", "evented", "shapeType", "strokeDash", "cornerRadius"]);
      canvas.discardActiveObject();

      cloned.set({
        left: obj.left + 15,
        top: obj.top + 15,
        id: `id_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      });

      if (
        cloned.type === "active-selection" ||
        cloned.type === "activeSelection"
      ) {
        cloned.canvas = canvas;
        (cloned as any).forEachObject((inner: any) => canvas.add(inner));
        cloned.setCoords();
      } else {
        canvas.add(cloned);
      }
      clonedObjects.push(cloned);
    }

    if (clonedObjects.length > 1) {
      const sel = new (fabric as any).ActiveSelection(clonedObjects, {
        canvas,
      });
      canvas.setActiveObject(sel);
    } else if (clonedObjects.length === 1) {
      canvas.setActiveObject(clonedObjects[0]);
    }

    canvas.requestRenderAll();

    // Efficiently update state for all cloned objects at once
    const serializedItems = clonedObjects.map((c) =>
      c.toObject([
        "id",
        "data",
        "selectable",
        "evented",
        "isOval",
        "customBorderWidth",
        "customBorderColor",
        "borderWidth",
        "borderColor",
        "shapeType",
        "strokeDash",
        "cornerRadius",
      ]),
    );

    setPages((prevPages) => {
      const updated = prevPages.map((p) => {
        if (p.id !== currentPage) return p;
        return {
          ...p,
          elements: [...(p.elements || []), ...serializedItems],
        };
      });
      saveToHistory(updated);
      return updated;
    });
  };

  const handleElementOpacityChange = (value: number) => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;
    const activeObjects = canvas.getActiveObjects();
    if (!activeObjects.length) return;

    activeObjects.forEach((obj: any) => {
      obj.set({ opacity: value });
    });
    canvas.requestRenderAll();

    const ids = activeObjects.map((obj: any) => obj.id).filter((id) => id);
    setPages((prevPages) => {
      const updated = prevPages.map((p) => {
        if (p.id !== currentPage) return p;
        return {
          ...p,
          elements: p.elements.map((el: any) => {
            if (ids.includes(el.id)) return { ...el, opacity: value };
            return el;
          }),
        };
      });
      saveToHistory(updated);
      return updated;
    });
  };

  const handleCanvasReady = useCallback(
    (pageId: number, canvas: fabric.Canvas) => {
      setCanvasInstances((prev) => {
        // Avoid unnecessary state updates if it's already there
        if (prev[pageId] === canvas) return prev;
        return { ...prev, [pageId]: canvas };
      });

      canvas.off("object:modified");
      canvas.on("object:modified", (e) => {
        const target = e.target as any;
        if (!target) return;
        if (isImage(target) && facingPage(pageId)) {
          commitPhoto(pageId, target);
          return;
        }
        if (target.type?.toLowerCase() === "activeselection") {
          const facing = mirrorPhotos(pageId);
          const data = captureCanvas(canvas);
          setPages(previous => {
            const updated = withFacing(previous.map(page => page.id === pageId ? snapshotPage(page, data) : page), facing);
            setTimeout(() => saveToHistory(updated), 0);
            return updated;
          });
          return;
        }

        if (
          target.type === "text" ||
          target.type === "iText" ||
          target.type === "textbox"
        ) {
          const currentFontSize = target.fontSize || 16;
          const sx = target.scaleX || 1;
          const sy = target.scaleY || 1;

          if (sx !== 1 || sy !== 1) {
            const effectiveFontSize = currentFontSize * sx;
            target.set({
              fontSize: effectiveFontSize,
              scaleX: 1,
              scaleY: 1,
            });
            target.setCoords();
          }
        }

        const targetId = target.id || (target.get && target.get("id"));
        if (target && targetId) {
          setPages((prevPages) => {
            const updated = prevPages.map((pageItem) => {
              if (pageItem.id !== pageId) return pageItem;
              return {
                ...pageItem,
                elements: (pageItem.elements || []).map((el: any) => {
                  if (el.id !== targetId) return el;
                  return {
                    ...el,
                    left: target.left,
                    top: target.top,
                    scaleX: target.scaleX,
                    scaleY: target.scaleY,
                    rotation: target.angle,
                    ...(el.type === "text"
                      ? {
                        content: target.text,
                        color: target.fill as string,
                        fontSize: target.fontSize,
                        fontFamily: target.fontFamily,
                        bold: target.fontWeight === "bold",
                        italic: target.fontStyle === "italic",
                        underline: target.underline,
                        align: target.textAlign,
                        lineHeight: target.lineHeight,
                        charSpacing: target.charSpacing,
                        width: target.width,
                      }
                      : el.type === "image"
                        ? {
                          width: target.width * target.scaleX,
                          height: target.height * target.scaleY,
                          scaleX: target.scaleX,
                          scaleY: target.scaleY,
                          url:
                            target.getSrc?.() ||
                            target._element?.src ||
                            el.url,
                        }
                        : el.type === "shape"
                          ? {
                            fill: target.fill as string,
                          }
                          : {}),
                  };
                }),
              };
            });
            setTimeout(() => saveToHistory(updated), 0);
            return updated;
          });
        }
      });

      // The other half of a photo follows live while this half is dragged, resized or turned.
      const follow = (e: any) => {
        if (!isImage(e.target)) return;
        mirrorPhotos(pageId, [e.target]);
        syncFacingSelection(pageId);
      };
      canvas.on("object:moving", follow);
      canvas.on("object:scaling", follow);
      canvas.on("object:rotating", follow);
      canvas.on("selection:created", () => syncFacingSelection(pageId));
      canvas.on("selection:updated", () => syncFacingSelection(pageId));
      canvas.on("selection:cleared", () => syncFacingSelection(pageId));

      canvas.off("object:added");
      canvas.on("object:added", (e) => {
        const target = e.target as any;
        if (target && target.id) {
          // Handle added objects if necessary (e.g. from Paste)
        }
      });

      // One click (not a drag) on the sample person asks for the customer's own photo.
      canvas.on("mouse:up", (e) => {
        const target = e.target as any;
        if (isAdminMode || !e.isClick || !isSamplePhoto(target?.getSrc?.())) return;
        setReplaceImageId(target.id);
        setIsImagePickerOpen(true);
      });

      canvas.off("mouse:dblclick");
      canvas.on("mouse:dblclick", (e) => {
        const target = e.target as any;
        if (!isAdminMode && isSamplePhoto(target?.getSrc?.())) return;
        if (
          target &&
          (target.type === "text" ||
            target.type === "textbox" ||
            target.type === "iText" ||
            target.type === "i-text")
        ) {
          const textElement: TextElement = {
            id: target.id,
            content: target.text,
            type: "text",
            left: target.left,
            top: target.top,
            fontSize: target.fontSize,
            fontFamily: target.fontFamily,
            color: target.fill as string,
            bold: target.fontWeight === "bold",
            italic: target.fontStyle === "italic",
            underline: target.underline,
            align: target.textAlign,
            lineHeight: target.lineHeight,
            rotation: target.angle,
            width: target.width,
            scaleX: target.scaleX,
            scaleY: target.scaleY,
          };
          const rect = target.getBoundingRect(true);
          setElementPosition({
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height,
          });
          setEditingText(textElement);
        } else if (target && target.type === "image") {
          const curPage = pagesRef.current.find((p) => p.id === pageId);
          const stateEl = (curPage?.elements || []).find((e: any) => e.id === target.id) as ImageElement | undefined;
          const isOval = Boolean(
            (target as any).isOval ??
            stateEl?.isOval ??
            ((target as any).clipPath && ['ellipse', 'circle'].includes((target as any).clipPath?.type?.toLowerCase()))
          );
          const borderWidth = Number((target as any).customBorderWidth ?? (target as any).borderWidth ?? stateEl?.borderWidth ?? 0);
          const borderColor = String((target as any).customBorderColor ?? (target as any).borderColor ?? stateEl?.borderColor ?? "#000000");

          const imageElement: ImageElement = {
            id: target.id,
            type: "image",
            url: target.getSrc?.() || target._element?.src || stateEl?.url || "",
            photoCrop: readPhotoCrop(target),
            left: target.left,
            top: target.top,
            width: target.width * target.scaleX,
            height: target.height * target.scaleY,
            scaleX: target.scaleX,
            scaleY: target.scaleY,
            rotation: target.angle,
            brightness: target.brightness ?? stateEl?.brightness ?? 100,
            contrast: target.contrast ?? stateEl?.contrast ?? 100,
            saturation: target.saturation ?? stateEl?.saturation ?? 100,
            ghosting: target.ghosting ?? (typeof target.opacity === 'number' ? Math.round(target.opacity * 100) : stateEl?.ghosting ?? 100),
            opacity: typeof target.opacity === 'number' ? target.opacity : 1,
            isOval,
            borderWidth,
            borderColor,
          };
          const rect = target.getBoundingRect(true);
          setElementPosition({
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height,
          });
          initialEditingImageRef.current = { ...imageElement };
          setEditingImage(imageElement);
        } else if (
          target && (
            target.type === "rect" ||
            target.type === "circle" ||
            target.type === "triangle" ||
            target.type === "polygon" ||
            target.type === "ellipse" ||
            target.type === "path"
          )
        ) {
          const isPattern = target.fill instanceof fabric.Pattern;
          let patternSource = "";
          if (isPattern && (target.fill as fabric.Pattern).source) {
            patternSource = ((target.fill as fabric.Pattern).source as HTMLImageElement).src || "";
          }

          const shapeElement = {
            id: target.id || `shape-${Date.now()}`,
            type: "shape",
            shapeType: target.type,
            left: target.left,
            top: target.top,
            width: target.width * (target.scaleX || 1),
            height: target.height * (target.scaleY || 1),
            fill: !isPattern ? ((target.fill as string) || "#cccccc") : "#cccccc",
            rotation: target.angle,
            isPattern: isPattern,
            patternSource: patternSource,
            patternZoom: (target as any).patternZoom || 1,
            patternOffsetX: (target as any).patternOffsetX || 0,
            patternOffsetY: (target as any).patternOffsetY || 0,
          } as ShapeElement;

          const rect = target.getBoundingRect(true);
          setElementPosition({
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height,
          });
          setEditingShape(shapeElement);
        }
      });
    },
    [],
  );

  const stepHistory = async (direction: -1 | 1) => {
    if (isUndoRedoAction.current) return;
    if (historyTimerRef.current) recordHistory(0);
    const { history, index } = historyRef.current;
    const target = index + direction;
    if (target < 0 || target >= history.length) return;

    isUndoRedoAction.current = true;
    try {
      withoutSelectionSync(() => Object.values(canvasInstances).forEach((canvas) => {
        if (!(canvas as any).destroyed) canvas.discardActiveObject();
      }));
      setSelectedElement(null);
      const targetPages: Page[] = JSON.parse(history[target]);
      const shown = new Map((JSON.parse(history[index]) as Page[]).map((p) => [p.id, JSON.stringify(p.canvasData)]));
      historyRef.current = { history, index: target };
      setHistoryState(historyRef.current);
      // Canvases first, so the element list never tries to rebuild them.
      const reloads = targetPages.map((p) => {
        const canvas = canvasInstances[p.id] as any;
        if (!canvas || canvas.destroyed || JSON.stringify(p.canvasData) === shown.get(p.id)) return undefined;
        return canvas.__load(normalizeCanvasUrls(p.canvasData || { version: "5.3.0", objects: [], background: p.backgroundColor }));
      });
      setPages(targetPages);
      if (!targetPages.some((p) => p.id === currentPage)) setCurrentPage(targetPages[0].id);
      setHasUnsavedChanges(true);
      await Promise.all(reloads);
    } finally {
      setTimeout(() => { isUndoRedoAction.current = false; }, 150);
    }
  };
  const undo = () => stepHistory(-1);
  const redo = () => stepHistory(1);

  const handleBackgroundColorChange = (color: string) => {
    setPages((prevPages) => {
      const updated = prevPages.map((p) => {
        if (p.id !== currentPage) return p;
        return {
          ...p,
          backgroundColor: color,
        };
      });
      saveToHistory(updated);
      return updated;
    });
  };

  // Close the shape picker on any click outside it.
  useEffect(() => {
    if (!showShapePicker) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement)?.closest?.("[data-shape-picker]")) setShowShapePicker(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [showShapePicker]);

  const handleAddShape = (kind: ShapeKind) => {
    setShowShapePicker(false);
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;

    const page = pages.find((p) => p.id === currentPage);
    const bleedPt = (bleed || 0) * (72 / 25.4);
    const trimW = page?.width || 595.3;
    const trimH = page?.height || 841.9;
    // ~30mm, but never more than 40% of the card's short side (bookmarks).
    const size = Math.min(30 * (72 / 25.4), Math.min(trimW, trimH) * 0.4);

    const id = newShapeId();
    const shape = createShapeObject(kind, size, id);
    // Centre on the trim area (canvas coordinates include the bleed margin).
    shape.setPositionByOrigin(
      new fabric.Point(bleedPt + trimW / 2, bleedPt + trimH / 2),
      "center",
      "center",
    );
    shape.setCoords();

    canvas.add(shape);
    canvas.setActiveObject(shape);
    canvas.requestRenderAll();

    const style = readShapeStyle(shape);
    // Same coordinate space as object:modified (raw Fabric left/top) and base,
    // unscaled width/height, matching what a canvas snapshot stores.
    const newShape: ShapeElement = {
      id,
      type: "shape",
      shapeType: kind,
      left: shape.left,
      top: shape.top,
      width: shape.width || size,
      height: shape.height || 0,
      scaleX: 1,
      scaleY: 1,
      fill: kind === "line" ? "" : SHAPE_DEFAULT_COLOR,
      rotation: 0,
      ...style,
    };

    setPages((prev) => {
      const updated = prev.map((p) =>
        p.id === currentPage ? { ...p, elements: [...(p.elements || []), newShape] } : p,
      );
      setTimeout(() => saveToHistory(updated), 0);
      return updated;
    });
    setHasUnsavedChanges(true);
  };

  const handleElementColorChange = (color: string) => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;
    const activeObjects = canvas.getActiveObjects();
    if (activeObjects.length === 0) return;

    activeObjects.forEach((obj: any) => {
      obj.set({ fill: color });
    });
    canvas.renderAll();

    const idsToUpdate = activeObjects
      .map((obj: any) => obj.id)
      .filter((id) => id && id !== "unknown");

    setPages((prevPages) => {
      const updated = prevPages.map((p) => {
        if (p.id !== currentPage) return p;
        return {
          ...p,
          elements: (p.elements || []).map((el: any) => {
            if (idsToUpdate.includes(el.id)) {
              return { ...el, color: color, fill: color };
            }
            return el;
          }),
        };
      });
      saveToHistory(updated);
      return updated;
    });
  };

  const handleAddPage = () => {
    if (categoryConfig && !categoryConfig.canAddPages) return;

    if (isBookletProduct) {
      if (pages.length >= 32) {
        toast.error("Maximum booklet size is 32 pages.");
        return;
      }
      const increment = 4;
      const baseId = Date.now();
      const firstPage = pages[0] || {};
      const width = categoryConfig ? categoryConfig.canvasWidth : (firstPage.width || 419.53);
      const height = categoryConfig ? categoryConfig.canvasHeight : (firstPage.height || 595.28);
      const bg = pages[1]?.backgroundColor || firstPage.backgroundColor || "#ffffff";

      // Copy the inside spread as it looks right now, including changes not yet saved to the page.
      const latest = pages.map((p) => {
        const canvas = canvasInstancesRef.current[p.id] as any;
        return canvas && !canvas.destroyed && canvas.__ready ? snapshotPage(p, captureCanvas(canvas)) : p;
      });
      const newPages = matchingContents(latest, pages.length - 1, increment, baseId).map((contents, i) => ({
        id: baseId + i,
        backgroundColor: bg,
        ...contents,
        width,
        height,
      }));

      // In booklets, insert before the back cover (last page)
      const updated = pages.length >= 2
        ? [
            ...pages.slice(0, pages.length - 1),
            ...newPages,
            pages[pages.length - 1]
          ]
        : [...pages, ...newPages];

      setPages(updated);
      setCurrentPage(newPages[0].id);
      saveToHistory(updated);

      // Recalculate price
      const catData = getCategoryData(template?.categoryId || initialCategoryId || quote?.categoryId, template?.category || initialCategory || quote?.category);
      if (catData && catData.pricing?.prices) {
        const pagesStr = updated.length.toString();
        const pagePrices = (catData.pricing.prices as Record<string, Record<string, number>>)[pagesStr];
        const currentQty = quote?.qty || "100";
        if (pagePrices && pagePrices[currentQty]) {
          const newPriceStr = `$${Number(pagePrices[currentQty]).toFixed(2)}`;
          setQuote(prev => ({
            ...(prev || {
              category: template?.category || initialCategory || "Booklets",
              categoryId: template?.categoryId || initialCategoryId || "cat-001",
              qty: currentQty
            }),
            pages: pagesStr,
            price: newPriceStr
          }));
          toast.success(`Added 4 pages. Booklet is now ${updated.length} pages (${newPriceStr}).`);
          return;
        }
      }
      toast.success(`Added 4 pages. Booklet is now ${updated.length} pages.`);
      return;
    }

    const increment = categoryConfig?.pageIncrement || 1;
    const baseId = Date.now();
    const firstPage = pages[0] || {};
    const width = categoryConfig ? categoryConfig.canvasWidth : (firstPage.width || 595.3);
    const height = categoryConfig ? categoryConfig.canvasHeight : (firstPage.height || 841.9);

    const newPages = Array.from({ length: increment }).map((_, i) => ({
      id: baseId + i,
      elements: [],
      backgroundColor: "#ffffff",
      width,
      height,
    }));

    const updated = [...pages, ...newPages];
    setPages(updated);
    setCurrentPage(newPages[0].id);
    saveToHistory(updated);
  };

  const handleRemove4Pages = () => {
    if (!isBookletProduct) return;
    if (pages.length <= 4) {
      toast.error("A booklet must have at least 4 pages.");
      return;
    }

    // Remove 4 inside pages immediately preceding the back cover
    const keepInsideCount = pages.length - 1 - 4;
    const updated = [
      ...pages.slice(0, keepInsideCount),
      pages[pages.length - 1]
    ];

    setPages(updated);

    if (updated.length > 0 && !updated.some(p => p.id === currentPage)) {
      setCurrentPage(updated[0].id);
    }

    saveToHistory(updated);

    // Recalculate price
    const catData = getCategoryData(template?.categoryId || initialCategoryId || quote?.categoryId, template?.category || initialCategory || quote?.category);
    if (catData && catData.pricing?.prices) {
      const pagesStr = updated.length.toString();
      const pagePrices = (catData.pricing.prices as Record<string, Record<string, number>>)[pagesStr];
      const currentQty = quote?.qty || "100";
      if (pagePrices && pagePrices[currentQty]) {
        const newPriceStr = `$${Number(pagePrices[currentQty]).toFixed(2)}`;
        setQuote(prev => ({
          ...(prev || {
            category: template?.category || initialCategory || "Booklets",
            categoryId: template?.categoryId || initialCategoryId || "cat-001",
            qty: currentQty
          }),
          pages: pagesStr,
          price: newPriceStr
        }));
        toast.success(`Removed 4 pages. Booklet is now ${updated.length} pages (${newPriceStr}).`);
        return;
      }
    }
    toast.success(`Removed 4 pages. Booklet is now ${updated.length} pages.`);
  };

  const handleRemovePage = (id: number) => {
    if (pages.length <= 1) return;

    if (isBookletProduct) {
      if (id === pages[0].id || id === pages[pages.length - 1].id) {
        return;
      }
      if (pages.length <= 4) {
        toast.error("A booklet must have at least 4 pages.");
        return;
      }
      handleRemove4Pages();
      return;
    }

    if (categoryConfig) {
      if (!categoryConfig.canDeletePages) return;
      if (pages.length <= categoryConfig.minPages) return;
    }

    const index = pages.findIndex((p) => p.id === id);
    if (index === -1) return;

    const increment = categoryConfig?.pageIncrement || 1;
    
    if (pages.length - increment < (categoryConfig?.minPages || 1)) return;

    // Find the start index of the chunk this page belongs to
    const chunkStart = Math.floor(index / increment) * increment;
    
    const updated = [...pages];
    updated.splice(chunkStart, increment);
    
    setPages(updated);
    
    // If the currently viewed page was in the deleted chunk, switch to page 1
    if (updated.length > 0 && !updated.some(p => p.id === currentPage)) {
      setCurrentPage(updated[0].id);
    }
    
    saveToHistory(updated);
  };

  const handleMovePage = (id: number, direction: "left" | "right") => {
    const index = pages.findIndex((p) => p.id === id);
    if (index === -1) return;

    if (isBookletProduct) {
      // In booklets, Page 0 is Front Cover and Page (length-1) is Back Cover
      // Neither cover can be moved, and inside pages cannot swap past the covers!
      if (index === 0 || index === pages.length - 1) return;
      if (direction === "left" && index <= 1) return;
      if (direction === "right" && index >= pages.length - 2) return;
    }

    if (direction === "left" && index > 0) {
      const updated = [...pages];
      [updated[index], updated[index - 1]] = [
        updated[index - 1],
        updated[index],
      ];
      setPages(updated);
      saveToHistory(updated);
    } else if (direction === "right" && index < pages.length - 1) {
      const updated = [...pages];
      [updated[index], updated[index + 1]] = [
        updated[index + 1],
        updated[index],
      ];
      setPages(updated);
      saveToHistory(updated);
    }
  };

  const handleAlignCenter = () => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;
    if (!centreSelection(canvas)) return;
    if (canvas.getActiveObjects().length > 1) return commitCanvas(canvas);

    canvas.renderAll();

    const facing = mirrorPhotos(currentPage);

    // Capture the new canvas state as JSON
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const newCanvasJson = captureCanvas(canvas);

    setPages((prevPages) => {
      const updated = withFacing(prevPages, facing).map((p) => {
        if (p.id !== currentPage) return p;

        const updatedElements = (p.elements || []).map((el: any) => {
          const fabObj = canvas.getObjects().find(
            (o) => (o as any).id === el.id || (o.get && o.get("id") === el.id)
          );
          if (fabObj) {
            return {
              ...el,
              left: fabObj.left,
              top: fabObj.top,
            };
          }
          return el;
        });

        return { ...p, elements: updatedElements, canvasData: newCanvasJson };
      });
      saveToHistory(updated);
      return updated;
    });
  };


  const removeFacingHalves = (ids: string[]): FacingChange => {
    const facing = facingPage(currentPage);
    if (!facing) return null;
    const halves = ids.map((id) => findPartner({ id }, facing.canvas)).filter((o): o is fabric.FabricImage => !!o);
    if (!halves.length) return null;
    withoutSelectionSync(() => {
      facing.canvas.discardActiveObject();
      facing.canvas.remove(...halves);
      facing.canvas.requestRenderAll();
    });
    return { id: facing.id, data: captureCanvas(facing.canvas) };
  };

  const handleDelete = () => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;

    const activeObjects = canvas.getActiveObjects();
    if (!activeObjects.length) return;

    // Helper to gather all IDs from objects and their children (for groups)
    const getAllIds = (objs: any[]): string[] => {
      let ids: string[] = [];
      objs.forEach((obj) => {
        const id = (obj as any).id || (obj.get && obj.get("id"));
        if (id && id !== "unknown") {
          ids.push(id);
        }

        // Check for nested objects in groups
        const nestedObjects =
          obj._objects || (obj.getObjects && obj.getObjects());
        if (nestedObjects && nestedObjects.length > 0) {
          ids = [...ids, ...getAllIds(nestedObjects)];
        }
      });
      return ids;
    };

    const idsToRemove = getAllIds(activeObjects);
    if (idsToRemove.length === 0) return;

    // 1. Remove from Fabric canvas first, with the other half of any photo across the fold
    const facing = removeFacingHalves(idsToRemove);
    activeObjects.forEach((obj) => {
      canvas.remove(obj);
    });

    canvas.discardActiveObject();
    canvas.renderAll();

    // 2. Capture the new canvas state as JSON
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const newCanvasJson = captureCanvas(canvas);

    // 3. Update React state for pages
    setPages((prevPages) => {
      const updated = withFacing(prevPages, facing).map((p) => {
        if (p.id !== currentPage) return p;

        // Filter out elements that were removed
        const filteredElements = (p.elements || []).filter((el: any) => {
          return !idsToRemove.includes(el.id);
        });

        return {
          ...p,
          elements: filteredElements,
          canvasData: newCanvasJson,
        };
      });
      saveToHistory(updated);
      return updated;
    });

    // 4. Update other state
    setSelectedElement(null);
    setElementPosition(null);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input or textarea
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && !!e.target.closest('[contenteditable="true"],select,[role="dialog"],[data-drag-panel]')) ||
        editingText !== null || editingImage !== null || editingShape !== null
      ) {
        return;
      }

      if (e.key.startsWith('Arrow') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const canvas = canvasInstances[currentPage];
        if (canvas && nudgeSelection(canvas, e.key)) { e.preventDefault(); commitCanvas(canvas); }
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        handleDelete();
      }

      // Copy/Paste shortcuts
      if (e.ctrlKey || e.metaKey || e.altKey) {
        if (e.key === "c" || e.key === "C") {
          e.preventDefault();
          handleCopy();
        } else if (e.key === "v" || e.key === "V") {
          e.preventDefault();
          handlePaste();
        }
      }

      // Undo/Redo shortcuts
      if (e.ctrlKey || e.metaKey) {
        if (e.key === "z") {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
        } else if (e.key === "y") {
          e.preventDefault();
          redo();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentPage, canvasInstances, historyState, clipboard, pages, editingText, editingImage, editingShape]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      // If a modal is open, we don't want to deselect anything from the global click
      // as the interaction is occurring with the modal.
      if (editingText || editingImage || editingShape) return;

      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node) &&
        !(e.target as HTMLElement).closest('.no-deselect')
      ) {
        // Click was outside the editor container
        const canvas = canvasInstances[currentPage];
        if (canvas && !(canvas as any).destroyed) {
          canvas.discardActiveObject();
          canvas.renderAll();
        }
        setSelectedElement(null);
        setElementPosition(null);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [currentPage, canvasInstances, editingText, editingImage, editingShape]);

  // When switching pages, force the newly-visible canvas to recalculate and re-render
  // (every mounted one, because folded cards and booklets show two pages at once)
  useEffect(() => {
    // Small delay to let the DOM update visibility first
    const timer = setTimeout(() => {
      Object.values(canvasInstances).forEach((canvas) => {
        if ((canvas as any).destroyed) return;
        canvas.calcOffset();
        canvas.requestRenderAll();
      });
    }, 50);
    return () => clearTimeout(timer);
  }, [currentPage, canvasInstances]);

  const trimCropFor = (p: { width?: number; height?: number }, canvasZoom = 1) => trimCropRect(p, bleed || 0, canvasZoom);

  // Latest mounted canvases, read when the async initial pass below finishes.

  // Generate thumbnails for pages that are NOT mounted, from their canvasData,
  // using an offscreen StaticCanvas so the page strip shows every page. Mounted
  // pages are skipped: the live-canvas effect below keeps those current, and
  // this async pass must not overwrite a newer live capture with the original.
  useEffect(() => {
    if (loading || pages.length === 0) return;
    let cancelled = false;

    const generateThumbnails = async () => {
      const thumbs: Record<number, string> = {};
      for (const p of pages) {
        if (cancelled) break;
        const liveCanvas = canvasInstancesRef.current[p.id];
        if (liveCanvas && !(liveCanvas as any).destroyed) continue;
        try {
          const thumb = await renderThumbnailFromData(p, bleed || 0);
          if (thumb) thumbs[p.id] = thumb;
        } catch (err) {
          console.warn(`[Thumbnail] Failed to generate thumbnail for page ${p.id}:`, err);
          const fallbackEl = document.createElement("canvas");
          fallbackEl.width = 100;
          fallbackEl.height = 140;
          const ctx = fallbackEl.getContext("2d");
          if (ctx) {
            ctx.fillStyle = p.backgroundColor || "#ffffff";
            ctx.fillRect(0, 0, 100, 140);
            thumbs[p.id] = fallbackEl.toDataURL("image/png");
          }
        }
      }
      if (cancelled) return;
      // A page may have been mounted (and captured live) while this ran.
      const live = canvasInstancesRef.current;
      for (const id of Object.keys(thumbs)) {
        const c = live[Number(id)];
        if (c && !(c as any).destroyed) delete thumbs[Number(id)];
      }
      setPageThumbnails(prev => ({ ...prev, ...thumbs }));
    };

    generateThumbnails();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, pages.length]); // Only run on initial load or when pages are added/removed

  // Update thumbnails from live canvas instances when they change. A canvas is
  // blank until its design and pictures have loaded, so wait for those that are
  // still loading rather than capturing an empty page.
  useEffect(() => {
    const captured = new Set<number>();
    let timer: ReturnType<typeof setTimeout>;
    const capture = () => {
      let stillLoading = false;
      const updated: Record<number, string> = {};
      let hasUpdates = false;

      for (const [pageIdStr, canvas] of Object.entries(canvasInstances)) {
        const pageId = Number(pageIdStr);
        if (captured.has(pageId)) continue;
        if (canvas && !(canvas as any).destroyed) {
          if (!(canvas as any).__ready) {
            stillLoading = true;
            continue;
          }
          captured.add(pageId);
          try {
            const pageForThumb = pages.find(pp => pp.id === pageId);
            updated[pageId] = canvas.toDataURL({
              format: "png",
              multiplier: 1,
              ...(pageForThumb ? trimCropFor(pageForThumb, canvas.getZoom()) : {}),
            });
            hasUpdates = true;
          } catch { /* skip */ }
        }
      }

      if (hasUpdates) {
        setPageThumbnails(prev => ({ ...prev, ...updated }));
      }
      if (stillLoading) timer = setTimeout(capture, 300);
    };
    timer = setTimeout(capture, 300);
    return () => clearTimeout(timer);
  }, [canvasInstances, currentPage, pages]);

  // Helper to extract elements from canvas JSON objects
  const extractElementsFromCanvasData = (canvasData: any) => {
    if (!canvasData || !canvasData.objects) return [];
    const elements: any[] = [];

    const extractElements = (objects: any[], parentId?: string) => {
      objects.forEach((obj: any, index: number) => {
        const type = obj.type?.toLowerCase();

        // Ensure EVERY object has a STABLE ID in the JSON
        if (!obj.id) {
          obj.id = parentId ? `${parentId}-${index}` : `obj-${index}`;
        }
        const id = obj.id;

        // Skip bleed guide objects (they'll be re-created dynamically)
        if (id?.startsWith('bleed-')) return;

        // Add ALL objects to the elements list to track them in state
        if (
          type === "text" ||
          type === "itext" ||
          type === "textbox"
        ) {
          elements.push({
            id: id,
            type: "text",
            content: obj.text || "",
            left: obj.left,
            top: obj.top,
            fontSize: obj.fontSize,
            fontFamily: obj.fontFamily,
            color: obj.fill,
            bold: obj.fontWeight === "bold",
            italic: obj.fontStyle === "italic",
            underline: obj.underline,
            align: obj.textAlign || "left",
            lineHeight: obj.lineHeight,
            width: obj.width,
            scaleX: obj.scaleX,
            scaleY: obj.scaleY,
            locked: !!obj.lockMovementX,
          });
        } else if (type === "image") {
          const isOval = Boolean(
            obj.isOval ||
            (obj.clipPath && ['ellipse', 'circle'].includes(obj.clipPath?.type?.toLowerCase()))
          );
          const borderWidth = Number(
            obj.customBorderWidth ??
            obj.borderWidth ??
            (obj.stroke && obj.strokeWidth ? obj.strokeWidth : 0)
          ) || 0;
          const borderColor = String(
            obj.customBorderColor ||
            obj.borderColor ||
            obj.stroke ||
            "#000000"
          );
          elements.push({
            id: id,
            type: "image",
            url: obj.src || "",
            left: obj.left,
            top: obj.top,
            width: obj.width * (obj.scaleX || 1),
            height: obj.height * (obj.scaleY || 1),
            scaleX: obj.scaleX || 1,
            scaleY: obj.scaleY || 1,
            rotation: obj.angle || 0,
            brightness: obj.brightness ?? 100,
            contrast: obj.contrast ?? 100,
            saturation: obj.saturation ?? 100,
            ghosting: obj.ghosting ?? (typeof obj.opacity === 'number' ? Math.round(obj.opacity * 100) : 100),
            opacity: typeof obj.opacity === 'number' ? obj.opacity : (obj.ghosting !== undefined ? obj.ghosting / 100 : 1),
            isOval,
            borderWidth,
            borderColor,
            locked: !!obj.lockMovementX,
          });
        } else if (type === "group") {
          elements.push({
            id: id,
            type: "group",
            left: obj.left,
            top: obj.top,
            width: obj.width * (obj.scaleX || 1),
            height: obj.height * (obj.scaleY || 1),
            locked: !!obj.lockMovementX,
          });
        } else {
          elements.push({
            id: id,
            type: type,
            left: obj.left,
            top: obj.top,
            locked: !!obj.lockMovementX,
          });
        }

        if (obj.objects) {
          extractElements(obj.objects, id);
        }
      });
    };

    extractElements(canvasData.objects);
    return elements;
  };

  useEffect(() => {
    // If context isn't initialized yet, and we don't have a template, wait!
    if (!template && !isInitialized) return;

    // If a template is provided, initialize from it
    if (template) {
      const bleedMm = template.bleed !== undefined ? template.bleed : 5;
      setBleed(bleedMm);

      const initializedPages = template.pages.map((p: any) => {
        // Extract elements from canvasData if elements array doesn't exist, and merge shape & border properties
        const extracted = extractElementsFromCanvasData(p.canvasData);
        const elements = (p.elements || extracted).map((el: any) => {
          if (el.type === "image") {
            const fromCanvas = extracted.find((ex: any) => ex.id === el.id);
            return {
              ...el,
              isOval: el.isOval !== undefined ? el.isOval : (fromCanvas?.isOval ?? false),
              borderWidth: el.borderWidth !== undefined ? el.borderWidth : (fromCanvas?.borderWidth ?? 0),
              borderColor: el.borderColor || fromCanvas?.borderColor || "#000000",
            };
          }
          return el;
        });

        // Filter out bleed guide objects from canvasData
        let cleanedCanvasData = p.canvasData;
        if (cleanedCanvasData && cleanedCanvasData.objects) {
          cleanedCanvasData = {
            ...cleanedCanvasData,
            objects: cleanedCanvasData.objects.filter(
              (obj: any) => !obj.id?.startsWith('bleed-')
            ),
          };
        }

        return {
          ...p,
          elements,
          canvasData: cleanedCanvasData,
          // Store the page dimensions (trim size, without bleed)
          width: p.width,
          height: p.height,
          backgroundColor: p.canvasData?.background || "#ffffff",
        };
      });

      let finalPages = [...initializedPages];

      const isBooklet = isBookletProduct || categoryConfig?.pageIncrement === 4 || /booklet/i.test(template?.category || initialCategory || quote?.category || "");

      // If loading an admin template (not a saved user design) and we have a quote or URL param specifying pages
      // Admin should not be restricted by quote when creating a template.
      if (!isAdminMode && !(template as any).isUserDesign && (isBooklet || categoryConfig?.canAddPages !== false)) {
        let parsedPages: number | null = null;
        if (quote && quote.pages) {
          const p = parseInt(quote.pages, 10);
          if (!isNaN(p) && p > 0) parsedPages = p;
        }
        if (!parsedPages && typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const p = parseInt(params.get("pages") || "", 10);
          if (!isNaN(p) && p > 0) parsedPages = p;
        }
        if (!parsedPages && typeof window !== "undefined") {
          try {
            const raw = sessionStorage.getItem("sfp-quote");
            if (raw) {
              const q = JSON.parse(raw);
              const p = parseInt(q.pages || "", 10);
              if (!isNaN(p) && p > 0) parsedPages = p;
            }
          } catch (e) {}
        }

        if (parsedPages && parsedPages > 0 && parsedPages !== finalPages.length) {

          if (parsedPages > finalPages.length) {
            const extraCount = parsedPages - finalPages.length;
            const refPage = finalPages[1] || finalPages[0];
            const width = refPage?.width || 419.53;
            const height = refPage?.height || 595.28;
            const bg = refPage?.backgroundColor || "#ffffff";
            
            // Booklets carry on the design of the inside spread; other products get blank pages.
            // Numbered on from the template's own pages: this can run twice while a design opens, and
            // the page previews are looked up by these numbers.
            const nextId = Math.max(0, ...finalPages.map((p: any) => Number(p.id) || 0)) + 1;
            const newPages = matchingContents(isBooklet ? finalPages : [], finalPages.length - 1, extraCount, "extra").map((contents, i) => ({
              id: nextId + i,
              width,
              height,
              backgroundColor: bg,
              ...contents,
            }));

            if (isBooklet && finalPages.length >= 2) {
              // In booklets: keep Front Cover and inside template pages, insert newPages,
              // then place the Back Cover as the final page!
              const frontAndInside = finalPages.slice(0, finalPages.length - 1);
              const backCover = finalPages[finalPages.length - 1];
              finalPages = [...frontAndInside, ...newPages, backCover];
            } else {
              finalPages.push(...newPages);
            }
          } else if (parsedPages < finalPages.length) {
            if (isBooklet && finalPages.length >= 2) {
              const keepInsideCount = Math.max(0, parsedPages - 2);
              const frontCover = finalPages[0];
              const insidePages = finalPages.slice(1, finalPages.length - 1).slice(0, keepInsideCount);
              const backCover = finalPages[finalPages.length - 1];
              finalPages = [frontCover, ...insidePages, backCover];
            } else {
              finalPages = finalPages.slice(0, parsedPages);
            }
          }
        }
      }

      if (finalPages.length > 0) {
        markExternallyLoaded();
        templateLoadedRef.current = true;
        if (!isAdminMode) {
          setCurrentStep(2);
        }

        setPages(finalPages);
        setCurrentPage(finalPages[0].id);
        setHistoryState({
          history: [JSON.stringify(finalPages)],
          index: 0,
        });

        // Initialize quote if it's missing (e.g. loaded directly from URL)
        if (!quote && setQuote) {
          const urlParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
          const defaultQty = urlParams?.get("qty") || "";
          let initialPrice = 0;
          const pagesStr = finalPages.length.toString();

          const catData = getCategoryData(template.categoryId, template.category);

          if (catData && catData.pricing?.prices) {
            if ((catData as any).id === "cat-001" || (catData as any).id === "cat-174" || (catData as any).slug === "booklets") {
              const pagePrices = (catData.pricing.prices as Record<string, Record<string, number>>)[pagesStr];
              if (pagePrices) initialPrice = pagePrices[defaultQty] || 0;
            } else {
              initialPrice = (catData.pricing.prices as Record<string, number>)[defaultQty] || 0;
            }
          }

          setQuote({
            category: template.category || catData?.name || "Custom Design",
            categoryId: template.categoryId || catData?.id,
            pages: pagesStr,
            qty: defaultQty,
            price: `$${initialPrice.toFixed(2)}`
          });
        } else if (quote && setQuote && parseInt(quote.pages || "0", 10) !== finalPages.length) {
          const pagesStr = finalPages.length.toString();
          const catData = getCategoryData(template?.categoryId || quote.categoryId, template?.category || quote.category);
          let newPriceStr = quote.price;
          if (catData && catData.pricing?.prices && ((catData as any).id === "cat-001" || (catData as any).id === "cat-174" || (catData as any).slug === "booklets")) {
            const pagePrices = (catData.pricing.prices as Record<string, Record<string, number>>)[pagesStr];
            if (pagePrices && pagePrices[quote.qty || "100"]) {
              newPriceStr = `$${Number(pagePrices[quote.qty || "100"]).toFixed(2)}`;
            }
          }
          setQuote({
            ...quote,
            pages: pagesStr,
            price: newPriceStr
          });
        }
      }

      setTimeout(() => {
        setLoading(false);
      }, 0);
      return;
    }

    // Initialize empty template if no template exists and we have a category config
    if (categoryConfig && !templateLoadedRef.current) {
      // If we already have pages from localStorage, check if they match the category rules.
      // If they don't match (e.g. admin started a new design for a different category), overwrite.
      const mismatch = pages.length === 0 || pages.length < categoryConfig.minPages || Math.abs((pages[0]?.width || 0) - categoryConfig.canvasWidth) > 1.0;
      const isNewProject = pages.length === 0 || (pages.length === 1 && (pages[0].elements?.length || 0) === 0 && !pages[0].canvasData);

      if (isNewProject || mismatch) {
        markExternallyLoaded();
        templateLoadedRef.current = true; // Pretend we loaded one so it doesn't try to fetch project.json
        if (!isAdminMode) {
          setCurrentStep(2);
        }

        let initialPages = categoryConfig.initialPageCount;
        const isBlankBooklet = isBookletProduct || categoryConfig?.pageIncrement === 4 || /booklet/i.test(initialCategory || quote?.category || "");
        
        // Only allow overriding pages if the category allows adding/removing pages
        if (isBlankBooklet || categoryConfig.canAddPages !== false) {
          let parsedPages: number | null = null;
          if (quote && quote.pages) {
            const p = parseInt(quote.pages, 10);
            if (!isNaN(p) && p > 0) parsedPages = p;
          }
          if (!parsedPages && typeof window !== "undefined") {
            const urlParams = new URLSearchParams(window.location.search);
            const p = parseInt(urlParams.get("pages") || "", 10);
            if (!isNaN(p) && p > 0) parsedPages = p;
          }
          if (!parsedPages && typeof window !== "undefined") {
            try {
              const raw = sessionStorage.getItem("sfp-quote");
              if (raw) {
                const q = JSON.parse(raw);
                const p = parseInt(q.pages || "", 10);
                if (!isNaN(p) && p > 0) parsedPages = p;
              }
            } catch (e) {}
          }
          if (parsedPages && parsedPages > 0) {
            initialPages = Math.max(categoryConfig.minPages, parsedPages);
          }
        }

        const newPages = Array.from({ length: initialPages }).map((_, i) => ({
          id: i + 1,
          name: pageLabel(i, initialPages, categoryConfig),
          elements: [],
          backgroundColor: "#ffffff",
          width: categoryConfig.canvasWidth,
          height: categoryConfig.canvasHeight,
        }));

        setTimeout(() => {
          setPages(newPages);
          setBleed(5);
          setCurrentPage(1);
          setHistoryState({
            history: [JSON.stringify(newPages)],
            index: 0,
          });
          setLoading(false);
        }, 0);
        return;
      }
    }

    // Check if we already have a loaded/saved project in the context
    // This avoids fetching project.json and overwriting our saved edits on refresh!
    const isNewProject = pages.length === 0 || (pages.length === 1 && (pages[0].elements?.length || 0) === 0 && !pages[0].canvasData);
    if (!isNewProject) {
      if (historyState.history.length === 0) {
        setHistoryState({
          history: [JSON.stringify(pages)],
          index: 0,
        });
      }
      setTimeout(() => {
        setLoading(false);
      }, 0);
      return;
    }

    // Fallback: load from static project.json
    const loadProject = async () => {
      try {
        const response = await fetch("/project/project.json");
        const data = await response.json();
        if (data.pages) {
          const bleedMm = data.bleed !== undefined ? data.bleed : 5;
          setBleed(bleedMm);
          if (data.unit) {
            setUnit(data.unit.toLowerCase() as any);
          }

          const initializedPages = data.pages.map((p: any) => {
            const extracted = extractElementsFromCanvasData(p.canvasData);
            const elements = (p.elements || extracted).map((el: any) => {
              if (el.type === "image") {
                const fromCanvas = extracted.find((ex: any) => ex.id === el.id);
                return {
                  ...el,
                  isOval: el.isOval !== undefined ? el.isOval : (fromCanvas?.isOval ?? false),
                  borderWidth: el.borderWidth !== undefined ? el.borderWidth : (fromCanvas?.borderWidth ?? 0),
                  borderColor: el.borderColor || fromCanvas?.borderColor || "#000000",
                };
              }
              return el;
            });

            // Filter out bleed guide objects from canvasData
            let cleanedCanvasData = p.canvasData;
            if (cleanedCanvasData && cleanedCanvasData.objects) {
              cleanedCanvasData = {
                ...cleanedCanvasData,
                objects: cleanedCanvasData.objects.filter(
                  (obj: any) => !obj.id?.startsWith('bleed-')
                ),
              };
            }

            let pageBg = p.canvasData?.background || "#ffffff";
            if (selectedBackground) {
              const matchedBg = backgrounds.find(b => b.id === selectedBackground);
              if (matchedBg && !matchedBg.isUpload) {
                pageBg = matchedBg.color?.match(/#\w+/)?.[0] || pageBg;
              }
            }

            if (cleanedCanvasData) {
              cleanedCanvasData = {
                ...cleanedCanvasData,
                background: pageBg,
              };
            }

            return {
              ...p,
              elements,
              canvasData: cleanedCanvasData,
              width: p.width,
              height: p.height,
              backgroundColor: pageBg,
            };
          });

          if (initializedPages.length > 0) {
            await preloadDesignFonts(initializedPages);
            const firstPageId = initializedPages[0].id;
            setPages(initializedPages);
            setCurrentPage((prev) => (prev === 1 ? firstPageId : prev));

            // Set initial history
            setHistoryState({
              history: [JSON.stringify(initializedPages)],
              index: 0,
            });
          } else {
            setPages(initializedPages);
          }
        }
      } catch (error) {
        console.error("Error loading project:", error);
      } finally {
        setLoading(false);
      }
    };

    if (initialCategoryId && !categoryConfig && !configLoaded) {
      // Wait for config to load before initializing
      return;
    }

    loadProject();
  }, [template, isInitialized, isAdminMode, categoryConfig, configLoaded, initialCategoryId]);

  const handleElementSelect = useCallback(
    (
      elementId: string,
      position: { x: number; y: number; width: number; height: number },
    ) => {
      if (selectionSyncOff.current) return; // the other half of a photo following along
      if (!elementId || elementId === "") {
        setSelectedElement(null);
        setElementPosition(null);
        return;
      }
      setSelectedElement(elementId);
      setElementPosition(position);
    },
    [setSelectedElement, setElementPosition],
  );

  const handleElementDoubleClick = useCallback(
    (
      elementId: string,
      position: { x: number; y: number; width: number; height: number },
      fabricObj?: any,
    ) => {
      if (!elementId || elementId === "") return;
      if (!isAdminMode && isSamplePhoto(fabricObj?.getSrc?.())) return; // one click already asked for their photo

      // Find in state first (to preserve ID and basic type if possible), looking at the
      // current page first because ids can repeat from one page to the next.
      let element = [...pages]
        .sort((a, b) => Number(b.id === currentPage) - Number(a.id === currentPage))
        .map((p) => p.elements || [])
        .flat()
        .find((e: any) => e.id === elementId);

      // Always fetch current values from the actual canvas object (ground truth)
      if (fabricObj) {
        const type = fabricObj.type?.toLowerCase();
        if (type === "text" || type === "itext" || type === "textbox") {
          let content = fabricObj.text || "";
          if (type === "textbox" && fabricObj._textLines) {
            content = fabricObj._textLines
              .map((line: string[]) => line.join(""))
              .join("\n");
          }
          element = {
            ...(element || {}),
            id: elementId,
            type: "text",
            content: content,
            left: fabricObj.left,
            top: fabricObj.top,
            fontSize: fabricObj.fontSize,
            fontFamily: fabricObj.fontFamily,
            color: (fabricObj.fill as string) || "#000000",
            bold: fabricObj.fontWeight === "bold",
            italic: fabricObj.fontStyle === "italic",
            underline: fabricObj.underline,
            align: fabricObj.textAlign || "left",
            lineHeight: fabricObj.lineHeight || 1.2,
          };
        } else if (type === "image") {
          const src =
            fabricObj.getSrc?.() ||
            fabricObj._element?.src ||
            fabricObj.src ||
            "";
          const curPage = pages.find((p) => p.id === currentPage);
          const stateEl = (curPage?.elements || []).find((e: any) => e.id === elementId) as ImageElement | undefined;
          const isOval = Boolean(
            (fabricObj as any)?.isOval ??
            (element as any)?.isOval ??
            stateEl?.isOval ??
            ((fabricObj as any)?.clipPath && ['ellipse', 'circle'].includes((fabricObj as any)?.clipPath?.type?.toLowerCase()))
          );
          const borderWidth = Number((fabricObj as any)?.customBorderWidth ?? (fabricObj as any)?.borderWidth ?? (element as any)?.borderWidth ?? stateEl?.borderWidth ?? 0);
          const borderColor = String((fabricObj as any)?.customBorderColor ?? (fabricObj as any)?.borderColor ?? (element as any)?.borderColor ?? stateEl?.borderColor ?? "#000000");

          element = {
            ...(element || {}),
            id: elementId,
            type: "image",
            url: src,
            photoCrop: readPhotoCrop(fabricObj),
            left: fabricObj.left,
            top: fabricObj.top,
            width: fabricObj.width * (fabricObj.scaleX || 1),
            height: fabricObj.height * (fabricObj.scaleY || 1),
            scaleX: fabricObj.scaleX || 1,
            scaleY: fabricObj.scaleY || 1,
            rotation: fabricObj.angle,
            brightness: (element as any)?.brightness ?? (fabricObj as any)?.brightness ?? stateEl?.brightness ?? 100,
            contrast: (element as any)?.contrast ?? (fabricObj as any)?.contrast ?? stateEl?.contrast ?? 100,
            saturation: (element as any)?.saturation ?? (fabricObj as any)?.saturation ?? stateEl?.saturation ?? 100,
            ghosting: (element as any)?.ghosting ?? (fabricObj as any)?.ghosting ?? (typeof fabricObj?.opacity === 'number' ? Math.round(fabricObj.opacity * 100) : stateEl?.ghosting ?? 100),
            opacity: typeof fabricObj?.opacity === 'number' ? fabricObj.opacity : ((element as any)?.opacity ?? (stateEl as any)?.opacity ?? 1),
            isOval,
            borderWidth,
            borderColor,
          };
        } else if (SHAPE_OBJECT_TYPES.includes(type)) {
          const isPattern = fabricObj.fill instanceof fabric.Pattern;
          let patternSource = "";
          if (isPattern && (fabricObj.fill as fabric.Pattern).source) {
            patternSource = ((fabricObj.fill as fabric.Pattern).source as HTMLImageElement).src || "";
          }

          element = {
            ...(element || {}),
            id: elementId,
            type: "shape",
            shapeType: type,
            left: fabricObj.left,
            top: fabricObj.top,
            // Displayed size; handleShapeUpdate converts edits back to scale.
            width: fabricObj.width * Math.abs(fabricObj.scaleX || 1),
            height: fabricObj.height * Math.abs(fabricObj.scaleY || 1),
            fill: !isPattern && typeof fabricObj.fill === "string" ? fabricObj.fill : SHAPE_DEFAULT_COLOR,
            rotation: fabricObj.angle,
            ...readShapeStyle(fabricObj),
            isPattern: isPattern,
            patternSource: patternSource,
            patternZoom: (fabricObj as any).patternZoom || 1,
            patternOffsetX: (fabricObj as any).patternOffsetX || 0,
            patternOffsetY: (fabricObj as any).patternOffsetY || 0,
          };
        }
      }

      if (element) {
        setElementPosition(position);
        if (element.type === "text") {
          setEditingText(element as TextElement);
        } else if (element.type === "image") {
          initialEditingImageRef.current = { ...(element as ImageElement) };
          setEditingImage(element as ImageElement);
        } else if (element.type === "shape") {
          setEditingShape(element as ShapeElement);
        }
      }
    },
    [pages, currentPage],
  );

  const handleTextSave = useCallback(
    (updatedText: TextElement) => {
      setWordingEdits((count) => count + 1);
      setPages((prevPages) => {
        return prevPages.map((p) => {
          if (p.id === currentPage) {
            const elements = p.elements || [];
            const exists = elements.some((e: any) => e.id === updatedText.id);
            return {
              ...p,
              elements: exists
                ? elements.map((e: any) =>
                  e.id === updatedText.id ? updatedText : e,
                )
                : [...elements, updatedText],
            };
          }
          return p;
        });
      });
      setEditingText(null);
      saveToHistory();
    },
    [currentPage],
  );

  const handleTextUpdate = useCallback(
    (updatedText: TextElement) => {
      setPages((prevPages) => {
        return prevPages.map((p) => {
          if (p.id === currentPage) {
            const elements = p.elements || [];
            return {
              ...p,
              elements: elements.map((e: any) =>
                e.id === updatedText.id ? { ...updatedText } : e,
              ),
            };
          }
          return p;
        });
      });
    },
    [currentPage],
  );

  const handleImageUpdate = useCallback(
    (updatedImage: ImageElement) => {
      const canvas = canvasInstances[currentPage];
      const currentUpdated = { ...updatedImage };
      let facing: FacingChange = null;
      if (canvas && !(canvas as any).destroyed) {
        const obj = canvas.getObjects().find(
          (o: any) => o.id === updatedImage.id || (o.get && o.get("id") === updatedImage.id)
        );
        if (obj) {
          if (updatedImage.rotation !== undefined && Math.abs((obj.angle || 0) - updatedImage.rotation) > 0.1) {
            const center = obj.getCenterPoint();
            obj.set({ angle: updatedImage.rotation });
            obj.setPositionByOrigin(center, "center", "center");
            obj.setCoords();
            currentUpdated.left = obj.left;
            currentUpdated.top = obj.top;
          }
          if (updatedImage.isOval !== undefined) {
            (obj as any).isOval = updatedImage.isOval;
            if (updatedImage.isOval) {
              obj.clipPath = new fabric.Ellipse({
                rx: obj.width! / 2,
                ry: obj.height! / 2,
                originX: "center",
                originY: "center",
              });
            } else {
              obj.clipPath = undefined;
            }
          }
          if (updatedImage.borderWidth !== undefined) {
            (obj as any).customBorderWidth = updatedImage.borderWidth;
          }
          if (updatedImage.borderColor !== undefined) {
            (obj as any).customBorderColor = updatedImage.borderColor;
          }
          applyImageBorderRender(obj);
          applyImageFilters(obj, updatedImage);
          canvas.requestRenderAll();
          facing = mirrorPhotos(currentPage, [obj]);
        }
      }

      setPages((prevPages) => {
        return withFacing(prevPages, facing).map((p) => {
          if (p.id === currentPage) {
            const elements = p.elements || [];
            const exists = elements.some((e: any) => e.id === currentUpdated.id);
            const updatedElements = exists
              ? elements.map((e: any) =>
                e.id === currentUpdated.id ? { ...currentUpdated } : e,
              )
              : [...elements, { ...currentUpdated }];

            return {
              ...p,
              elements: updatedElements,
            };
          }
          return p;
        });
      });
      setEditingImage({ ...currentUpdated });
    },
    [currentPage, canvasInstances],
  );

  const handleImageSave = useCallback(
    (savedImage: ImageElement) => {
      const canvas = canvasInstances[currentPage];
      const finalImage = { ...savedImage };
      let facing: FacingChange = null;
      if (canvas && !(canvas as any).destroyed) {
        const obj = canvas.getObjects().find(
          (o: any) => o.id === savedImage.id || (o.get && o.get("id") === savedImage.id)
        );
        if (obj) {
          if (savedImage.rotation !== undefined && Math.abs((obj.angle || 0) - savedImage.rotation) > 0.1) {
            const center = obj.getCenterPoint();
            obj.set({ angle: savedImage.rotation });
            obj.setPositionByOrigin(center, "center", "center");
            obj.setCoords();
            finalImage.left = obj.left;
            finalImage.top = obj.top;
          }
          canvas.requestRenderAll();
          facing = mirrorPhotos(currentPage, [obj]);
        }
      }

      setPages((prevPages) => {
        const updated = withFacing(prevPages, facing).map((p) => {
          if (p.id === currentPage) {
            const elements = p.elements || [];
            const exists = elements.some((e: any) => e.id === finalImage.id);
            const updatedElements = exists
              ? elements.map((e: any) =>
                e.id === finalImage.id ? { ...finalImage } : e,
              )
              : [...elements, { ...finalImage }];

            return {
              ...p,
              elements: updatedElements,
            };
          }
          return p;
        });
        setTimeout(() => saveToHistory(updated), 0);
        return updated;
      });

      initialEditingImageRef.current = null;
      setEditingImage(null);
      setSelectedElement(null);
    },
    [currentPage, canvasInstances, saveToHistory],
  );

  const handleImageCancel = useCallback(() => {
    const initial = initialEditingImageRef.current;
    let facing: FacingChange = null;
    if (initial) {
      const canvas = canvasInstances[currentPage];
      if (canvas && !(canvas as any).destroyed) {
        const obj = canvas.getObjects().find(
          (o: any) => o.id === initial.id || (o.get && o.get("id") === initial.id)
        );
        if (obj) {
          const center = obj.getCenterPoint();
          obj.set({
            angle: initial.rotation || 0,
            left: initial.left,
            top: initial.top,
          });
          obj.setPositionByOrigin(center, "center", "center");
          (obj as any).isOval = initial.isOval;
          obj.clipPath = initial.isOval
            ? new fabric.Ellipse({ rx: obj.width / 2, ry: obj.height / 2, originX: "center", originY: "center" })
            : undefined;
          (obj as any).customBorderWidth = initial.borderWidth;
          (obj as any).customBorderColor = initial.borderColor;
          applyImageFilters(obj, initial);
          obj.setCoords();
          canvas.requestRenderAll();
          facing = mirrorPhotos(currentPage, [obj]);
        }
      }

      setPages((prevPages) => {
        return withFacing(prevPages, facing).map((p) => {
          if (p.id === currentPage) {
            return {
              ...p,
              elements: (p.elements || []).map((e: any) =>
                e.id === initial.id ? { ...initial } : e,
              ),
            };
          }
          return p;
        });
      });
    }

    initialEditingImageRef.current = null;
    setEditingImage(null);
    setSelectedElement(null);
  }, [currentPage, canvasInstances]);

  const handleImageDelete = useCallback(
    (imageId: string) => {
      const facing = removeFacingHalves([imageId]);
      saveToHistory();
      setPages((prevPages) => {
        return withFacing(prevPages, facing).map((p) => {
          if (p.id === currentPage) {
            return {
              ...p,
              elements: (p.elements || []).filter((e: any) => e.id !== imageId),
            };
          }
          return p;
        });
      });
      initialEditingImageRef.current = null;
      setEditingImage(null);
      setSelectedElement(null);
    },
    [currentPage],
  );

  const handleShapeUpdate = useCallback(
    (updatedShape: ShapeElement) => {
      const canvas = canvasInstances[currentPage];
      const currentUpdated = { ...updatedShape };
      if (canvas && !(canvas as any).destroyed) {
        const obj = canvas.getObjects().find(
          (o: any) => o.id === updatedShape.id || (o.get && o.get("id") === updatedShape.id)
        );
        if (obj) {
          // Apply geometry directly: the PageCanvas sync skips position/scale
          // for the active object, and the shape is selected while editing.
          const geometry: Record<string, number> = {};
          if (updatedShape.left !== undefined && Math.abs((obj.left || 0) - updatedShape.left) > 0.05) {
            geometry.left = updatedShape.left;
          }
          if (updatedShape.top !== undefined && Math.abs((obj.top || 0) - updatedShape.top) > 0.05) {
            geometry.top = updatedShape.top;
          }
          // The modal edits the displayed size; Fabric stores base size × scale.
          const baseW = obj.width || 1;
          const baseH = obj.height || 1;
          if (updatedShape.width > 0 && Math.abs(baseW * Math.abs(obj.scaleX || 1) - updatedShape.width) > 0.05) {
            geometry.scaleX = updatedShape.width / baseW;
          }
          if (!isLineObject(obj) && updatedShape.height > 0 && Math.abs(baseH * Math.abs(obj.scaleY || 1) - updatedShape.height) > 0.05) {
            geometry.scaleY = updatedShape.height / baseH;
          }
          if (Object.keys(geometry).length) obj.set(geometry);

          if (updatedShape.rotation !== undefined && Math.abs((obj.angle || 0) - updatedShape.rotation) > 0.1) {
            const center = obj.getCenterPoint();
            obj.set({ angle: updatedShape.rotation });
            obj.setPositionByOrigin(center, "center", "center");
          }

          applyShapeStyle(obj, updatedShape);
          if (!updatedShape.isPattern && !isLineObject(obj) && updatedShape.fill) {
            obj.set({ fill: updatedShape.fill });
          }
          obj.setCoords();
          canvas.requestRenderAll();

          currentUpdated.left = obj.left;
          currentUpdated.top = obj.top;
          currentUpdated.scaleX = obj.scaleX;
          currentUpdated.scaleY = obj.scaleY;
        }

        // State stores base size + scale (what a canvas snapshot stores), so a
        // re-created object is not scaled twice; the modal keeps display size.
        const stateShape: ShapeElement = obj
          ? { ...currentUpdated, width: obj.width || currentUpdated.width, height: obj.height || 0 }
          : currentUpdated;

        setPages((prevPages) => {
          const updated = prevPages.map((p) => {
            if (p.id !== currentPage) return p;
            const elements = p.elements || [];
            const exists = elements.some((e: any) => e.id === stateShape.id);
            return {
              ...p,
              elements: exists
                ? elements.map((e: any) => (e.id === stateShape.id ? { ...stateShape } : e))
                : [...elements, { ...stateShape }],
            };
          });
          // One undo step per burst of edits (e.g. a slider drag), not per tick.
          if (shapeHistoryTimerRef.current) clearTimeout(shapeHistoryTimerRef.current);
          shapeHistoryTimerRef.current = setTimeout(() => saveToHistory(updated), 400);
          return updated;
        });
        setHasUnsavedChanges(true);
      }
      setEditingShape({ ...currentUpdated });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentPage, canvasInstances],
  );

  const handleShapeDelete = useCallback(
    (shapeId: string) => {
      saveToHistory();
      setPages((prevPages) => {
        return prevPages.map((p) => {
          if (p.id === currentPage) {
            return {
              ...p,
              elements: (p.elements || []).filter((e: any) => e.id !== shapeId),
            };
          }
          return p;
        });
      });
      setEditingShape(null);
      setSelectedElement(null);
    },
    [currentPage],
  );

  const handleModalClose = useCallback(() => {
    initialEditingImageRef.current = null;
    setEditingText(null);
    setEditingImage(null);
    setEditingShape(null);
    setSelectedElement(null);
  }, [setEditingText, setEditingImage, setEditingShape, setSelectedElement]);

  const handleOpenEditModal = useCallback(() => {
    if (!selectedElement || selectedElement === "__selection__") return;
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;
    const activeObject = canvas.getActiveObject();
    if (!activeObject) return;

    const boundingRect = activeObject.getBoundingRect();
    const position = {
      x: boundingRect.left,
      y: boundingRect.top,
      width: boundingRect.width,
      height: boundingRect.height
    };

    handleElementDoubleClick(selectedElement, position, activeObject);
  }, [selectedElement, currentPage, canvasInstances, handleElementDoubleClick]);

  const handleImagePickerClose = useCallback(() => {
    setIsImagePickerOpen(false);
    setReplaceImageId(null);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f0f4f8]">
        <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-blue-500 uppercase tracking-widest animate-pulse">Loading Design...</p>
        <p className="text-xs text-slate-400 mt-2">Preparing your template</p>
      </div>
    );
  }

  const page = pages.find((p) => p.id === currentPage);

  // ── Open pairs (folded cards and booklets) ──
  // Pages 2-3, 4-5… are edited side by side as they will be seen. Each keeps its own canvas, so
  // saving, pricing and the print PDF still deal in single pages. Phones are too narrow for two.
  const currentPageIndex = Math.max(0, pages.findIndex((p) => p.id === currentPage));
  const pageCategory = currentCategoryIdentifier || isBookletProduct;
  const inViewWith = (index: number) =>
    viewportWidth >= 768 ? pagesInView(index, pages.length, pageCategory) : [index];
  const visibleIndexes = inViewWith(currentPageIndex);
  const isSpread = visibleIndexes.length === 2;
  // Both pages of a pair are kept loaded, even on a phone, so a photo across the fold stays in step.
  const pairedIndexes = pagesInView(currentPageIndex, pages.length, pageCategory);
  // eslint-disable-next-line react-hooks/refs
  spreadRef.current = pairedIndexes.length === 2
    ? { left: pages[pairedIndexes[0]], right: pages[pairedIndexes[1]], open: isSpread, bleedPt: (bleed || 0) * PT_PER_MM_THUMB }
    : null;
  const nextPageIndex = visibleIndexes[visibleIndexes.length - 1] + 1;
  const previousPageIndex = inViewWith(Math.max(0, visibleIndexes[0] - 1))[0] < visibleIndexes[0]
    ? inViewWith(visibleIndexes[0] - 1)[0]
    : -1;

  // A pair is moved right, and then shrunk only as far as it must be, to stay clear of the tools
  // where they start (220 wide).
  const roomLeft = toolsHomeX + 220 + 12;
  const spreadTrimWidth = isSpread
    ? visibleIndexes.reduce((sum, i) => sum + (pages[i].width || 595.3), 0) + 2 * (bleed || 0) * PT_PER_MM_THUMB
    : 0;
  const viewZoom = isSpread
    ? zoom * Math.min(1, (editArea.left + editArea.width - 48 - roomLeft) / spreadTrimWidth)
    : zoom;
  const spreadShift = isSpread
    ? Math.max(0, roomLeft - (editArea.left + editArea.width / 2 - (spreadTrimWidth * viewZoom) / 2))
    : 0;
  // Centred, so twice the shift; once zoomed wider than the screen, just enough to clear the tools
  const spreadMargin = Math.min(spreadShift * 2, Math.max(0, roomLeft - editArea.left - 48));
  const trimInset = (bleed || 0) * PT_PER_MM_THUMB * viewZoom + 1;

  // "Fold" sits just above the card, or above the bleed when that is showing
  const foldTop = showBleedGuides && bleed > 0 ? -20 : trimInset - 22;

  /** The page as it is on screen now, without guides, selection or zoom. */
  const livePageImage = (p: Page) => {
    const activeCanvas = canvasInstances[p.id];
    if (!activeCanvas) return undefined;
    const prevZoom = activeCanvas.getZoom() || 1;
    const prevW = activeCanvas.getWidth();
    const prevH = activeCanvas.getHeight();
    const bleedPt = (bleed || 0) * (72 / 25.4);
    const unzoomedW = (p.width || 595.3) + bleedPt * 2;
    const unzoomedH = (p.height || 841.9) + bleedPt * 2;

    // Temporarily hide bleed guides, clear selection, and normalize zoom to 1
    const bleedGuides = activeCanvas.getObjects().filter(o => (o as any).id?.startsWith('bleed-'));
    bleedGuides.forEach(o => o.set('visible', false));

    const activeObject = activeCanvas.getActiveObject();
    activeCanvas.discardActiveObject();
    try {
      if (prevZoom !== 1) {
        activeCanvas.setZoom(1);
        activeCanvas.setDimensions({ width: unzoomedW, height: unzoomedH });
      }
      activeCanvas.requestRenderAll();

      // Export full unzoomed page (trim + bleed)
      return activeCanvas.toDataURL({
        format: "png",
        multiplier: 4,
      });
    } finally {
      if (prevZoom !== 1) {
        activeCanvas.setZoom(prevZoom);
        activeCanvas.setDimensions({ width: prevW, height: prevH });
      }
      bleedGuides.forEach(o => o.set('visible', true));
      if (activeObject) {
        activeCanvas.setActiveObject(activeObject);
      }
      activeCanvas.requestRenderAll();
    }
  };

  const downloadPDF = async () => {
    if (pages.length === 0) return;

    try {
      const doc = await buildPrintPdf(pages, bleed || 0, { livePageImage: (p) => livePageImage(p as Page) });
      doc.save(`preview-${Date.now()}.pdf`);
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast.error("Failed to generate PDF. Please try again.");
    }
  };

  const handleNext = async () => {
    if (currentStep === 1) {
      setCurrentStep(2);
      router.push("/editor");
      return;
    }

    if (currentStep === 2) {
      if (nextPageIndex < pages.length) {
        handlePageChange(pages[nextPageIndex].id);
        return;
      }
      setIsReviewMode(true);
      return;
    }

    if (currentStep === 3) {
      await downloadPDF();
    }
  };

  const handleBack = () => {
    if (currentStep === 2) {
      if (previousPageIndex >= 0) {
        handlePageChange(pages[previousPageIndex].id);
        return;
      }
      
      if (isUserDesign) {
        router.push("/my-designs");
        return;
      }

      setCurrentStep(1);
      router.push("/select-design");
      return;
    }

    if (currentStep === 3) {
      setCurrentStep(2);
      setIsReviewMode(true);
      router.push("/editor");
      return;
    }
  };

  const handleAddText = () => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;

    // Use IText to allow auto-width (shrink wrap to text)
    const text = new fabric.IText("New Text", {
      left: 100,
      top: 100,
      fontFamily: "Arial",
      fontSize: 40,
      fill: "#000000",
      id: `text-${Date.now()}`,
      editable: false, // Disable native editing to use modal
      lockScalingFlip: true,
      hasControls: true,
    });

    canvas.add(text);
    canvas.setActiveObject(text);
    canvas.renderAll();

    // Also update elements array for consistency
    const newText: TextElement = {
      id: (text as any).id as string,
      type: "text",
      content: "New Text",
      left: 100,
      top: 100,
      fontSize: 40,
      fontFamily: "Arial",
      color: "#000000",
      bold: false,
      italic: false,
      underline: false,
      align: "left",
    };

    const updated = pages.map((p) => {
      if (p.id === currentPage) {
        return {
          ...p,
          elements: [...(p.elements || []), newText],
        };
      }
      return p;
    });
    setPages(updated);
    saveToHistory(updated);

    // Open TextEditModal immediately
    const rect = text.getBoundingRect();
    setElementPosition({
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
    });
    setEditingText(newText);
  };

  const handleImageUpload = (data: string) => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;

    if (replaceImageId) {
      fabric.FabricImage.fromURL(data, {
        crossOrigin: "anonymous",
      }).then((newImg) => {
        const curPage = pages.find((p) => p.id === currentPage);
        const existingEl = curPage?.elements?.find((e: any) => e.id === replaceImageId) as ImageElement | undefined;
        const targetObj = canvas.getObjects().find((obj) => (obj as any).id === replaceImageId);

        const isOval = Boolean(
          (targetObj as any)?.isOval ??
          existingEl?.isOval ??
          ((targetObj as any)?.clipPath && ['ellipse', 'circle'].includes((targetObj as any)?.clipPath?.type?.toLowerCase()))
        );
        const borderWidth = Number((targetObj as any)?.customBorderWidth ?? (targetObj as any)?.borderWidth ?? existingEl?.borderWidth ?? 0);
        const borderColor = String((targetObj as any)?.customBorderColor ?? (targetObj as any)?.borderColor ?? existingEl?.borderColor ?? "#000000");

        if (targetObj && targetObj.type === "image") {
          const imgObj = targetObj as fabric.FabricImage;
          const wasSample = !isAdminMode && isSamplePhoto(imgObj.getSrc());
          const frameW = imgObj.getScaledWidth();
          const frameH = imgObj.getScaledHeight();

          imgObj.setSrc(data, { crossOrigin: "anonymous" }).then(() => {
            const targetW = existingEl?.width || (imgObj.width! * (imgObj.scaleX || 1)) || 200;
            const targetH = existingEl?.height || (imgObj.height! * (imgObj.scaleY || 1)) || 200;
            const fill = fillFrame(imgObj.width!, imgObj.height!, frameW, frameH);
            const scale = isAdminMode ? Math.min(targetW / imgObj.width!, targetH / imgObj.height!) : fill.scale;
            imgObj.set({
              cropX: 0,
              cropY: 0,
              ...(!isAdminMode && { width: fill.width, height: fill.height, cropX: fill.cropX, cropY: fill.cropY }),
              scaleX: scale,
              scaleY: scale,
            });

            // Reapply oval clipPath sized to the new image dimensions
            if (isOval) {
              imgObj.clipPath = new fabric.Ellipse({
                rx: imgObj.width! / 2,
                ry: imgObj.height! / 2,
                originX: "center",
                originY: "center",
              });
            } else {
              imgObj.clipPath = undefined;
            }

            (imgObj as any).isOval = isOval;
            (imgObj as any).customBorderWidth = borderWidth;
            (imgObj as any).customBorderColor = borderColor;
            applyImageBorderRender(imgObj);
            applyImageFilters(imgObj, {
              brightness: existingEl?.brightness ?? 100,
              contrast: existingEl?.contrast ?? 100,
              saturation: existingEl?.saturation ?? 100,
              ghosting: existingEl?.ghosting ?? 100,
            });

            imgObj.setCoords();
            canvas.renderAll();

            const updatedElements = curPage?.elements?.map((e: any) => e.id === replaceImageId ? {
              ...e,
              url: data,
              photoCrop: readPhotoCrop(imgObj),
              width: imgObj.width! * scale,
              height: imgObj.height! * scale,
              scaleX: scale,
              scaleY: scale,
              isOval,
              borderWidth,
              borderColor,
            } : e) || [];

            const facing = mirrorPhotos(currentPage, [imgObj]);
            const updated = withFacing(pages, facing).map((p) => {
              if (p.id === currentPage) {
                return {
                  ...p,
                  elements: updatedElements,
                };
              }
              return p;
            });
            setPages(updated);
            saveToHistory(updated);

            // Their first photo is simply shown on the card; a double-click opens the photo editor.
            if (wasSample) return;

            // Reopen photo editor modal with the new image, preserving shape & border
            const rect = imgObj.getBoundingRect();
            setElementPosition({
              x: rect.left,
              y: rect.top,
              width: rect.width,
              height: rect.height,
            });
            const updatedImageElement: ImageElement = {
              id: replaceImageId,
              type: "image",
              url: data,
              photoCrop: readPhotoCrop(imgObj),
              left: imgObj.left,
              top: imgObj.top,
              width: imgObj.width! * scale,
              height: imgObj.height! * scale,
              scaleX: scale,
              scaleY: scale,
              rotation: imgObj.angle,
              brightness: existingEl?.brightness ?? 100,
              contrast: existingEl?.contrast ?? 100,
              saturation: existingEl?.saturation ?? 100,
              ghosting: existingEl?.ghosting ?? 100,
              isOval,
              borderWidth,
              borderColor,
            };
            initialEditingImageRef.current = { ...updatedImageElement };
            setEditingImage(updatedImageElement);
          });
        } else {
          // If targetObj not currently found on canvas, update elements in state
          const updated = pages.map((p) => {
            if (p.id === currentPage) {
              return {
                ...p,
                elements: p.elements?.map((e: any) => e.id === replaceImageId ? {
                  ...e,
                  url: data,
                  isOval,
                  borderWidth,
                  borderColor,
                } : e) || []
              };
            }
            return p;
          });
          setPages(updated);
          saveToHistory(updated);
        }
        setReplaceImageId(null);
      });
      return;
    }

    fabric.FabricImage.fromURL(data, {
      crossOrigin: "anonymous",
    }).then((img) => {
      // Scale image to fit canvas
      const scale = Math.min(200 / img.width!, 200 / img.height!);
      img.set({
        scaleX: scale,
        scaleY: scale,
        left: 100,
        top: 100,
        id: `image-${Date.now()}`,
      });

      canvas.add(img);
      canvas.setActiveObject(img);
      canvas.renderAll();

      // Update elements array
      const newImage: ImageElement = {
        id: (img as any).id as string,
        type: "image",
        url: data,
        left: 100,
        top: 100,
        width: img.width! * scale,
        height: img.height! * scale,
        rotation: 0,
        brightness: 100,
        contrast: 100,
        saturation: 100,
        ghosting: 100,
      };

      const updated = pages.map((p) => {
        if (p.id === currentPage) {
          return {
            ...p,
            elements: [...(p.elements || []), newImage],
          };
        }
        return p;
      });
      setPages(updated);
      saveToHistory(updated);
    });
  };

  const handleAddImage = () => {
    openPhotoPicker();
  };

  const handleAlign = (
    type: "left" | "center" | "right" | "top" | "middle" | "bottom" | "both",
  ) => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;

    const activeObject = canvas.getActiveObject();
    if (!activeObject) return;

    const currentZoom = canvas.getZoom() || 1;
    const rawBound = activeObject.getBoundingRect();
    const bound = {
      left: rawBound.left / currentZoom,
      top: rawBound.top / currentZoom,
      width: rawBound.width / currentZoom,
      height: rawBound.height / currentZoom,
    };
    const sceneWidth = (canvas.width || 0) / currentZoom;
    const sceneHeight = (canvas.height || 0) / currentZoom;

    switch (type) {
      case "left":
        activeObject.set({ left: (activeObject.left || 0) - bound.left });
        break;
      case "center":
        activeObject.set({
          left: (activeObject.left || 0) + ((sceneWidth - bound.width) / 2 - bound.left),
        });
        break;
      case "right":
        activeObject.set({
          left: (activeObject.left || 0) + (sceneWidth - bound.left - bound.width),
        });
        break;
      case "top":
        activeObject.set({ top: (activeObject.top || 0) - bound.top });
        break;
      case "middle":
        activeObject.set({
          top: (activeObject.top || 0) + ((sceneHeight - bound.height) / 2 - bound.top),
        });
        break;
      case "bottom":
        activeObject.set({
          top: (activeObject.top || 0) + (sceneHeight - bound.top - bound.height),
        });
        break;
      case "both":
        activeObject.set({
          left: (activeObject.left || 0) + ((sceneWidth - bound.width) / 2 - bound.left),
          top: (activeObject.top || 0) + ((sceneHeight - bound.height) / 2 - bound.top),
        });
        break;
    }

    activeObject.setCoords();
    canvas.renderAll();

    commitCanvas(canvas);
  };

  const changeLayer = (direction: 'front' | 'back') => {
    const canvas = canvasInstances[currentPage];
    if (!canvas?.getActiveObjects().length) return;
    reorderSelection(canvas, direction);
    const facing = facingPage(currentPage);
    if (facing) canvas.getActiveObjects().forEach((obj) => {
      const partner = findPartner(obj, facing.canvas);
      if (partner) withoutSelectionSync(() => { facing.canvas.setActiveObject(partner); reorderSelection(facing.canvas, direction); });
    });
    commitCanvas(canvas);
  };
  /** Make the object with this id the canvas's sole active object. */
  const selectCanvasObjectById = (id: string) => {
    const canvas = canvasInstances[currentPage];
    const obj = canvas?.getObjects().find((o: any) => o.id === id);
    if (!canvas || !obj) return false;
    if (canvas.getActiveObject() !== obj) canvas.setActiveObject(obj);
    return true;
  };
  const handleBringToFront = () => changeLayer('front');
  const handleSendToBack = () => changeLayer('back');

  const handleTextPropertyChange = (property: string, value: any) => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;
    const activeObject = canvas.getActiveObject();
    if (
      !activeObject ||
      !(
        activeObject.type === "text" ||
        activeObject.type === "itext" ||
        activeObject.type === "textbox"
      )
    )
      return;

    activeObject.set({ [property]: value });
    canvas.renderAll();

    // Sync to state
    const objectId = (activeObject as any).id;
    if (objectId) {
      setPages((prevPages) => {
        const updated = prevPages.map((p) => {
          if (p.id !== currentPage) return p;
          return {
            ...p,
            elements: p.elements.map((el: any) => {
              if (el.id !== objectId) return el;
              const updatedEl = { ...el, [property]: value };
              // If it's alignment, use the specific property name 'align' in our state
              if (property === "textAlign") updatedEl.align = value;
              return updatedEl;
            }),
          };
        });
        saveToHistory(updated);
        return updated;
      });
    }
  };

  const handleSelectBackground = (id: string) => {
    setSelectedBackground(id);
    const bg = backgrounds.find((b) => b.id === id);
    if (!bg?.isUpload) {
      handleBackgroundColorChange(bg?.color?.match(/#\w+/)?.[0] || "#ffffff");
    }
  };

  const getActionButton = () => {
    if (isAdminMode) {
      if (currentStep === 1) return "Next";
      if (currentStep === 2) return "Next";
      return "Save Template";
    }
    if (currentStep === 1) return "Next";
    if (currentStep === 2) return "Next";
    return "Purchase";
  };



  const adminActiveStep = currentStep === 3 ? 3 : isReviewMode ? 2 : 1;
  const activeStep = isAdminMode ? adminActiveStep : (currentStep === 3 ? 5 : isReviewMode ? 4 : 3);

  const steps = isAdminMode
    ? [
      { id: 1, label: "Edit Page" },
      { id: 2, label: "Review" },
      { id: 3, label: "Add Content Upload Design" },
    ]
    : [
      { id: 3, label: "Edit Pages" },
      { id: 4, label: "Review" },
      { id: 5, label: "Checkout" },
    ];

  const handleStepClick = (stepId: number) => {
    if (isAdminMode) {
      if (stepId === 1) {
        setIsReviewMode(false);
        setCurrentStep(2);
      } else if (stepId === 2) {
        setIsReviewMode(true);
        setCurrentStep(2);
      } else if (stepId === 3) {
        setCurrentStep(3);
      }
      return;
    }
    if (stepId === 1) {
      const categorySlug = quote?.category
        ? (quote.category.toLowerCase().includes("booklet") ? "booklets"
          : quote.category.toLowerCase().includes("folded") ? "foldedCards"
            : quote.category.toLowerCase().includes("flat") ? "flatCards"
              : "bookmarks")
        : "booklets";
      router.push(`/pricing?type=${categorySlug}`);
    } else if (stepId === 2) {
      router.push("/select-design");
    } else if (stepId === 3) {
      setIsReviewMode(false);
      setCurrentStep(2);
      router.push("/editor");
    } else if (stepId === 4) {
      setIsReviewMode(true);
      setCurrentStep(2);
      router.push("/editor");
    } else if (stepId === 5) {
      router.push("/checkout");
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full min-w-0 flex flex-col bg-[#E8F1F8] overflow-x-hidden">
      {/* Stepper Header */}
      <div className="w-full bg-white border-b border-blue-100 py-4 px-6 shadow-sm z-50">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between">

          {/* LEFT AREA: Previous button for Editor */}
          <div className="w-[120px] sm:w-[170px] flex-shrink-0 flex items-center">
            {currentStep === 2 && !isReviewMode && (
              <Button
                disabled={previousPageIndex < 0}
                onClick={() => handlePageChange(pages[previousPageIndex].id)}
                variant="outline"
                className="border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-wider"
                title="Previous Page"
                aria-label="Previous Page"
              >
                <ChevronLeft className="w-4 h-4" /> <span className="hidden sm:inline">Previous Page</span>
              </Button>
            )}
          </div>

          {/* User Design Title Input (Only when not in admin mode) */}
          {!isAdminMode && (
            <div className="flex ml-2 sm:ml-4 mr-auto items-center relative group">
              <input 
                type="text" 
                value={userDesignTitle}
                onChange={(e) => {
                  setUserDesignTitle(e.target.value);
                  setHasUnsavedChanges(true);
                  if (saveStatus !== "Auto-saving..." && saveStatus !== "Saving...") {
                    setSaveStatus("Save");
                  }
                }}
                className="text-sm font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-md hover:border-[#1C75BC] focus:border-[#1C75BC] focus:bg-white focus:ring-2 focus:ring-blue-100 px-3 py-1.5 outline-none transition-all w-28 sm:w-32 focus:w-48 xl:w-48 xl:focus:w-64 text-ellipsis"
                placeholder="Enter design name..."
                title="Rename your design"
              />
              <Edit className="w-3.5 h-3.5 text-[#1C75BC] absolute right-2.5 pointer-events-none opacity-50 group-hover:opacity-100 transition-opacity" />
            </div>
          )}

          {/* Stepper */}
          <div className="flex-1 max-w-4xl flex items-center justify-between mx-4 overflow-x-auto no-scrollbar">
            {steps.map((step, idx) => {
              const isCompleted = step.id < activeStep;
              const isActive = step.id === activeStep;

              return (
                <div key={step.id} className="flex items-center flex-1 last:flex-initial">
                  <button
                    onClick={() => handleStepClick(step.id)}
                    disabled={!isCompleted && !isActive}
                    className={`flex items-center gap-2 text-left focus:outline-none transition-all group ${isCompleted || isActive ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                      }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${isActive
                          ? "bg-[#1C75BC] text-white ring-4 ring-blue-100"
                          : isCompleted
                            ? "bg-emerald-500 text-white"
                            : "bg-slate-100 text-slate-400"
                        }`}
                    >
                      {isCompleted ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        idx + 1
                      )}
                    </div>
                    <div className="hidden md:block">
                      <span
                        className={`block text-xs font-bold uppercase tracking-wider ${isActive
                            ? "text-[#1C75BC]"
                            : isCompleted
                              ? "text-emerald-600 group-hover:text-emerald-700"
                              : "text-slate-400"
                          }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  </button>

                  {idx < steps.length - 1 && (
                    <div
                      className={`flex-1 h-0.5 mx-4 rounded-full transition-all ${step.id < activeStep ? "bg-emerald-500" : "bg-slate-200"
                        }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* RIGHT AREA: Next / Review button for Editor + Save Status */}
          <div className="w-[120px] sm:w-[250px] flex-shrink-0 flex items-center justify-end gap-2 sm:gap-4">
            {currentStep === 2 && !isReviewMode && (
              nextPageIndex < pages.length ? (
                <Button
                  onClick={() => handlePageChange(pages[nextPageIndex].id)}
                  className="bg-[#1C75BC] hover:bg-[#15609c] text-white flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-wider"
                  title="Next Page"
                  aria-label="Next Page"
                >
                  <span className="hidden sm:inline">Next Page</span> <ChevronRight className="w-4 h-4" />
                </Button>
              ) : (
                <Button
                  onClick={() => setIsReviewMode(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-wider"
                >
                  <span className="hidden sm:inline">Review Design</span> <Sparkles className="w-4 h-4 hidden sm:inline" />
                </Button>
              )
            )}

            {/* Save Button / Status Indicator */}
            <button
              onClick={handleSaveClick}
              disabled={saveStatus === "Saving..."}
              className="hidden sm:flex items-center gap-2 pl-2 sm:pl-4 border-l border-slate-200 hover:opacity-80 transition-opacity"
            >
              <div
                className={`w-2 h-2 rounded-full ${
                  saveStatus === "Saving..." || saveStatus === "Auto-saving..."
                    ? "bg-amber-500 animate-pulse"
                    : saveStatus === "Saved" || saveStatus === "Saved ✓" || !hasUnsavedChanges
                      ? "bg-emerald-500"
                      : "bg-rose-500"
                  }`}
              />
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {saveStatus}
              </span>
            </button>
          </div>
        </div>
      </div>

      {currentStep === 1 && (
        <div className="flex-1 flex flex-col items-center p-4 md:p-8">
          <div className="w-full max-w-6xl flex justify-between items-center mb-8 px-4">
            <Button
              onClick={handleBack}
              disabled={currentStep === 1}
              variant="outline"
              className="border-[#1C75BC] text-[#1C75BC] hover:bg-[#ebf3f9] font-bold"
            >
              Back
            </Button>
            <Button
              onClick={handleNext}
              className="bg-[#4A86E8] hover:bg-[#3b6dc2] text-white font-bold"
            >
              Next
            </Button>
          </div>
          <div className="w-full max-w-6xl bg-white rounded-xl border border-gray-100 p-4 md:p-12">
            <h2 className="text-xl font-bold text-gray-800 mb-8">
              Step 1 - Choose your background
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 md:gap-6">
              {backgrounds.map((bg) => (
                <div
                  key={bg.id}
                  onClick={() => handleSelectBackground(bg.id)}
                  className={`relative cursor-pointer group transition-all rounded-lg overflow-hidden border-2 ${selectedBackground === bg.id ? "border-[#1C75BC]" : "border-gray-200 hover:border-blue-300"}`}
                >
                  <div
                    className={`aspect-[3/4] ${bg.color} flex items-center justify-center`}
                  >
                    {bg.isUpload ? (
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-16 h-20 bg-gray-100 rounded flex items-center justify-center relative shadow-sm">
                          <div className="text-[10px] font-bold text-red-500">
                            PDF
                          </div>
                          <div className="absolute -bottom-2 -right-2">
                            <Plus className="w-5 h-5 text-blue-500" />
                          </div>
                        </div>
                        <ImageGalleryModal
                          isOpen={isImagePickerOpen}
                          isAdminMode={isAdminMode}
                          onClose={() => setIsImagePickerOpen(false)}
                          onSelectImage={handleImageUpload}
                          designId={designId || template?.id || sessionDesignId}
                        />
                      </div>
                    ) : (
                      <div className="w-16 h-24 border-2 border-white/50 rounded-full opacity-40" />
                    )}
                  </div>
                  <div className="bg-[#1C75BC] text-white py-2 text-center text-xs font-bold uppercase tracking-wide">
                    {bg.name}
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {currentStep === 2 && (
        <div style={{ display: isReviewMode ? 'none' : 'contents' }}>

          {/* Page Thumbnails */}
          <div className="w-full min-w-0 overflow-x-auto custom-scrollbar border-b border-gray-100 bg-white/70 backdrop-blur-sm">
            {isBookletProduct && (
              <div className="flex items-center justify-center gap-3 pt-3 px-4">
                <div className="inline-flex items-center gap-2.5 bg-blue-50/90 border border-blue-200/80 px-3.5 py-1 rounded-full text-xs shadow-xs">
                  <span className="font-bold text-[#1C75BC]">{pages.length} Pages</span>
                  <span className="text-blue-300">•</span>
                  <span className="text-slate-600 font-medium">{quote?.qty || 100} copies</span>
                  <span className="text-blue-300">•</span>
                  <span className="font-extrabold text-emerald-600">{quote?.price || "$0.00"}</span>
                </div>
              </div>
            )}
            <div className="flex items-center gap-4 pt-3 pb-3 px-4 w-fit mx-auto">
              {pages.map((p, index) => {
                const thumbSrc = pageThumbnails[p.id];
                const isPageCompleted = (p.elements?.length || 0) > 0;
                const isInView = visibleIndexes.includes(index);
                const pairIndexes = inViewWith(index);
                const isRightOfPair = pairIndexes.length === 2 && pairIndexes[1] === index;
                // The box takes the page's own shape (68px tall inside a 2px border),
                // so the selected outline sits right against the page
                const thumbWidth = Math.round(68 * (p.width || 595.3) / (p.height || 841.9)) + 4;

                return (
                  <div
                    key={p.id}
                    // Narrow pages (bookmarks) still need room for the move and remove buttons
                    style={{ minWidth: thumbWidth < 40 ? 56 : undefined }}
                    // The two halves of an open pair sit together, like the card itself
                    className={`text-center flex-shrink-0 group relative ${isRightOfPair ? "-ml-3.5" : ""}`}
                  >
                    <div className="absolute -top-2 left-0 right-0 flex justify-between px-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <button
                        disabled={index === 0 || (isBookletProduct && index <= 1)}
                        onClick={() => handleMovePage(p.id, "left")}
                        className="w-5 h-5 bg-white rounded-full shadow-md flex items-center justify-center text-gray-600 hover:text-blue-500 disabled:opacity-30 disabled:hover:text-gray-600"
                        title="Move Left"
                      >
                        <ChevronLeft className="w-3 h-3" />
                      </button>
                      <div className="flex gap-1">
                        {pages.length > 1 &&
                          (!isBookletProduct || (index > 0 && index < pages.length - 1 && pages.length > 4)) &&
                          (!categoryConfig || (categoryConfig.canDeletePages && pages.length > (categoryConfig.minPages || 1))) && (
                          <button
                            onClick={() => handleRemovePage(p.id)}
                            className="w-5 h-5 bg-white rounded-full shadow-md flex items-center justify-center text-red-400 hover:text-red-600"
                            title={isBookletProduct ? "Remove 4 Pages" : "Remove Page"}
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        )}
                        <button
                          disabled={index === pages.length - 1 || (isBookletProduct && index >= pages.length - 2)}
                          onClick={() => handleMovePage(p.id, "right")}
                          className="w-5 h-5 bg-white rounded-full shadow-md flex items-center justify-center text-gray-600 hover:text-blue-500 disabled:opacity-30 disabled:hover:text-gray-600"
                          title="Move Right"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <button
                      onClick={() => handlePageChange(p.id)}
                      style={{ width: thumbWidth }}
                      className={`block mx-auto h-[72px] bg-white border-2 rounded shadow-sm overflow-hidden transition-all relative ${isInView
                          ? "border-blue-500 ring-2 ring-blue-500/20"
                          : "border-gray-200 hover:border-blue-300"
                        }`}
                    >
                      {thumbSrc ? (
                        <img
                          src={thumbSrc}
                          alt={`${pageLabel(index, pages.length, currentCategoryIdentifier || isBookletProduct)} preview`}
                          className="w-full h-full object-cover"
                        />
                      ) : !isPageCompleted && (!p.canvasData || !p.canvasData.objects || p.canvasData.objects.length === 0) ? (
                        <div
                          className="w-full h-full"
                          style={{ backgroundColor: p.backgroundColor || "#ffffff" }}
                        />
                      ) : (
                        <div className="w-full h-full bg-slate-100 flex items-center justify-center">
                          <div className="w-4 h-4 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
                        </div>
                      )}
                      {isPageCompleted && (
                        <div className={`absolute bottom-1 ${thumbWidth < 40 ? "left-1/2 -translate-x-1/2" : "right-1"} bg-emerald-500 text-white rounded-full p-0.5 shadow-sm z-20`}>
                          <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      )}
                    </button>
                    <div
                      className={`mt-1 text-[10px] font-medium ${isInView ? "text-blue-500" : "text-gray-400"
                        }`}
                    >
                      {pageLabel(index, pages.length, currentCategoryIdentifier || isBookletProduct)}
                    </div>
                  </div>
                );
              })}

              {(!categoryConfig || categoryConfig.canAddPages) && (
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={handleAddPage}
                    disabled={isBookletProduct && pages.length >= 32}
                    className="w-14 h-[72px] flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded hover:border-blue-400 hover:bg-blue-50 transition-all group flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                    title={isBookletProduct ? "Add 4 Pages (Next Booklet Tier)" : "Add New Page"}
                  >
                    <Plus className="w-5 h-5 text-gray-400 group-hover:text-blue-500" />
                    <span className="text-[9px] mt-0.5 text-gray-500 group-hover:text-blue-500 font-semibold text-center leading-tight">
                      {isBookletProduct ? "+ 4 Pages" : "Add Page"}
                    </span>
                  </button>

                  {isBookletProduct && pages.length > 4 && (
                    <button
                      onClick={handleRemove4Pages}
                      className="w-14 h-[72px] flex flex-col items-center justify-center border-2 border-dashed border-red-200 rounded hover:border-red-400 hover:bg-red-50 transition-all group flex-shrink-0"
                      title="Remove 4 Pages"
                    >
                      <Minus className="w-5 h-5 text-red-400 group-hover:text-red-500" />
                      <span className="text-[9px] mt-0.5 text-red-400 group-hover:text-red-500 font-semibold text-center leading-tight">
                        - 4 Pages
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Main Editor Area */}
          <div ref={editAreaRef} className="flex-1 flex flex-col items-center justify-start px-4 pb-4 pt-2 md:px-12 md:pb-12 md:pt-4 overflow-auto custom-scrollbar relative">


            <div
              ref={containerRef}
              className="relative flex items-center pt-5"
              // "safe": when zoomed wider than the screen, the left edge can still be scrolled to
              style={isSpread ? { alignSelf: "safe center", marginLeft: spreadMargin } : undefined}
            >
              <div className="flex items-start">
                {pages.map((p, index) => {
                  const isMounted = mountedPages.has(p.id);
                  const isVisible = visibleIndexes.includes(index);
                  const foldSide = !isSpread || !isVisible ? undefined : index === visibleIndexes[0] ? "right" : "left";

                  // Mount a page the first time it comes into view
                  if (pairedIndexes.includes(index) && !isMounted) {
                    // Use a microtask to avoid setState during render
                    queueMicrotask(() => {
                      setMountedPages(prev => {
                        if (prev.has(p.id)) return prev;
                        const next = new Set(prev);
                        next.add(p.id);
                        return next;
                      });
                    });
                  }

                  // Don't render canvas until the page has been mounted
                  if (!pairedIndexes.includes(index) && !isMounted) return null;

                  return (
                    <div
                      key={p.id}
                      data-page={index + 1}
                      onPointerDownCapture={() => activatePage(p.id)}
                      style={{
                        // Use visibility instead of display:none so Fabric canvas can measure properly
                        visibility: isVisible ? "visible" : "hidden",
                        position: isVisible ? "relative" : "absolute",
                        pointerEvents: isVisible ? "auto" : "none",
                        top: 0,
                        left: 0,
                        // Bring the two trim edges together at the fold
                        marginLeft: foldSide === "left" ? -2 * trimInset : undefined,
                      }}
                    >
                      <PageCanvas
                        page={p}
                        selectedElement={selectedElement}
                        onElementSelect={handleElementSelect}
                        onElementDoubleClick={handleElementDoubleClick}
                        onCanvasReady={(canvas) =>
                          handleCanvasReady(p.id, canvas)
                        }
                        zoom={viewZoom}
                        bleedMm={bleed}
                        showBleedGuides={showBleedGuides}
                        customerHints={!isAdminMode}
                        explainText={wordingEdits < 2}
                        foldSide={foldSide}
                      />
                      {/* Which of the two pages the tools are working on */}
                      {isSpread && currentPage === p.id && (
                        <div
                          className="pointer-events-none absolute z-40 ring-2 ring-[#1C75BC]/60"
                          style={{
                            left: trimInset,
                            top: trimInset,
                            width: (p.width || 595.3) * viewZoom,
                            height: (p.height || 841.9) * viewZoom,
                          }}
                        />
                      )}
                      {/* Drawn over the page, never on it, so it cannot reach the PDF */}
                      {foldSide === "left" && (
                        <div
                          className="pointer-events-none absolute z-[45] flex -translate-x-1/2 flex-col items-center"
                          style={{ left: trimInset, top: foldTop, height: trimInset - foldTop + (p.height || 841.9) * viewZoom + 8 }}
                        >
                          <span className="text-[11px] font-bold leading-[18px] text-[#1C75BC]">Fold</span>
                          <span className="w-px flex-1 bg-[#1C75BC] shadow-[0_0_0_0.5px_rgba(255,255,255,0.7)]" />
                        </div>
                      )}
                      <p
                        className={`text-center text-sm ${currentPage === p.id ? "font-bold text-[#1C75BC]" : "font-medium text-slate-500"}`}
                      >
                        {pageLabel(index, pages.length, pageCategory)}
                        {foldSide && ` (${foldSide === "right" ? "left" : "right"}-hand side)`}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Toolbar */}
              <div
                className="fixed flex flex-col bg-white shadow-2xl rounded-xl overflow-x-hidden overflow-y-auto border border-gray-200 z-[200] hidden md:flex no-deselect [&>*]:shrink-0 [@media(max-height:919px)]:[&_button]:h-7"
                style={{
                  left: `${sideToolsPos.x}px`,
                  top: `${sideToolsPos.y}px`,
                  width: "220px",
                  maxHeight: `calc(100vh - ${sideToolsPos.y + 8}px)`,
                }}
              >
                <div
                  className="sticky top-0 z-10 h-8 flex items-center justify-center bg-gray-50 cursor-move border-b border-gray-100"
                  onMouseDown={handleSideToolsDrag}
                >
                  <div className="w-8 h-1 bg-gray-300 rounded-full" />
                </div>

                <div className="px-3 py-2 text-[11px] font-semibold text-gray-500 border-b border-gray-100 uppercase tracking-wide">
                  Quick Tools
                </div>

                <div className="p-2 space-y-1 bg-[#1C75BC]">
                  <button
                    onClick={handleAddText}
                    className="w-full h-10 px-3 rounded-md border border-gray-200 bg-white hover:bg-gray-50 flex items-center gap-2 text-sm text-gray-700"
                  >
                    <Type className="w-4 h-4 text-gray-500" />
                    Add Text
                  </button>

                  <button
                    onClick={openPhotoPicker}
                    className="w-full h-10 px-3 rounded-md border border-gray-200 bg-white hover:bg-gray-50 flex items-center gap-2 text-sm text-gray-700"
                  >
                    <LucideImage className="w-4 h-4 text-gray-500" />
                    Add Photo
                  </button>

                  {/* Shape dropdown — expands inline because the panel clips overflow */}
                  <div
                    data-shape-picker
                    onKeyDown={(e) => { if (e.key === "Escape") setShowShapePicker(false); }}
                  >
                    <button
                      onClick={() => setShowShapePicker((open) => !open)}
                      aria-expanded={showShapePicker}
                      aria-haspopup="menu"
                      className="w-full h-10 px-3 rounded-md border border-gray-200 bg-white hover:bg-gray-50 flex items-center gap-2 text-sm text-gray-700"
                    >
                      <Shapes className="w-4 h-4 text-gray-500" />
                      Add Shape
                      <ChevronDown className={`w-4 h-4 text-gray-400 ml-auto transition-transform ${showShapePicker ? "rotate-180" : ""}`} />
                    </button>
                    {showShapePicker && (
                      <div role="menu" className="mt-1 grid grid-cols-2 gap-1 rounded-md bg-white p-1 border border-gray-200">
                        {SHAPE_MENU_ITEMS.map(({ kind, Icon }) => (
                          <button
                            key={kind}
                            role="menuitem"
                            onClick={() => handleAddShape(kind)}
                            className="h-9 px-2 rounded flex items-center gap-2 text-xs font-medium text-gray-700 hover:bg-blue-50 hover:text-[#1C75BC]"
                          >
                            <Icon className="w-4 h-4" />
                            {SHAPE_LABELS[kind]}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {isAdminMode && (
                    <button
                      onClick={() => setIsFontManagerOpen(true)}
                      className="w-full h-10 px-3 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 flex items-center gap-2 text-sm text-emerald-800 font-semibold"
                    >
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                      Manage Fonts
                    </button>
                  )}

                  <button
                    onClick={handleAlignCenter}
                    disabled={!selectedElement}
                    className="w-full h-10 px-3 rounded-md border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 text-sm text-gray-700"
                  >
                    <CenterHorizontal className="w-4 h-4 text-gray-500 rotate-90" />
                    Align center
                  </button>

                  <button
                    onClick={handleDelete}
                    disabled={!selectedElement}
                    className="w-full h-10 px-3 rounded-md border border-gray-200 bg-white hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 text-sm text-gray-700"
                  >
                    <Trash2 className="w-4 h-4 text-gray-500" />
                    Delete Selected
                  </button>

                  <button
                    onClick={handleBringToFront}
                    disabled={!selectedElement}
                    className="w-full h-10 px-3 rounded-md border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 text-sm text-gray-700"
                  >
                    <BringToFront className="w-4 h-4 text-gray-500" />
                    Bring to Front
                  </button>

                  <button
                    onClick={handleSendToBack}
                    disabled={!selectedElement}
                    className="w-full h-10 px-3 rounded-md border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 text-sm text-gray-700"
                  >
                    <SendToBack className="w-4 h-4 text-gray-500" />
                    Send to Back
                  </button>

                  <button
                    onClick={undo}
                    disabled={historyState.index <= 0}
                    className="w-full h-10 px-3 rounded-md border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 text-sm text-gray-700"
                  >
                    <Undo2 className="w-4 h-4 text-gray-500" />
                    Undo
                  </button>

                  <button
                    onClick={redo}
                    disabled={
                      historyState.index >= historyState.history.length - 1
                    }
                    className="w-full h-10 px-3 rounded-md border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 text-sm text-gray-700"
                  >
                    <Redo2 className="w-4 h-4 text-gray-500" />
                    Redo
                  </button>
                </div>


                <div className="px-3 py-2 text-[11px] font-semibold text-gray-500 border-y border-gray-100 uppercase tracking-wide bg-gray-50/50">
                  View
                </div>

                <div className="p-2 space-y-1 bg-[#1C75BC]">
                  <div className="h-10 px-3 rounded-md border border-gray-200 bg-white flex items-center justify-between text-sm text-gray-700">
                    <span className="flex items-center gap-2">
                      <Maximize2 className="w-4 h-4 text-gray-500" />
                      Zoom
                    </span>
                    <span className="font-semibold">
                      {Math.round(zoom * 100)}%
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    <button
                      onClick={handleZoomOut}
                      className="h-9 rounded-md border border-gray-200 bg-white hover:bg-gray-50 flex items-center justify-center"
                      title="Zoom Out"
                    >
                      <ZoomOut className="w-4 h-4 text-gray-600" />
                    </button>
                    <button
                      onClick={handleZoomReset}
                      className="h-9 rounded-md border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700"
                      title="Reset View"
                    >
                      100%
                    </button>
                    <button
                      onClick={handleZoomIn}
                      className="h-9 rounded-md border border-gray-200 bg-white hover:bg-gray-50 flex items-center justify-center"
                      title="Zoom In"
                    >
                      <ZoomIn className="w-4 h-4 text-gray-600" />
                    </button>
                  </div>
                  {bleed > 0 && (
                    <div className="h-10 px-3 rounded-md border border-gray-200 bg-white flex items-center justify-between text-sm text-gray-700 mt-1 select-none">
                      <label className="flex items-center gap-2 cursor-pointer w-full">
                        <input
                          type="checkbox"
                          checked={showBleedGuides}
                          onChange={(e) => setShowBleedGuides(e.target.checked)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                        />
                        <span className="text-xs font-semibold text-gray-700">Show Bleed Guides ({bleed}mm)</span>
                      </label>
                    </div>
                  )}
                </div>

              </div>
            </div>



            {/* Mobile shape picker (pops up above the bottom toolbar) */}
            {showShapePicker && (
              <div
                data-shape-picker
                role="menu"
                onKeyDown={(e) => { if (e.key === "Escape") setShowShapePicker(false); }}
                className="fixed bottom-20 left-3 right-3 z-[210] md:hidden grid grid-cols-4 gap-2 rounded-xl bg-white p-2 shadow-2xl border border-gray-200 no-deselect"
              >
                {SHAPE_MENU_ITEMS.map(({ kind, Icon }) => (
                  <button
                    key={kind}
                    role="menuitem"
                    onClick={() => handleAddShape(kind)}
                    className="flex flex-col items-center gap-1 py-2 rounded-lg text-gray-700 active:bg-blue-50"
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-[10px] font-semibold">{SHAPE_LABELS[kind]}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Mobile Bottom Toolbar */}
            <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-xl z-[200] flex md:hidden items-center justify-start overflow-x-auto py-2 px-3 gap-3 no-deselect no-scrollbar">


              <button onClick={undo} disabled={historyState.index <= 0} className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-gray-600 disabled:opacity-30">
                <Undo2 className="w-5 h-5" />
                <span className="text-[9px] font-semibold">Undo</span>
              </button>
              <button onClick={redo} disabled={historyState.index >= historyState.history.length - 1} className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-gray-600 disabled:opacity-30">
                <Redo2 className="w-5 h-5" />
                <span className="text-[9px] font-semibold">Redo</span>
              </button>
              <button onClick={handleAddText} className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-gray-600">
                <Type className="w-5 h-5" />
                <span className="text-[9px] font-semibold">Text</span>
              </button>
              <button onClick={openPhotoPicker} className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-gray-600">
                <LucideImage className="w-5 h-5" />
                <span className="text-[9px] font-semibold">Photo</span>
              </button>
              <button
                data-shape-picker
                onClick={() => setShowShapePicker((open) => !open)}
                aria-expanded={showShapePicker}
                className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg ${showShapePicker ? "text-[#1C75BC] bg-blue-50" : "text-gray-600"}`}
              >
                <Shapes className="w-5 h-5" />
                <span className="text-[9px] font-semibold">Shape</span>
              </button>
              {isAdminMode && (
                <button onClick={() => setIsFontManagerOpen(true)} className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-emerald-700">
                  <Sparkles className="w-5 h-5" />
                  <span className="text-[9px] font-semibold">Fonts</span>
                </button>
              )}

              <button
                onClick={handleOpenEditModal}
                disabled={!selectedElement || selectedElement === "__selection__"}
                className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-blue-600 disabled:opacity-30"
              >
                <Settings2 className="w-5 h-5" />
                <span className="text-[9px] font-semibold">Edit</span>
              </button>
              <button
                onClick={handleAlignCenter}
                disabled={!selectedElement}
                className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-gray-600 disabled:opacity-30"
              >
                <CenterHorizontal className="w-5 h-5 rotate-90" />
                <span className="text-[9px] font-semibold">Center</span>
              </button>
              <button
                onClick={handleBringToFront}
                disabled={!selectedElement}
                className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-gray-600 disabled:opacity-30 min-w-10"
              >
                <BringToFront className="w-5 h-5" />
                <span className="text-[9px] font-semibold">Front</span>
              </button>
              <button
                onClick={handleSendToBack}
                disabled={!selectedElement}
                className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-gray-600 disabled:opacity-30 min-w-10"
              >
                <SendToBack className="w-5 h-5" />
                <span className="text-[9px] font-semibold">Back</span>
              </button>
              <button
                onClick={handleDelete}
                disabled={!selectedElement}
                className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-red-500 disabled:opacity-30"
              >
                <Trash2 className="w-5 h-5" />
                <span className="text-[9px] font-semibold">Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {currentStep === 2 && isReviewMode && (
        <div className="flex-1 flex flex-col items-center p-4 md:p-8 max-w-6xl mx-auto w-full">
          <div className="w-full bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-sm mb-6">
            <h3 className="text-2xl font-black text-slate-800 uppercase tracking-tight mb-2">Review Your Design</h3>
            <p className="text-sm text-slate-500 mb-6 font-semibold">Please look over your pages carefully before proceeding to checkout.</p>

            {/* Grid of Pages */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 mb-8">
              {pages.map((p, idx) => {
                const thumbSrc = pageThumbnails[p.id];
                return (
                  <div key={p.id} className="flex flex-col items-center">
                    <div className="aspect-[3/4.2] w-full bg-slate-50 border-2 border-slate-200 rounded-xl overflow-hidden shadow-sm relative group hover:border-[#1C75BC] transition-all">
                      {thumbSrc ? (
                        <img src={thumbSrc} alt={`${pageLabel(idx, pages.length, currentCategoryIdentifier || isBookletProduct)} preview`} className="w-full h-full object-contain" />
                      ) : (!p.elements || p.elements.length === 0) && (!p.canvasData || !p.canvasData.objects || p.canvasData.objects.length === 0) ? (
                        <div className="w-full h-full" style={{ backgroundColor: p.backgroundColor || "#ffffff" }} />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <div className="w-8 h-8 border-3 border-blue-200 border-t-[#1C75BC] rounded-full animate-spin" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Button
                          onClick={() => {
                            handlePageChange(p.id);
                            setIsReviewMode(false);
                          }}
                          size="sm"
                          className="bg-white hover:bg-slate-50 text-[#1C75BC] font-bold"
                        >
                          Edit Page
                        </Button>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-slate-500 mt-2">{pageLabel(idx, pages.length, currentCategoryIdentifier || isBookletProduct)}</span>
                  </div>
                );
              })}
            </div>

            {/* Selected Design & Requirements Summary */}
            {!isAdminMode && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-slate-100 pt-6">
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Project Details</h4>
                  <div className="bg-slate-50 p-4 rounded-xl space-y-2.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Selected Design:</span>
                      <span className="font-bold text-slate-800 capitalize">
                        {selectedBackground || "Blank Design"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Category:</span>
                      <span className="font-bold text-slate-800">{quote?.category || "Folded Card"}</span>
                    </div>
                    {quote?.pages && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Pages:</span>
                        <span className="font-bold text-slate-800">{quote.pages} Pages</span>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Requirements Summary</h4>
                  <div className="bg-slate-50 p-4 rounded-xl space-y-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Quantity:</span>
                      <select
                        className="bg-white border border-slate-200 text-slate-800 text-sm rounded-lg focus:ring-[#1C75BC] focus:border-[#1C75BC] block px-2 py-1 font-bold"
                        value={quote?.qty || ""}
                        onChange={(e) => chooseQuantity(e.target.value)}
                      >
                        <option value="" disabled>Choose</option>
                        {productPrice.quantities.map((value) => (
                          <option key={value} value={value}>{value} copies</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Total Price:</span>
                      <span className="font-bold text-emerald-600">{(() => {
                        if (!quote?.qty) return "Choose a quantity";
                        const price = productPrice.priceFor(quote.qty);
                        return price === null ? "Shown in your cart" : `$${price.toFixed(2)}`;
                      })()}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-between w-full gap-4">
            <div className="flex items-center gap-2">
              <Button
                onClick={() => setIsReviewMode(false)}
                variant="outline"
                className="border-[#1C75BC] text-[#1C75BC] hover:bg-[#ebf3f9] font-bold px-8 py-3 rounded-xl"
              >
                Back to Edit
              </Button>
              {isAdminMode && (
                <Button
                  onClick={downloadPDF}
                  variant="outline"
                  className="border-[#1C75BC] text-[#1C75BC] hover:bg-[#ebf3f9] font-bold px-4 py-3 rounded-xl flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download PDF
                </Button>
              )}
            </div>
            {isAdminMode ? (
              <Button
                onClick={() => {
                  if (isUserDesign) {
                    if (onAdminSave) {
                      runAdminSave((thumb, syncedPages) =>
                        onAdminSave(template?.title || userDesignTitle || "User Design", "", template?.category || "Uncategorized", false, undefined, syncedPages, thumb));
                    } else {
                      handleManualSave();
                    }
                  } else {
                    setCurrentStep(3);
                  }
                }}
                className="bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold px-10 py-3 rounded-xl shadow-lg hover:shadow-xl transition-all cursor-pointer"
              >
                {isUserDesign ? "Save Order Design" : "Continue to Save Template"}
              </Button>
            ) : (
              <div className="flex gap-4">
                <Button
                  onClick={handleSaveClick}
                  disabled={saveStatus === "Saving..."}
                  variant="outline"
                  className="border-[#1C75BC] text-[#1C75BC] hover:bg-[#ebf3f9] font-bold px-10 py-3 rounded-xl shadow-lg hover:shadow-xl transition-all"
                >
                  {saveStatus === "Saving..." ? "Saving..." : saveStatus === "Saved" ? "Saved!" : "Save Design"}
                </Button>
                <Button
                  onClick={() => startOrder("cart")}
                  className="bg-white border-2 border-[#1C75BC] text-[#1C75BC] hover:bg-[#ebf3f9] font-bold px-10 py-3 rounded-xl shadow-lg hover:shadow-xl transition-all"
                >
                  Add to Cart
                </Button>
                <Button
                  onClick={() => startOrder("buy")}
                  className="bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold px-10 py-3 rounded-xl shadow-lg hover:shadow-xl transition-all"
                >
                  Buy Now
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {currentStep === 3 && isAdminMode && !isUserDesign && (
        <div className="flex-1 flex flex-col items-center justify-center p-4 md:p-8 bg-gray-100 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white p-8 md:p-12 rounded-3xl border border-gray-200 shadow-xl space-y-8">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 bg-blue-50 border-2 border-blue-100 text-[#1C75BC] rounded-full flex items-center justify-center mx-auto shadow-inner">
                <Sparkles className="w-8 h-8" />
              </div>
              <h2 className="text-3xl font-black text-slate-800 uppercase tracking-tight">Save Template</h2>
            </div>

            <div className="space-y-6 text-left max-w-md mx-auto">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 uppercase tracking-wider">Template Title</label>
                <Input
                  placeholder="e.g. Elegant Floral Booklet"
                  className="bg-slate-50 border-slate-200 h-12 rounded-xl px-4 font-semibold"
                  value={adminTemplateTitle}
                  maxLength={200}
                  onChange={(e) => setAdminTemplateTitle(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 uppercase tracking-wider">Description</label>
                <textarea
                  placeholder="A short description of this template"
                  rows={3}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-medium text-slate-800 focus:ring-2 focus:ring-[#1C75BC]/20 outline-none resize-none"
                  value={adminTemplateDescription}
                  onChange={(e) => setAdminTemplateDescription(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 uppercase tracking-wider">Category</label>
                <div className="w-full bg-slate-50 border border-slate-200 h-12 rounded-xl px-4 flex items-center font-semibold text-slate-800 opacity-80">
                  {adminTemplateCategory}
                </div>
              </div>

              <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 p-4 rounded-xl">
                <input
                  type="checkbox"
                  id="adminTemplateIsPublic"
                  checked={adminTemplateIsPublic}
                  onChange={(e) => setAdminTemplateIsPublic(e.target.checked)}
                  className="w-5 h-5 rounded border-slate-300 text-[#1C75BC] focus:ring-[#1C75BC]"
                />
                <label htmlFor="adminTemplateIsPublic" className="text-sm font-bold text-slate-700">
                  Make Template Public
                </label>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 uppercase tracking-wider">Custom Thumbnail (Optional)</label>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 bg-slate-50 border border-slate-200 p-4 rounded-xl">
                  {adminTemplateCustomThumbnail && (
                    <img src={adminTemplateCustomThumbnail} alt="Thumbnail preview" className="w-16 h-16 object-cover rounded-lg shadow-sm border border-slate-200" />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = () => {
                          setAdminTemplateCustomThumbnail(reader.result as string);
                        };
                        reader.readAsDataURL(file);
                      } else {
                        setAdminTemplateCustomThumbnail(undefined);
                      }
                    }}
                    className="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-[#1C75BC] hover:file:bg-blue-100 transition-colors cursor-pointer"
                  />
                </div>
              </div>

              <Button
                disabled={adminSaving || preparingAdminSave}
                onClick={() => {
                  if (!adminTemplateTitle.trim()) {
                    toast.error("Please enter a title for the template.");
                    return;
                  }
                  if (onAdminSave) {
                    runAdminSave((thumb, syncedPages) =>
                      onAdminSave(adminTemplateTitle.trim(), adminTemplateDescription, adminTemplateCategory, adminTemplateIsPublic, undefined, syncedPages, thumb),
                      adminTemplateCustomThumbnail);
                  }
                }}
                className="w-full bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold h-14 rounded-xl text-lg uppercase tracking-wider shadow-lg hover:shadow-xl transition-all active:scale-95 mt-4"
              >
                {adminSaving || preparingAdminSave ? "Saving..." : "Save Template Now"}
              </Button>
              {template?.id && <Button disabled={adminSaving || preparingAdminSave || !adminTemplateTitle.trim()} variant="outline" className="w-full" onClick={() => {
                if (!onAdminSave) return;
                runAdminSave((thumb, syncedPages) =>
                  onAdminSave(adminTemplateTitle.trim(), adminTemplateDescription, adminTemplateCategory, adminTemplateIsPublic, undefined, syncedPages, thumb, true),
                  adminTemplateCustomThumbnail);
              }}>Save as new template</Button>}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {editingText && elementPosition && (
        <TextEditModal
          text={editingText}
          position={elementPosition}
          onUpdate={handleTextUpdate}
          onSave={handleTextSave}
          onCancel={handleModalClose}
          isAdminMode={isAdminMode}
          onOpenFontManager={() => setIsFontManagerOpen(true)}
        />
      )}

      {/* The gentle reminder waits until they have finished choosing a photo. */}
      {signUpReason && !(signUpReason === "prompt" && isImagePickerOpen) && (
        <SaveProjectDialog
          startAt={signUpReason === "prompt" ? "prompt" : "signup"}
          onClose={() => {
            setSignUpReason(null);
            setReplaceImageId(null);
          }}
          onSignedIn={() => {
            setAfterSignUp(signUpReason);
            setSignUpReason(null);
          }}
        />
      )}

      {orderAwaitingQty && (
        <QuantityDialog
          open
          quantities={productPrice.quantities}
          priceFor={productPrice.priceFor}
          confirmLabel={orderAwaitingQty === "buy" ? "Continue to checkout" : "Add to cart"}
          onClose={() => setOrderAwaitingQty(null)}
          onConfirm={(qty) => {
            const isBuyNow = orderAwaitingQty === "buy";
            setOrderAwaitingQty(null);
            chooseQuantity(qty);
            void handleAddToCart(isBuyNow, qty);
          }}
        />
      )}

      {isAdminMode && (
        <FontLibraryModal
          isOpen={isFontManagerOpen}
          onClose={() => setIsFontManagerOpen(false)}
        />
      )}

      <ImageGalleryModal
        isOpen={isImagePickerOpen}
        isAdminMode={isAdminMode}
        replacing={!!replaceImageId}
        onClose={() => {
          setIsImagePickerOpen(false);
          setReplaceImageId(null);
        }}
        onSelectImage={handleImageUpload}
        designId={designId || template?.id || sessionDesignId}
      />

      {editingImage && elementPosition && (
        <ImageEditModal
          image={editingImage}
          keepFrame={!isAdminMode}
          position={elementPosition}
          onUpdate={handleImageUpdate}
          onSave={handleImageSave}
          onCancel={handleImageCancel}
          onDelete={handleImageDelete}
          onClose={handleModalClose}
          onRequestReplace={() => {
            setReplaceImageId(editingImage.id);
            setEditingImage(null);
            setIsImagePickerOpen(true);
          }}
        />
      )}

      {editingShape && elementPosition && (
        <ShapeEditModal
          shape={editingShape}
          position={elementPosition}
          onUpdate={handleShapeUpdate}
          onDelete={handleShapeDelete}
          onClose={handleModalClose}
          onDuplicate={() => {
            if (!selectCanvasObjectById(editingShape.id)) return;
            handleModalClose();
            void handleDuplicate();
          }}
          onBringToFront={() => { if (selectCanvasObjectById(editingShape.id)) handleBringToFront(); }}
          onSendToBack={() => { if (selectCanvasObjectById(editingShape.id)) handleSendToBack(); }}
        />
      )}
    </div>
  );
}


