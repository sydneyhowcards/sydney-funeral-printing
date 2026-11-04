/**
 * Utility helpers for handling customer uploaded PDF designs
 */

export async function getPdfPageCount(file: File): Promise<number> {
  try {
    const buffer = await file.arrayBuffer();
    const text = new TextDecoder("latin1").decode(buffer);

    // Look for /Count in /Type /Pages
    const countMatches = [...text.matchAll(/\/Type\s*\/Pages[^>]*\/Count\s+(\d+)/g)];
    if (countMatches.length > 0) {
      const counts = countMatches
        .map((m) => parseInt(m[1], 10))
        .filter((n) => !isNaN(n) && n > 0);
      if (counts.length > 0) {
        return Math.max(...counts);
      }
    }

    // Fallback: match occurrences of /Type /Page (excluding /Pages)
    const pageMatches = text.match(/\/Type\s*\/Page\b(?!\s*s)/g);
    if (pageMatches && pageMatches.length > 0) {
      return pageMatches.length;
    }
  } catch (err) {
    console.warn("Could not determine PDF page count automatically:", err);
  }
  return 0;
}

/**
 * Creates a clean canvas-based preview thumbnail for an uploaded PDF artwork.
 */
export function generatePdfThumbnailBlob(
  title: string,
  category: string,
  pageCount: number
): Promise<Blob> {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = 420;
    canvas.height = 595; // A5 aspect ratio
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      // Fallback 1x1 transparent blob
      resolve(new Blob([], { type: "image/png" }));
      return;
    }

    // Background gradient (subtle paper texture feel)
    const bgGradient = ctx.createLinearGradient(0, 0, 0, 595);
    bgGradient.addColorStop(0, "#F8FAFC");
    bgGradient.addColorStop(1, "#EFF6FF");
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, 420, 595);

    // Document border
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, 404, 579);

    // Top Header Ribbon
    ctx.fillStyle = "#1C75BC";
    ctx.fillRect(8, 8, 404, 70);

    // SFP Header text
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SYDNEY FUNERAL PRINTING", 210, 40);
    ctx.font = "10px sans-serif";
    ctx.fillText("PRINT-READY CUSTOM ARTWORK", 210, 58);

    // PDF Icon badge in center
    ctx.fillStyle = "#FEE2E2";
    ctx.beginPath();
    ctx.roundRect(145, 140, 130, 140, 16);
    ctx.fill();
    ctx.strokeStyle = "#F87171";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Red PDF badge text
    ctx.fillStyle = "#DC2626";
    ctx.font = "900 36px sans-serif";
    ctx.fillText("PDF", 210, 215);
    ctx.font = "bold 11px sans-serif";
    ctx.fillText("PRINT FILE", 210, 245);

    // Title
    ctx.fillStyle = "#1E293B";
    ctx.font = "900 18px sans-serif";
    const truncatedTitle = title.length > 28 ? title.slice(0, 26) + "..." : title;
    ctx.fillText(truncatedTitle.toUpperCase(), 210, 340);

    // Category
    ctx.fillStyle = "#64748B";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(category.toUpperCase(), 210, 370);

    // Page count pill
    ctx.fillStyle = "#E2E8F0";
    ctx.beginPath();
    ctx.roundRect(130, 405, 160, 36, 18);
    ctx.fill();

    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(`${pageCount} PAGES • READY FOR PRINT`, 210, 428);

    // Verification check mark
    ctx.fillStyle = "#16A34A";
    ctx.font = "bold 11px sans-serif";
    ctx.fillText("✓ Artwork Uploaded & Verified", 210, 480);

    // Expiry / lock note
    ctx.fillStyle = "#94A3B8";
    ctx.font = "italic 10px sans-serif";
    ctx.fillText("Direct Prepress Specification", 210, 530);

    canvas.toBlob((blob) => {
      resolve(blob || new Blob([], { type: "image/png" }));
    }, "image/png");
  });
}

export interface CropMarkOptions {
  gapMm?: number;
  markLenMm?: number;
  whiteLineWidthMm?: number;
  blackLineWidthMm?: number;
}

/**
 * Draws print-ready crop marks at trim corners with a fine black line over a slightly wider white backing line.
 * This guarantees sharp visibility against any background color (dark, light, or photo bleed).
 */
export function drawPrintCropMarks(
  pdf: any,
  fullWidthMm: number,
  fullHeightMm: number,
  bleedMm: number,
  options?: CropMarkOptions,
): void {
  if (!bleedMm || bleedMm <= 0) return;

  const gap = options?.gapMm ?? 2.5;
  const markLen = options?.markLenMm ?? 4.5;
  const whiteWidth = options?.whiteLineWidthMm ?? 0.55;
  const blackWidth = options?.blackLineWidthMm ?? 0.18;

  const left = bleedMm;
  const right = fullWidthMm - bleedMm;
  const top = bleedMm;
  const bottom = fullHeightMm - bleedMm;

  // The 8 crop mark line segments at the 4 trim corners:
  const segments: Array<[number, number, number, number]> = [
    // Top-Left (vertical, horizontal)
    [left, top - gap - markLen, left, top - gap],
    [left - gap - markLen, top, left - gap, top],

    // Top-Right (vertical, horizontal)
    [right, top - gap - markLen, right, top - gap],
    [right + gap, top, right + gap + markLen, top],

    // Bottom-Left (vertical, horizontal)
    [left, bottom + gap, left, bottom + gap + markLen],
    [left - gap - markLen, bottom, left - gap, bottom],

    // Bottom-Right (vertical, horizontal)
    [right, bottom + gap, right, bottom + gap + markLen],
    [right + gap, bottom, right + gap + markLen, bottom],
  ];

  // Pass 1: Slightly wider white line behind the fine black line
  pdf.setDrawColor(255, 255, 255);
  pdf.setLineWidth(whiteWidth);
  for (const [x1, y1, x2, y2] of segments) {
    pdf.line(x1, y1, x2, y2);
  }

  // Pass 2: Fine black line on top of the white backing
  pdf.setDrawColor(0, 0, 0);
  pdf.setLineWidth(blackWidth);
  for (const [x1, y1, x2, y2] of segments) {
    pdf.line(x1, y1, x2, y2);
  }
}

