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
  
  let cat = categoriesData.find(c => c.id === categoryId) || 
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

import { addOrder } from "@/lib/orders-store";
import { uploadMedia } from "@/lib/media-client";
import { toast } from "react-hot-toast";
import { preloadDesignFonts } from "@/lib/font-loader";
import { drawPrintCropMarks } from "@/lib/pdf-helpers";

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
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import * as fabric from "fabric";
import { pageLabel } from "@/lib/website-editor";
import { captureCanvas, reorderSelection, nudgeSelection, applyImageBorderRender } from "@/lib/editor-canvas";
import { useDraggable } from "@/hooks/use-draggable";
import { ImageEditModal } from "./ImageEditModal";
import { ImageElement, TextElement, ShapeElement, Page } from "./typs";
import { PageCanvas } from "./PageCanvas";
import { TextEditModal } from "./TextEditModal";
import { ImageGalleryModal } from "./ImageGalleryModal";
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
  const currentCategoryIdentifier = categoryConfig?.name || initialCategory || template?.category || quote?.category || categoryConfig?.id || initialCategoryId || template?.categoryId || quote?.categoryId || '';
  const isBookletProduct = /booklet/i.test(currentCategoryIdentifier) || ['cat-001', 'cat-174'].includes(currentCategoryIdentifier);

  useEffect(() => {
    async function loadConfig() {
      const targetCategoryId = template?.categoryId || initialCategoryId;
      if (!targetCategoryId) return;
      const mod = await import("@/lib/category-config");
      const config = await mod.getCategoryConfigAsync(targetCategoryId || null);
      if (config) {
        setCategoryConfig(config);
      }
    }
    loadConfig();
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

  const tempDesignIdRef = useRef("session-" + Math.random().toString(36).substr(2, 9));

  const handleAddToCart = async (isBuyNow = false) => {
    if (!user) return;
    try {
      const updatedPages = syncAllPagesData();

      const sanitizedPages = updatedPages.map((p, index) => ({
        ...p,
        name: p.name || pageLabel(index, updatedPages.length, currentCategoryIdentifier || isBookletProduct),
        canvasData: p.canvasData || { version: "5.3.0", objects: [] },
      }));

      // Generate & Upload Thumbnail for cart item
      const firstPageThumb = pages.length > 0 ? pageThumbnails[pages[0].id] : undefined;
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
          console.error("Failed to generate/upload thumbnail for cart:", err);
        }
      }

      const data = {
        title: userDesignTitle,
        category: categoryConfig?.name || initialCategory || "",
        categoryId: categoryConfig?.id || initialCategoryId || "",
        pages: sanitizedPages,
        thumbnailUrl: uploadedThumbnailUrl,
        tempDesignId: tempDesignIdRef.current,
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
        const selectedQty = quote?.qty ? parseInt(quote.qty) : 100;
        const rawPriceStr = quote?.price ? quote.price.replace(/[^0-9.]/g, "") : "0";
        const selectedPrice = parseFloat(rawPriceStr) || 0;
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

  // Checkout & Order Placement State
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");


  const [adminTemplateTitle, setAdminTemplateTitle] = useState(template?.title || "Untitled Template");
  const [adminTemplateCustomThumbnail, setAdminTemplateCustomThumbnail] = useState<string | undefined>(undefined);
  const [userDesignTitle, setUserDesignTitle] = useState(template?.title || "My Design");
  const [adminTemplateDescription, setAdminTemplateDescription] = useState(template?.description || "");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [adminTemplateIsPublic, setAdminTemplateIsPublic] = useState((template as any)?.isPublic ?? true);
  const adminTemplateCategory = initialCategory || template?.category || "Booklets"; const [purchaseSuccess, setPurchaseSuccess] = useState(false);
  const [placedOrderNumber, setPlacedOrderNumber] = useState("");
  const [isPurchasing, setIsPurchasing] = useState(false);

  const [showBleedGuides, setShowBleedGuides] = useState(true);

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
  const [showShapePicker, setShowShapePicker] = useState(false);
  const [elementPosition, setElementPosition] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isUndoRedoAction = useRef(false);
  const [clipboard, setClipboard] = useState<any[] | null>(null);
  // Track which pages have been mounted (visited) to avoid initializing canvas in display:none
  const [mountedPages, setMountedPages] = useState<Set<number>>(new Set());
  // Cache page thumbnails so they show even for unmounted pages
  const [pageThumbnails, setPageThumbnails] = useState<Record<number, string>>({});

  const snapshotPage = (page: Page, data: ReturnType<typeof captureCanvas>): Page => {
    const previous = new Map((page.elements || []).map(element => [element.id, element]));
    const elements = data.objects.map((object: any) => {
      const old = previous.get(object.id);
      return { ...old, ...object, id: object.id, type: old?.type || object.type?.toLowerCase(), rotation: object.angle || 0,
        ...(old?.type === 'text' ? { content: object.text, color: object.fill } : {}) };
    });
    return { ...page, canvasData: data, elements };
  };
  const commitCanvas = (canvas: fabric.Canvas) => {
    const data = captureCanvas(canvas);
    setPages(previous => {
      const updated = previous.map(page => page.id === currentPage ? snapshotPage(page, data) : page);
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

  // Auto-Save Effect (Removed per request)
  // useEffect(() => {
  //   // auto save logic was here
  // }, [pages, selectedBackground, bleed, unit, user, isAdminMode, loading]);

  const handleManualSave = async () => {
    if (isAdminMode && !isUserDesign) { setCurrentStep(3); return; }
    setSaveStatus("Saving...");

    const updatedPages = syncAllPagesData();

    try {
      // Ensure all pages have required fields before saving
      const sanitizedPages = updatedPages.map((p, index) => ({
        ...p,
        name: p.name || pageLabel(index, updatedPages.length, currentCategoryIdentifier || isBookletProduct),
        canvasData: p.canvasData || { version: "5.3.0", objects: [] },
      }));

      // Generate & Upload Thumbnail
      const firstPageThumb = pages.length > 0 ? pageThumbnails[pages[0].id] : undefined;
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

      const data = {
        title: userDesignTitle,
        category: categoryConfig?.name || initialCategory || "",
        categoryId: categoryConfig?.id || initialCategoryId || "",
        pages: sanitizedPages,
        canvasSize: { width: 595.28, height: 841.89 },
        bleed: bleed,
        finalSize: { width: 595.28, height: 841.89 },
        thumbnailUrl: uploadedThumbnailUrl,
        tempDesignId: tempDesignIdRef.current,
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
        toast.success("Design saved successfully!");
        router.push("/my-designs");
        return; // exit early since we are redirecting
      }
    } catch (e: any) {
      console.error("Error saving user design:", e);
      if (e.message === "Session Expired") {
        localStorage.removeItem("sfp-access-token");
        toast.error("Session expired. Please log in again to save your design.");
        router.push(buildLoginRedirectUrl(getCurrentBrowserUrl()));
      } else {
        toast.error(e.message || "Failed to save design");
      }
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

  const { position: sideToolsPos, onMouseDown: handleSideToolsDrag } =
    useDraggable(
      typeof window !== "undefined" ? window.innerWidth / 2 + 405 : 1100,
      typeof window !== "undefined" ? window.innerHeight / 2 - 200 : 120,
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
      const cloned = await obj.clone(["id", "data", "selectable", "evented"]);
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
        if (target.type?.toLowerCase() === "activeselection") {
          const data = captureCanvas(canvas);
          setPages(previous => {
            const updated = previous.map(page => page.id === pageId ? snapshotPage(page, data) : page);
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

      canvas.off("object:added");
      canvas.on("object:added", (e) => {
        const target = e.target as any;
        if (target && target.id) {
          // Handle added objects if necessary (e.g. from Paste)
        }
      });

      canvas.off("mouse:dblclick");
      canvas.on("mouse:dblclick", (e) => {
        const target = e.target as any;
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
          const curPage = pages.find((p) => p.id === currentPage);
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
            left: target.left,
            top: target.top,
            width: target.width * target.scaleX,
            height: target.height * target.scaleY,
            scaleX: target.scaleX,
            scaleY: target.scaleY,
            rotation: target.angle,
            brightness: target.brightness || stateEl?.brightness || 100,
            contrast: target.contrast || stateEl?.contrast || 100,
            saturation: target.saturation || stateEl?.saturation || 100,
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
    [pages],
  );

  const saveToHistory = (newPages: any[]) => {
    if (isUndoRedoAction.current) return;

    const pagesJson = JSON.stringify(newPages);

    setHistoryState((prev) => {
      // Avoid double save if nothing changed
      if (prev.history[prev.index] === pagesJson) return prev;

      const newHistory = prev.history.slice(0, prev.index + 1);
      newHistory.push(pagesJson);

      // Limit history to 50 steps
      const finalHistory =
        newHistory.length > 50 ? newHistory.slice(1) : newHistory;

      return {
        history: finalHistory,
        index: finalHistory.length - 1,
      };
    });
  };

  const undo = () => {
    Object.values(canvasInstances).forEach(canvas => canvas.discardActiveObject());
    setSelectedElement(null);
    setHistoryState((prev) => {
      if (prev.index <= 0) return prev;

      isUndoRedoAction.current = true;
      const newIndex = prev.index - 1;
      const prevPages = JSON.parse(prev.history[newIndex]);

      setPages(prevPages);

      setTimeout(() => {
        isUndoRedoAction.current = false;
      }, 100);

      return { ...prev, index: newIndex };
    });
  };

  const redo = () => {
    Object.values(canvasInstances).forEach(canvas => canvas.discardActiveObject());
    setSelectedElement(null);
    setHistoryState((prev) => {
      if (prev.index >= prev.history.length - 1) return prev;

      isUndoRedoAction.current = true;
      const newIndex = prev.index + 1;
      const nextPages = JSON.parse(prev.history[newIndex]);

      setPages(nextPages);

      setTimeout(() => {
        isUndoRedoAction.current = false;
      }, 100);

      return { ...prev, index: newIndex };
    });
  };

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

  const handleAddShape = (shapeType: "rect" | "circle" | "triangle" | "pentagon") => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;

    let shape: fabric.FabricObject;
    const commonProps = {
      left: 100,
      top: 100,
      fill: "#3b82f6",
      id: `shape-${Date.now()}`,
    };

    if (shapeType === "rect") {
      shape = new fabric.Rect({
        ...commonProps,
        width: 100,
        height: 100,
      });
    } else if (shapeType === "circle") {
      shape = new fabric.Circle({
        ...commonProps,
        radius: 50,
      });
    } else if (shapeType === "pentagon") {
      // Create a pentagon path
      const pathData = "M 50 0 L 100 38 L 82 100 L 18 100 L 0 38 Z";
      shape = new fabric.Path(pathData, {
        ...commonProps,
        width: 100,
        height: 100,
      });
    } else {
      shape = new fabric.Triangle({
        ...commonProps,
        width: 100,
        height: 100,
      });
    }

    canvas.add(shape);
    canvas.setActiveObject(shape);
    canvas.renderAll();

    const newShape: ShapeElement = {
      id: (shape as any).id,
      type: "shape",
      shapeType,
      left: 100,
      top: 100,
      width: 100,
      height: 100,
      fill: "#3b82f6",
      rotation: 0,
    };

    const updated = pages.map((p) => {
      if (p.id === currentPage) {
        return {
          ...p,
          elements: [...(p.elements || []), newShape],
        };
      }
      return p;
    });
    setPages(updated);
    saveToHistory(updated);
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

      const newPages = Array.from({ length: increment }).map((_, i) => ({
        id: baseId + i,
        elements: [],
        backgroundColor: bg,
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
    if (canvas.getActiveObjects().length > 1) {
      const active = canvas.getActiveObject();
      if (active) { canvas.centerObject(active); active.setCoords(); canvas.requestRenderAll(); commitCanvas(canvas); }
      return;
    }

    const activeObjects = canvas.getActiveObjects();
    if (!activeObjects.length) return;

    activeObjects.forEach((obj) => {
      canvas.centerObjectH(obj);
      obj.setCoords();
    });

    canvas.renderAll();

    // Capture the new canvas state as JSON
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const newCanvasJson = captureCanvas(canvas);

    setPages((prevPages) => {
      const updated = prevPages.map((p) => {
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

    // 1. Remove from Fabric canvas first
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
      const updated = prevPages.map((p) => {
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
  useEffect(() => {
    const canvas = canvasInstances[currentPage];
    if (canvas && !(canvas as any).destroyed) {
      // Small delay to let the DOM update visibility first
      const timer = setTimeout(() => {
        canvas.calcOffset();
        canvas.requestRenderAll();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [currentPage, canvasInstances]);

  // Generate thumbnails for ALL pages from canvasData on initial load
  // This uses an offscreen StaticCanvas so thumbnails appear even for unmounted pages
  useEffect(() => {
    if (loading || pages.length === 0) return;
    let cancelled = false;

    const generateThumbnails = async () => {
      const thumbs: Record<number, string> = {};

      for (const p of pages) {
        if (cancelled) break;

        // If we already have a live canvas, use it
        const liveCanvas = canvasInstances[p.id];
        if (liveCanvas && !(liveCanvas as any).destroyed) {
          try {
            thumbs[p.id] = liveCanvas.toDataURL({ format: "png", multiplier: 0.15 });
            continue;
          } catch { /* fall through to offscreen */ }
        }

        // If page has no elements/objects, instantly create a clean blank thumbnail via 2D canvas
        const hasObjects = (p.canvasData?.objects && p.canvasData.objects.length > 0) || (p.elements && p.elements.length > 0);
        if (!hasObjects) {
          try {
            const offscreenEl = document.createElement("canvas");
            offscreenEl.width = 100;
            offscreenEl.height = 140;
            const ctx = offscreenEl.getContext("2d");
            if (ctx) {
              ctx.fillStyle = p.backgroundColor || "#ffffff";
              ctx.fillRect(0, 0, 100, 140);
              thumbs[p.id] = offscreenEl.toDataURL("image/png");
            }
          } catch { /* skip */ }
          continue;
        }

        // Otherwise, render from canvasData using an offscreen StaticCanvas
        if (p.canvasData) {
          try {
            // Pre-load fonts for this page
            await preloadDesignFonts([p]);

            if (cancelled) break;

            const bleedPt = (bleed || 0) * (72 / 25.4);
            const w = (p.width || 595.3) + bleedPt * 2;
            const h = (p.height || 841.9) + bleedPt * 2;

            // Create an offscreen canvas element
            const offscreenEl = document.createElement("canvas");
            offscreenEl.width = w;
            offscreenEl.height = h;
            const staticCanvas = new fabric.StaticCanvas(offscreenEl, { width: w, height: h });

            // Filter out bleed guides before loading
            const cleanData = {
              ...p.canvasData,
              objects: (p.canvasData.objects || []).filter(
                (obj: any) => !obj.id?.startsWith("bleed-")
              ),
            };

            await staticCanvas.loadFromJSON(cleanData);
            staticCanvas.getObjects().forEach((obj: any) => {
              if (obj.type === "image" || obj.type === "Image" || obj.type === "FabricImage") {
                applyImageBorderRender(obj);
              }
            });
            staticCanvas.renderAll();

            thumbs[p.id] = staticCanvas.toDataURL({ format: "png", multiplier: 1 });
            staticCanvas.dispose();
          } catch (err) {
            console.warn(`[Thumbnail] Failed to generate thumbnail for page ${p.id}:`, err);
            // Fallback for failed generation
            const fallbackEl = document.createElement("canvas");
            fallbackEl.width = 100;
            fallbackEl.height = 140;
            const fallbackCanvas = new fabric.StaticCanvas(fallbackEl, { width: 100, height: 140, backgroundColor: p.backgroundColor || "#ffffff" });
            thumbs[p.id] = fallbackCanvas.toDataURL({ format: "png", multiplier: 1 });
            fallbackCanvas.dispose();
          }
        }
      }

      if (!cancelled) {
        setPageThumbnails(prev => ({ ...prev, ...thumbs }));
      }
    };

    generateThumbnails();
    return () => { cancelled = true; };
  }, [loading, pages.length]); // Only run on initial load or when pages are added/removed

  // Update thumbnails from live canvas instances when they change
  useEffect(() => {
    const timer = setTimeout(() => {
      const updated: Record<number, string> = {};
      let hasUpdates = false;

      for (const [pageIdStr, canvas] of Object.entries(canvasInstances)) {
        const pageId = Number(pageIdStr);
        if (canvas && !(canvas as any).destroyed) {
          try {
            updated[pageId] = canvas.toDataURL({ format: "png", multiplier: 1 });
            hasUpdates = true;
          } catch { /* skip */ }
        }
      }

      if (hasUpdates) {
        setPageThumbnails(prev => ({ ...prev, ...updated }));
      }
    }, 300);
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
            
            const newPages = [];
            for (let i = 0; i < extraCount; i++) {
              newPages.push({
                id: `page-${Date.now()}-${i}`,
                width,
                height,
                backgroundColor: bg,
                elements: [],
                canvasData: null
              });
            }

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
          const defaultQty = urlParams?.get("qty") || "100";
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

      setLoading(false);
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

        setPages(newPages);
        setBleed(5);
        setCurrentPage(1);
        setHistoryState({
          history: [JSON.stringify(newPages)],
          index: 0,
        });
        setLoading(false);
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
      setLoading(false);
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

    if (initialCategoryId && !categoryConfig) {
      // Wait for config to load before initializing
      return;
    }

    loadProject();
  }, [template, isInitialized, isAdminMode, categoryConfig, initialCategoryId]);

  const handleElementSelect = useCallback(
    (
      elementId: string,
      position: { x: number; y: number; width: number; height: number },
    ) => {
      if (!elementId || elementId === "") {
        setSelectedElement(null);
        setElementPosition(null);
        return;
      }
      setSelectedElement(elementId);
      setElementPosition(position);
    },
    [],
  );

  const handleElementDoubleClick = useCallback(
    (
      elementId: string,
      position: { x: number; y: number; width: number; height: number },
      fabricObj?: any,
    ) => {
      if (!elementId || elementId === "") return;

      // Find in state first (to preserve ID and basic type if possible)
      let element = pages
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
            isOval,
            borderWidth,
            borderColor,
          };
        } else if (
          type === "rect" ||
          type === "circle" ||
          type === "triangle" ||
          type === "polygon" ||
          type === "ellipse" ||
          type === "path"
        ) {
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
            width: fabricObj.width * (fabricObj.scaleX || 1),
            height: fabricObj.height * (fabricObj.scaleY || 1),
            fill: !isPattern ? ((fabricObj.fill as string) || "#cccccc") : "#cccccc",
            rotation: fabricObj.angle,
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
    [pages],
  );

  const handleTextSave = useCallback(
    (updatedText: TextElement) => {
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
      let currentUpdated = { ...updatedImage };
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
          canvas.requestRenderAll();
        }
      }

      setPages((prevPages) => {
        return prevPages.map((p) => {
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
      let finalImage = { ...savedImage };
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
        }
      }

      setPages((prevPages) => {
        const updated = prevPages.map((p) => {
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
          obj.setCoords();
          canvas.requestRenderAll();
        }
      }

      setPages((prevPages) => {
        return prevPages.map((p) => {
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
      setPages((prevPages) => {
        return prevPages.map((p) => {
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
      let currentUpdated = { ...updatedShape };
      if (canvas && !(canvas as any).destroyed) {
        const obj = canvas.getObjects().find(
          (o: any) => o.id === updatedShape.id || (o.get && o.get("id") === updatedShape.id)
        );
        if (obj) {
          if (updatedShape.rotation !== undefined && Math.abs((obj.angle || 0) - updatedShape.rotation) > 0.1) {
            const center = obj.getCenterPoint();
            obj.set({ angle: updatedShape.rotation });
            obj.setPositionByOrigin(center, "center", "center");
            obj.setCoords();
            currentUpdated.left = obj.left;
            currentUpdated.top = obj.top;
          }
          canvas.requestRenderAll();
        }
      }

      setPages((prevPages) => {
        return prevPages.map((p) => {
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
      setEditingShape({ ...currentUpdated });
    },
    [currentPage, canvasInstances],
  );

  const handleShapeDelete = useCallback(
    (shapeId: string) => {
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
  }, []);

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

  const downloadPDF = async () => {
    if (pages.length === 0) return;

    try {
      const { jsPDF } = await import("jspdf");

      const firstPage = pages[0];
      const ptToMm = 25.4 / 72;
      const bleedMm = bleed || 0;

      const trimWidthMm = (firstPage.width || 595.3) * ptToMm;
      const trimHeightMm = (firstPage.height || 841.9) * ptToMm;
      const pdfWidth = trimWidthMm + (bleedMm * 2);
      const pdfHeight = trimHeightMm + (bleedMm * 2);

      const doc = new jsPDF({
        orientation: pdfWidth > pdfHeight ? "landscape" : "portrait",
        unit: "mm",
        format: [pdfWidth, pdfHeight],
      });

      for (let i = 0; i < pages.length; i++) {
        const p = pages[i];
        if (i > 0) {
          const pTrimWidthMm = p.width * ptToMm;
          const pTrimHeightMm = p.height * ptToMm;
          const pPdfWidth = pTrimWidthMm + (bleedMm * 2);
          const pPdfHeight = pTrimHeightMm + (bleedMm * 2);

          doc.addPage(
            [pPdfWidth, pPdfHeight],
            pPdfWidth > pPdfHeight ? "landscape" : "portrait",
          );
        }

        const activeCanvas = canvasInstances[p.id];
        let imgData = "";

        if (activeCanvas) {
          // Temporarily hide bleed guides and clear selection for clean export
          const bleedGuides = activeCanvas.getObjects().filter(o => (o as any).id?.startsWith('bleed-'));
          bleedGuides.forEach(o => o.set('visible', false));

          const activeObject = activeCanvas.getActiveObject();
          activeCanvas.discardActiveObject();
          activeCanvas.requestRenderAll();

          // Use the actual live canvas instance that has all user changes
          // The canvas size already includes the bleed area!
          imgData = activeCanvas.toDataURL({
            format: "png",
            multiplier: 4,
          });

          // Restore visibility and selection
          bleedGuides.forEach(o => o.set('visible', true));
          if (activeObject) {
            activeCanvas.setActiveObject(activeObject);
            activeCanvas.requestRenderAll();
          }
        } else if (p.canvasData) {
          // Fallback if canvas instance is somehow not available
          const tempCanvasEl = document.createElement("canvas");
          const ptPerMm = 72 / 25.4;
          const bleedPt = bleedMm * ptPerMm;

          tempCanvasEl.width = (p.width + bleedPt * 2) * 2;
          tempCanvasEl.height = (p.height + bleedPt * 2) * 2;

          const staticCanvas = new fabric.StaticCanvas(tempCanvasEl, {
            width: p.width + bleedPt * 2,
            height: p.height + bleedPt * 2,
            backgroundColor: p.backgroundColor || "#ffffff",
          });

          await staticCanvas.loadFromJSON(p.canvasData);
          staticCanvas.getObjects().forEach((obj: any) => {
            if (obj.type === "image" || obj.type === "Image" || obj.type === "FabricImage") {
              applyImageBorderRender(obj);
            }
          });

          // Remove bleed guides from static canvas
          const bleedGuides = staticCanvas.getObjects().filter(o => (o as any).id?.startsWith('bleed-'));
          bleedGuides.forEach(o => staticCanvas.remove(o));

          staticCanvas.renderAll();
          imgData = staticCanvas.toDataURL({
            format: "png",
            multiplier: 4,
          });
          staticCanvas.dispose();
        }

        if (imgData) {
          const ptToMm = 25.4 / 72;
          const pTrimWidthMm = p.width * ptToMm;
          const pTrimHeightMm = p.height * ptToMm;
          const pFullWidthMm = pTrimWidthMm + (bleedMm * 2);
          const pFullHeightMm = pTrimHeightMm + (bleedMm * 2);

          // Draw the full image (trim + bleed) onto the PDF, taking up the whole page
          doc.addImage(
            imgData,
            "PNG",
            0,
            0,
            pFullWidthMm,
            pFullHeightMm,
          );

          // Add Crop Marks at Trim Corners (Fine black line over wider white backing)
          drawPrintCropMarks(doc, pFullWidthMm, pFullHeightMm, bleedMm);
        }
      }

      doc.save(`preview-${Date.now()}.pdf`);
    } catch (error) {
      console.error("Error generating PDF:", error);
      alert("Failed to generate PDF. Please try again.");
    }
  };

  const handleNext = async () => {
    if (currentStep === 1) {
      setCurrentStep(2);
      router.push("/editor");
      return;
    }

    if (currentStep === 2) {
      const currentIndex = pages.findIndex((p) => p.id === currentPage);
      if (currentIndex < pages.length - 1) {
        handlePageChange(pages[currentIndex + 1].id);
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
      const currentIndex = pages.findIndex((p) => p.id === currentPage);
      if (currentIndex > 0) {
        handlePageChange(pages[currentIndex - 1].id);
        return;
      }
      
      if (isUserDesign) {
        router.push("/user-dashboard");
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

  const handlePurchase = async () => {
    if (!firstName.trim()) {
      alert("Please enter your first name.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      alert("Please enter a valid email address.");
      return;
    }
    if (!phone.trim()) {
      alert("Please enter your phone number.");
      return;
    }
    if (!cardNumber.trim() || cardNumber.replace(/\s/g, "").length < 16) {
      alert("Please enter a valid 16-digit card number.");
      return;
    }

    setIsPurchasing(true);

    // Simulate payment processing
    setTimeout(() => {
      try {
        const customerName = `${firstName} ${lastName}`.trim();
        const category = quote?.category || "Folded Card";
        const qty = Number(quote?.qty || 100);
        const price = quote?.price || "$268.00";

        // Map context pages to canvas objects
        const designPages = pages.map((page, index) => {
          return {
            id: page.id,
            name: page.name || pageLabel(index, pages.length, currentCategoryIdentifier || isBookletProduct),
            width: page.width,
            height: page.height,
            backgroundImage: page.backgroundImage,
            hasContent: page.elements.length > 0,
            canvasData: {
              version: "6.0.0-beta.7",
              objects: page.elements.map((el: any) => {
                if (el.type === "text") {
                  return {
                    type: "textbox",
                    left: el.x,
                    top: el.y,
                    width: el.width || 200,
                    height: el.height || 40,
                    fill: el.color || "#000000",
                    fontSize: el.size || 16,
                    fontFamily: el.fontFamily || "Outfit",
                    text: el.text || "Text",
                    id: el.id
                  };
                } else if (el.type === "image") {
                  return {
                    type: "image",
                    left: el.x,
                    top: el.y,
                    width: el.width || 150,
                    height: el.height || 150,
                    src: el.src,
                    id: el.id
                  };
                } else if (el.type === "shape") {
                  return {
                    type: el.shapeType === "circle" ? "circle" : el.shapeType === "triangle" ? "triangle" : "rect",
                    left: el.x,
                    top: el.y,
                    width: el.width || 100,
                    height: el.height || 100,
                    fill: el.color || "#cccccc",
                    radius: el.shapeType === "circle" ? (el.width || 100) / 2 : undefined,
                    id: el.id
                  };
                }
                return el;
              })
            }
          };
        });

        const newOrder = addOrder({
          customerName,
          email,
          phone,
          category,
          qty,
          price,
          status: "Pending",
          designData: designPages
        });

        setPlacedOrderNumber(newOrder.orderNumber);
        setPurchaseSuccess(true);
      } catch (err) {
        console.error("Order placement failed:", err);
        alert("An error occurred while placing your order. Please try again.");
      } finally {
        setIsPurchasing(false);
      }
    }, 1200);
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

          imgObj.setSrc(data, { crossOrigin: "anonymous" }).then(() => {
            const targetW = existingEl?.width || (imgObj.width! * (imgObj.scaleX || 1)) || 200;
            const targetH = existingEl?.height || (imgObj.height! * (imgObj.scaleY || 1)) || 200;
            const scale = Math.min(targetW / imgObj.width!, targetH / imgObj.height!);
            imgObj.set({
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

            imgObj.setCoords();
            canvas.renderAll();

            const updatedElements = curPage?.elements?.map((e: any) => e.id === replaceImageId ? {
              ...e,
              url: data,
              width: imgObj.width! * scale,
              height: imgObj.height! * scale,
              scaleX: scale,
              scaleY: scale,
              isOval,
              borderWidth,
              borderColor,
            } : e) || [];

            const updated = pages.map((p) => {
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
    setIsImagePickerOpen(true);
  };

  const handleAlign = (
    type: "left" | "center" | "right" | "top" | "middle" | "bottom" | "both",
  ) => {
    const canvas = canvasInstances[currentPage];
    if (!canvas) return;

    const activeObject = canvas.getActiveObject();
    if (!activeObject) return;

    const boundingRect = activeObject.getBoundingRect();
    const canvasWidth = canvas.width!;
    const canvasHeight = canvas.height!;

    switch (type) {
      case "left":
        activeObject.set({ left: activeObject.left! - boundingRect.left });
        break;
      case "center":
        canvas.centerObjectH(activeObject);
        break;
      case "right":
        activeObject.set({
          left:
            activeObject.left! +
            (canvasWidth - boundingRect.left - boundingRect.width),
        });
        break;
      case "top":
        activeObject.set({ top: activeObject.top! - boundingRect.top });
        break;
      case "middle":
        canvas.centerObjectV(activeObject);
        break;
      case "bottom":
        activeObject.set({
          top:
            activeObject.top! +
            (canvasHeight - boundingRect.top - boundingRect.height),
        });
        break;
      case "both":
        canvas.centerObject(activeObject);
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
    commitCanvas(canvas);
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

  const currentPageIndex = Math.max(0, pages.findIndex((p) => p.id === currentPage));

  return (
    <div className="min-h-screen w-full max-w-full min-w-0 flex flex-col bg-[#E8F1F8] overflow-x-hidden">
      {/* Stepper Header */}
      <div className="w-full bg-white border-b border-blue-100 py-4 px-6 shadow-sm z-50">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between">

          {/* LEFT AREA: Previous button for Editor */}
          <div className="w-[120px] sm:w-[170px] flex-shrink-0 flex items-center">
            {currentStep === 2 && !isReviewMode && (
              <Button
                disabled={currentPageIndex <= 0}
                onClick={() => handlePageChange(pages[currentPageIndex - 1].id)}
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
              currentPageIndex < pages.length - 1 ? (
                <Button
                  onClick={() => handlePageChange(pages[currentPageIndex + 1].id)}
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
              onClick={handleManualSave}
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
                          onClose={() => setIsImagePickerOpen(false)}
                          onSelectImage={handleImageUpload}
                          designId={designId || template?.id || tempDesignIdRef.current}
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

                return (
                  <div
                    key={p.id}
                    className="text-center flex-shrink-0 group relative"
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
                      className={`w-14 h-[72px] bg-white border-2 rounded shadow-sm overflow-hidden transition-all relative ${currentPage === p.id
                          ? "border-blue-500 ring-2 ring-blue-500/20"
                          : "border-gray-200 hover:border-blue-300"
                        }`}
                    >
                      {thumbSrc ? (
                        <img
                          src={thumbSrc}
                          alt={`${pageLabel(index, pages.length, currentCategoryIdentifier || isBookletProduct)} preview`}
                          className="w-full h-full object-contain"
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
                        <div className="absolute bottom-1 right-1 bg-emerald-500 text-white rounded-full p-0.5 shadow-sm z-20">
                          <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      )}
                    </button>
                    <div
                      className={`mt-1 text-[10px] font-medium ${currentPage === p.id ? "text-blue-500" : "text-gray-400"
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
          <div className="flex-1 flex flex-col items-center justify-start px-4 pb-4 pt-2 md:px-12 md:pb-12 md:pt-4 overflow-auto custom-scrollbar relative">


            <div ref={containerRef} className="relative flex items-center">
              <div>
                {pages.map((p) => {
                  const isMounted = mountedPages.has(p.id);
                  const isCurrent = currentPage === p.id;

                  // Mount a page the first time it becomes current
                  if (isCurrent && !isMounted) {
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
                  if (!isCurrent && !isMounted) return null;

                  return (
                    <div
                      key={p.id}
                      style={{
                        // Use visibility instead of display:none so Fabric canvas can measure properly
                        visibility: isCurrent ? "visible" : "hidden",
                        position: isCurrent ? "relative" : "absolute",
                        pointerEvents: isCurrent ? "auto" : "none",
                        top: 0,
                        left: 0,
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
                        zoom={zoom}
                        bleedMm={bleed}
                        showBleedGuides={showBleedGuides}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Toolbar */}
              <div
                className="fixed flex flex-col bg-white shadow-2xl rounded-xl overflow-hidden border border-gray-200 z-[200] hidden md:flex no-deselect"
                style={{
                  left: `${sideToolsPos.x}px`,
                  top: `${sideToolsPos.y}px`,
                  width: "220px",
                }}
              >
                <div
                  className="h-8 flex items-center justify-center bg-gray-50 cursor-move border-b border-gray-100"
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
                    onClick={() => setIsImagePickerOpen(true)}
                    className="w-full h-10 px-3 rounded-md border border-gray-200 bg-white hover:bg-gray-50 flex items-center gap-2 text-sm text-gray-700"
                  >
                    <LucideImage className="w-4 h-4 text-gray-500" />
                    Add Photo
                  </button>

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
              <button onClick={() => setIsImagePickerOpen(true)} className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-gray-600">
                <LucideImage className="w-5 h-5" />
                <span className="text-[9px] font-semibold">Photo</span>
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
                        value={quote?.qty || "100"}
                        onChange={(e) => {
                          const newQty = e.target.value;
                          if (quote && setQuote) {
                            // Find category data to get correct pricing
                             const catData = getCategoryData(quote.categoryId, quote.category);
                            let newPrice = 0;

                            if (catData && catData.pricing?.prices) {
                              if (((catData as any).id === "cat-001" || (catData as any).id === "cat-174" || (catData as any).slug === "booklets") && quote.pages) {
                                // Booklets logic
                                const pagePrices = (catData.pricing.prices as Record<string, Record<string, number>>)[quote.pages];
                                if (pagePrices) newPrice = pagePrices[newQty] || 0;
                              } else {
                                // Other products
                                newPrice = (catData.pricing.prices as Record<string, number>)[newQty] || 0;
                              }
                            }

                            // Fallback if price calculation fails
                            if (newPrice === 0) {
                              const currentPrice = parseFloat(quote.price.replace(/[^\\d.]/g, '')) || 0;
                              const currentQty = parseInt(quote.qty) || 100;
                              const unitPrice = currentPrice / currentQty;
                              newPrice = (unitPrice * parseInt(newQty));
                            }

                            setQuote({ ...quote, qty: newQty, price: `$${newPrice.toFixed(2)}` });
                          }
                        }}
                      >
                        <option value="50">50 copies</option>
                        <option value="100">100 copies</option>
                        <option value="200">200 copies</option>
                        <option value="300">300 copies</option>
                        <option value="500">500 copies</option>
                        <option value="1000">1000 copies</option>
                      </select>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Total Price:</span>
                      <span className="font-bold text-emerald-600">{quote?.price || "$268.00"}</span>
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
                      const syncedPages = syncAllPagesData();
                      const firstPageThumb = syncedPages.length > 0 ? pageThumbnails[syncedPages[0].id] : undefined;
                      onAdminSave(template?.title || userDesignTitle || "User Design", "", template?.category || "Uncategorized", false, undefined, syncedPages, firstPageThumb);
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
            ) : user ? (
              <div className="flex gap-4">
                <Button
                  onClick={handleManualSave}
                  disabled={saveStatus === "Saving..."}
                  variant="outline"
                  className="border-[#1C75BC] text-[#1C75BC] hover:bg-[#ebf3f9] font-bold px-10 py-3 rounded-xl shadow-lg hover:shadow-xl transition-all"
                >
                  {saveStatus === "Saving..." ? "Saving..." : saveStatus === "Saved" ? "Saved!" : "Save Design"}
                </Button>
                <Button
                  onClick={() => handleAddToCart(false)}
                  className="bg-white border-2 border-[#1C75BC] text-[#1C75BC] hover:bg-[#ebf3f9] font-bold px-10 py-3 rounded-xl shadow-lg hover:shadow-xl transition-all"
                >
                  Add to Cart
                </Button>
                <Button
                  onClick={() => handleAddToCart(true)}
                  className="bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold px-10 py-3 rounded-xl shadow-lg hover:shadow-xl transition-all"
                >
                  Buy Now
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <p className="text-sm text-slate-500 font-medium">Log in to save designs and checkout.</p>
                <Button
                  onClick={() => router.push(buildLoginRedirectUrl(getCurrentBrowserUrl()))}
                  className="bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold px-10 py-3 rounded-xl shadow-lg hover:shadow-xl transition-all"
                >
                  Login to Continue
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
                disabled={adminSaving}
                onClick={() => {
                  if (!adminTemplateTitle.trim()) {
                    alert("Please enter a title for the template.");
                    return;
                  }
                  if (onAdminSave && !adminSaving) {
                    const syncedPages = syncAllPagesData();
                    const firstPageThumb = syncedPages.length > 0 ? pageThumbnails[syncedPages[0].id] : undefined;
                    const finalThumb = adminTemplateCustomThumbnail || firstPageThumb;
                    onAdminSave(adminTemplateTitle.trim(), adminTemplateDescription, adminTemplateCategory, adminTemplateIsPublic, undefined, syncedPages, finalThumb);
                  }
                }}
                className="w-full bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold h-14 rounded-xl text-lg uppercase tracking-wider shadow-lg hover:shadow-xl transition-all active:scale-95 mt-4"
              >
                {adminSaving ? "Saving..." : "Save Template Now"}
              </Button>
              {template?.id && <Button disabled={adminSaving || !adminTemplateTitle.trim()} variant="outline" className="w-full" onClick={() => {
                if (!onAdminSave || adminSaving) return;
                const syncedPages = syncAllPagesData();
                const thumb = adminTemplateCustomThumbnail || (syncedPages.length ? pageThumbnails[syncedPages[0].id] : undefined);
                onAdminSave(adminTemplateTitle.trim(), adminTemplateDescription, adminTemplateCategory, adminTemplateIsPublic, undefined, syncedPages, thumb, true);
              }}>Save as new template</Button>}
            </div>
          </div>
        </div>
      )}

      {currentStep === 3 && !isAdminMode && !purchaseSuccess && (
        <div className="flex-1 flex flex-col items-center p-4 md:p-8 overflow-y-auto">

          <div className="w-full max-w-6xl flex flex-col lg:flex-row gap-6 lg:gap-8">
            {/* Form Side */}
            <div className="flex-1 space-y-6">
              <div className="bg-white p-4 md:p-8 rounded-xl border border-gray-100">
                <h3 className="text-xl font-bold text-[#1C75BC] mb-6">
                  Contact Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
                  <div className="space-y-1">
                    <label className="text-sm font-bold text-gray-700">
                      First Name
                    </label>
                    <Input
                      placeholder="Enter your first name"
                      className="bg-white border-blue-200 rounded-md"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-bold text-gray-700">
                      Last Name
                    </label>
                    <Input
                      placeholder="Enter your last name"
                      className="bg-white border-blue-200 rounded-md"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-bold text-gray-700">
                      Email
                    </label>
                    <Input
                      placeholder="Enter your email"
                      className="bg-white border-blue-200 rounded-md"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-bold text-gray-700">
                      Phone
                    </label>
                    <Input
                      placeholder="Enter your phone number"
                      className="bg-white border-blue-200 rounded-md"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 md:p-8 rounded-xl border border-gray-100">
                <h3 className="text-xl font-bold text-[#1C75BC] mb-6 flex items-center gap-2">
                  <span className="w-6 h-6 flex items-center justify-center border-2 border-[#1C75BC] rounded text-xs">
                    P
                  </span>
                  Payment Information
                </h3>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-sm font-bold text-gray-700">
                      Card Number
                    </label>
                    <Input
                      placeholder="1234 5678 9012 3456"
                      className="bg-white border-blue-200 rounded-md"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-bold text-gray-700">
                      Cardholder Name
                    </label>
                    <Input
                      placeholder="John Doe"
                      className="bg-white border-blue-200 rounded-md"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-1">
                      <label className="text-sm font-bold text-gray-700">
                        Expiry Date
                      </label>
                      <Input
                        placeholder="MM/YY"
                        className="bg-white border-blue-200 rounded-md"
                        value={expiry}
                        onChange={(e) => setExpiry(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm font-bold text-gray-700">
                        CVV
                      </label>
                      <Input
                        placeholder="123"
                        className="bg-white border-blue-200 rounded-md"
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Summary Side */}
            <div className="w-full lg:w-[380px]">
              <div className="bg-white p-6 rounded-xl border border-[#1C75BC] sticky top-8">
                <div className="flex items-center gap-2 text-[#1C75BC] font-bold mb-6 border-b border-gray-100 pb-4">
                  <div className="w-5 h-5 flex items-center justify-center border-2 border-[#1C75BC] rounded text-[10px]">
                    C
                  </div>
                  Order Summary
                </div>
                <div className="space-y-4 text-sm font-medium">
                  <div className="bg-gray-50 p-4 space-y-3 rounded-md">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Category:</span>
                      <span className="text-gray-900">{quote?.category || "N/A"}</span>
                    </div>
                    {quote?.pages && (
                      <div className="flex justify-between">
                        <span className="text-gray-500">Pages:</span>
                        <span className="text-gray-900">{quote.pages}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-gray-500">Units:</span>
                      <span className="text-gray-900">{quote?.qty || "0"}</span>
                    </div>
                  </div>

                  <div className="flex justify-between border-t border-gray-100 pt-4 px-1">
                    <span className="text-gray-500">Price per unit:</span>
                    <span className="text-gray-900">
                      {quote?.price && quote?.qty
                        ? `$${(parseFloat(quote.price.replace("$", "")) / parseInt(quote.qty)).toFixed(2)}`
                        : "$0.00"}
                    </span>
                  </div>
                  <div className="flex justify-between text-lg font-black text-[#1C75BC] px-1">
                    <span>Total:</span>
                    <span>{quote?.price || "$0.00"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 md:mt-12 flex flex-col sm:flex-row items-center gap-4 w-full max-w-6xl">
            <div className="flex-1 hidden sm:block" />
            <button
              onClick={handlePurchase}
              disabled={isPurchasing}
              className="w-full sm:w-auto px-10 md:px-16 py-3 bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold rounded shadow-lg transition-all active:scale-95 disabled:opacity-50"
            >
              {isPurchasing ? "Processing..." : "Purchase"}
            </button>
          </div>
        </div>
      )}

      {purchaseSuccess && (
        <div className="flex-1 flex flex-col items-center justify-center p-6 md:p-12 overflow-y-auto bg-slate-50 min-h-screen text-slate-800">
          <div className="bg-white p-8 md:p-12 rounded-3xl border border-emerald-100 shadow-2xl max-w-2xl w-full text-center space-y-8 animate-in fade-in zoom-in duration-300">
            {/* Animated Checkmark */}
            <div className="flex justify-center">
              <div className="w-20 h-20 bg-emerald-50 border border-emerald-200 rounded-full flex items-center justify-center text-emerald-500 shadow-inner">
                <svg className="w-10 h-10 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tight">Order Placed Successfully!</h2>
              <p className="text-slate-400 text-sm font-bold uppercase tracking-wider">Order Reference: {placedOrderNumber}</p>
            </div>

            <p className="text-slate-500 text-sm max-w-md mx-auto leading-relaxed">
              Thank you for printing with Sydney Funeral Printing. We have received your custom card design and our print specialist team is beginning review.
            </p>

            {/* Receipt Summary */}
            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 text-left space-y-4 max-w-md mx-auto">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-2">Order Summary</h3>
              <div className="grid grid-cols-2 gap-y-3 text-xs font-semibold">
                <div className="text-slate-400">Customer</div>
                <div className="text-slate-800 text-right">{firstName} {lastName}</div>

                <div className="text-slate-400">Email</div>
                <div className="text-slate-800 text-right">{email}</div>

                <div className="text-slate-400">Category</div>
                <div className="text-slate-800 text-right">{quote?.category || "Folded Card"}</div>

                <div className="text-slate-400">Quantity</div>
                <div className="text-slate-800 text-right">{quote?.qty || 100} copies</div>

                <div className="text-slate-400">Total Price</div>
                <div className="text-emerald-600 font-bold text-right">{quote?.price || "$268.00"}</div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <Button
                onClick={() => {
                  router.push("/");
                }}
                className="w-full sm:w-auto px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl py-6 uppercase tracking-wider text-xs shadow-md transition-all active:scale-95"
              >
                Back to Home
              </Button>
              <Button
                onClick={() => {
                  alert("Receipt downloaded successfully!");
                }}
                variant="outline"
                className="w-full sm:w-auto px-8 border-slate-200 text-slate-700 font-bold rounded-xl py-6 uppercase tracking-wider text-xs shadow-sm transition-all active:scale-95"
              >
                Download Receipt
              </Button>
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

      {isAdminMode && (
        <FontLibraryModal
          isOpen={isFontManagerOpen}
          onClose={() => setIsFontManagerOpen(false)}
        />
      )}

      <ImageGalleryModal
        isOpen={isImagePickerOpen}
        onClose={() => {
          setIsImagePickerOpen(false);
          setReplaceImageId(null);
        }}
        onSelectImage={handleImageUpload}
        designId={designId || template?.id || tempDesignIdRef.current}
      />

      {editingImage && elementPosition && (
        <ImageEditModal
          image={editingImage}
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
        />
      )}
    </div>
  );
}


