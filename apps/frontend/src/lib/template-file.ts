import { uploadMedia } from "./media-client";
import { buildTemplateDesign, saveTemplate, type TemplatePage } from "./template-storage";

/** A finished template in one file: its pages, with every picture carried inside as a data URL. */
export interface TemplateFile {
  kind: "sfp-template";
  /** Product the artwork was sized for, by name. */
  product: string;
  title: string;
  bleed: number;
  thumbnail: string;
  pages: TemplatePage[];
}

const EMBEDDED_IMAGE = /^data:image\/(png|jpeg|webp);base64,/;

/** Check a chosen file before anything is uploaded; throws a plain-English reason if it won't do. */
export function parseTemplateFile(text: string, productName: string): TemplateFile {
  let file: TemplateFile;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("This is not a template file.");
  }
  if (file?.kind !== "sfp-template" || !file.title?.trim() || !file.pages?.length || !(file.bleed >= 0)) {
    throw new Error("This is not a template file.");
  }
  if (file.product !== productName) {
    throw new Error(`This template was made for ${file.product}. Open that product's templates and add it there.`);
  }
  for (const page of file.pages) {
    if (!(page.width > 0) || !(page.height > 0) || !Array.isArray(page.canvasData?.objects)) {
      throw new Error("This template file is damaged: a page is missing.");
    }
    for (const object of page.canvasData.objects) {
      if (object.type?.toLowerCase() === "image" && !EMBEDDED_IMAGE.test(object.src || "")) {
        throw new Error("This template file is damaged: a picture is missing.");
      }
    }
  }
  if (!EMBEDDED_IMAGE.test(file.thumbnail || "")) throw new Error("This template file has no preview picture.");
  return file;
}

/** Upload the pictures, then save the file as a brand new template. Existing templates are never touched. */
export async function addTemplateFromFile(chosen: File, product: { id: string; name: string }): Promise<string> {
  const file = parseTemplateFile(await chosen.text(), product.name);
  const id = `template-${crypto.randomUUID()}`;
  const uploaded = new Map<string, string>();
  for (const page of file.pages) {
    for (const object of page.canvasData.objects) {
      if (object.type?.toLowerCase() !== "image") continue;
      if (!uploaded.has(object.src)) {
        const blob = await (await fetch(object.src)).blob();
        const name = `${file.title} ${uploaded.size + 1}.${blob.type.split("/")[1]}`;
        uploaded.set(object.src, (await uploadMedia(new File([blob], name, { type: blob.type }), id)).url);
      }
      object.src = uploaded.get(object.src);
    }
  }
  await saveTemplate(
    buildTemplateDesign({
      id,
      title: file.title.trim(),
      category: product.name,
      categoryId: product.id,
      isPublic: true,
      pages: file.pages,
      bleedMm: file.bleed,
      thumbnailUrl: file.thumbnail,
    }),
  );
  return file.title.trim();
}
