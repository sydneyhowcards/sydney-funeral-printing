import * as fabric from "fabric";
import type { jsPDF as JsPdf } from "jspdf";
import { applyImageBorderRender } from "./editor-canvas";
import { preloadDesignFonts } from "./font-loader";
import { normalizeCanvasUrls, normalizeUploadUrl } from "./image-url";
import { drawPrintCropMarks } from "./pdf-helpers";

const PT_TO_MM = 25.4 / 72;

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface PrintPage {
  id: number;
  width?: number;
  height?: number;
  backgroundColor?: string;
  backgroundImage?: string | null;
  canvasData?: any;
}

interface PrintPdfOptions {
  /** The page as currently shown in an open editor, if it is open. */
  livePageImage?: (page: PrintPage) => string | undefined;
  /** Stop with an error rather than produce a file that is missing a page or picture. */
  strict?: boolean;
}

/** Draw a saved page off screen, including its bleed, at print size. */
async function renderPageForPrint(p: PrintPage, bleedMm: number, strict: boolean): Promise<string> {
  // Never print in the wrong lettering: give slow fonts time to arrive, and stop if they do not.
  const missing = await preloadDesignFonts([p], 20000);
  if (strict && missing.length)
    throw new Error(`The ${missing.length > 1 ? "fonts" : "font"} ${missing.join(" and ")} could not be loaded, so no print file was made. Check the internet connection and try again.`);
  const bleedPt = bleedMm * (72 / 25.4);
  const fullW = (p.width || 595.3) + bleedPt * 2;
  const fullH = (p.height || 841.9) + bleedPt * 2;
  const el = document.createElement("canvas");
  el.width = fullW * 2;
  el.height = fullH * 2;
  const staticCanvas = new fabric.StaticCanvas(el, {
    width: fullW,
    height: fullH,
    backgroundColor: p.backgroundColor || p.canvasData?.background || "#ffffff",
  });

  try {
    await staticCanvas.loadFromJSON(normalizeCanvasUrls(p.canvasData));
    const bgUrl = normalizeUploadUrl(p.backgroundImage);
    if (bgUrl) {
      try {
        const bgImg = await fabric.util.loadImage(bgUrl, { crossOrigin: "anonymous" });
        const scale = Math.max(fullW / (bgImg.width || 1), fullH / (bgImg.height || 1));
        staticCanvas.backgroundImage = new fabric.FabricImage(bgImg, {
          scaleX: scale,
          scaleY: scale,
          originX: "center",
          originY: "center",
          left: fullW / 2,
          top: fullH / 2,
        });
      } catch (bgErr) {
        if (strict) throw new Error("The background picture could not be loaded.");
        console.warn("[print-pdf] Failed to load page background image:", bgErr);
      }
    }
    staticCanvas.getObjects().forEach((obj: any) => {
      if (obj.type === "image" || obj.type === "Image" || obj.type === "FabricImage") {
        applyImageBorderRender(obj);
        if (obj.filters && obj.filters.length > 0 && typeof obj.applyFilters === "function") obj.applyFilters();
      }
    });
    // Bleed guides are only for the screen.
    staticCanvas.getObjects().filter((o) => (o as any).id?.startsWith("bleed-")).forEach((o) => staticCanvas.remove(o));
    staticCanvas.renderAll();
    return staticCanvas.toDataURL({ format: "png", multiplier: 4 });
  } finally {
    staticCanvas.dispose();
  }
}

/** Build the print PDF for a design: every page with bleed and crop marks. */
export async function buildPrintPdf(pages: PrintPage[], bleedMm: number, options: PrintPdfOptions = {}): Promise<JsPdf> {
  const { jsPDF } = await import("jspdf");
  const fullSize = (p: PrintPage) => ({
    width: (p.width || 595.3) * PT_TO_MM + bleedMm * 2,
    height: (p.height || 841.9) * PT_TO_MM + bleedMm * 2,
  });
  let doc: JsPdf | undefined;

  for (const p of pages) {
    const { width, height } = fullSize(p);
    const orientation = width > height ? "landscape" : "portrait";
    if (doc) doc.addPage([width, height], orientation);
    else doc = new jsPDF({ orientation, unit: "mm", format: [width, height] });

    const image = options.livePageImage?.(p) || (p.canvasData ? await renderPageForPrint(p, bleedMm, !!options.strict) : "");
    if (!image) {
      if (options.strict) throw new Error("A page of this artwork is empty. Open it in the editor to check it.");
      continue;
    }
    // The image covers the whole page, trim and bleed; crop marks go on top.
    doc.addImage(image, "PNG", 0, 0, width, height);
    drawPrintCropMarks(doc, width, height, bleedMm);
  }

  if (!doc) throw new Error("This artwork has no pages.");
  return doc;
}
