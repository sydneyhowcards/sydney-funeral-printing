import { normalizeUploadUrl } from "./image-url";
import { uploadMedia } from "./media-client";

/**
 * A photo added before signing in lives inside the design itself. Before a save or an order, store
 * each one with the customer's other photos and point the pages at it. `stored` remembers them, so
 * saving again does not upload the same photo twice.
 */
export async function storeEmbeddedPhotos<T>(pages: T, stored: Map<string, string>, designId?: string): Promise<T> {
  const found = new Set<string>();
  JSON.stringify(pages, (_key, value) => {
    if (typeof value === "string" && /^data:image\/(jpeg|png|webp|gif);base64,/.test(value) && !stored.has(value)) found.add(value);
    return value;
  });
  for (const photo of found) {
    try {
      const blob = await (await fetch(photo)).blob();
      const file = new File([blob], `photo-${Date.now()}.${blob.type.split("/")[1]}`, { type: blob.type });
      stored.set(photo, normalizeUploadUrl((await uploadMedia(file, designId)).url));
    } catch (error) {
      // The design still saves with the photo inside it, so nothing is lost.
      console.error("Could not store a photo separately:", error);
    }
  }
  if (!stored.size) return pages;
  return JSON.parse(JSON.stringify(pages, (_key, value) => (typeof value === "string" && stored.get(value)) || value));
}
