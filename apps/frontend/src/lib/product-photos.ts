import { normalizeUploadUrl } from "./image-url";

/**
 * Product photos that come with the website.
 *
 * Each new main photo stands in for one particular upload. If a different picture is
 * uploaded in Admin > Categories, that picture is used instead.
 */
const NEW_MAIN_PHOTO: Record<string, string> = {
  "1798427241977-0d248209-a266-4199-ab0e-b81d32a13e55.jpg": "/products/flat-main.jpg",
  "1798427285160-18e49765-051f-4905-a76f-c4f342ed6093.jpg": "/products/folded-main.jpg",
  "1798427345006-8537e663-efc8-488c-8aff-64fb1c2d6899.jpg": "/products/booklets-main.jpg",
  "1798427396875-6eb00888-73a3-433e-bfe0-94834edaeb52.jpg": "/products/bookmarks-main.jpg",
};

/** Uploads whose files no longer exist on the server. */
const MISSING_UPLOADS = ["1787045218885-767787884.png", "1787045218885-764805186.png"];

/** The finished item on a table, shown small under the main photo. */
const TABLE_PHOTOS: Record<string, string[]> = {
  "cat-002": ["/products/folded-vase.jpg", "/products/folded-candle.jpg", "/products/folded-teacup.jpg"],
};

const STAND_IN_PHOTOS = ["/home/floral-booklet.png", "/home/folded-memorial.png"];
export const SMALL_PHOTO_COUNT = 3;

const fileName = (url: string) => url.split("/").pop() || "";

export const mainPhoto = (image?: string | null): string => {
  const url = normalizeUploadUrl(image || "") || "";
  return NEW_MAIN_PHOTO[fileName(url)] || url;
};

/** The main photo first, then the small ones. */
export function productPhotos(product: { id: string; image?: string | null; images?: string[] | null }): string[] {
  const extras = (product.images || []).filter((img) => img && !MISSING_UPLOADS.includes(fileName(img))).map((img) => normalizeUploadUrl(img));
  return [...new Set([mainPhoto(product.image), ...extras, ...(TABLE_PHOTOS[product.id] || [])].filter(Boolean))];
}

/** What to show large and what to show small. Choosing a small photo swaps it with the large one. */
export function arrangePhotos(photos: string[], chosen: string): { large: string; small: string[] } {
  const all = photos.length >= SMALL_PHOTO_COUNT ? photos : [...photos, ...STAND_IN_PHOTOS].slice(0, SMALL_PHOTO_COUNT);
  const large = all.includes(chosen) ? chosen : all[0];
  if (all.length <= SMALL_PHOTO_COUNT) return { large, small: all };
  return { large, small: all.slice(1).map((img) => (img === large ? all[0] : img)) };
}
