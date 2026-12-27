import { normalizeUploadUrl } from "./image-url";
import type { PrintPage } from "./print-pdf";

interface SavedDesign {
  isPdfUpload?: boolean;
  pdfUrl?: string;
  bleed?: number;
  pages?: PrintPage[];
}

const saveFile = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

/** Save a design as a print PDF: the customer's own file if they supplied one, otherwise made from the artwork. */
export async function downloadDesignPdf(design: SavedDesign | null | undefined, name: string) {
  if (!design) throw new Error("The artwork could not be found.");
  if (design.isPdfUpload && design.pdfUrl) {
    const res = await fetch(normalizeUploadUrl(design.pdfUrl));
    if (!res.ok) throw new Error("The customer's PDF could not be found.");
    saveFile(await res.blob(), `${name}.pdf`);
    return;
  }
  const { buildPrintPdf } = await import("./print-pdf");
  const doc = await buildPrintPdf(design.pages || [], design.bleed || 5, { strict: true });
  saveFile(doc.output("blob"), `${name}.pdf`);
}
