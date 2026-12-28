import type { ICategoryBase } from "@sfp/shared-types";
import { normalizeUploadUrl } from "./image-url";

/**
 * Tidies products and templates as they come from the API. Shared by the browser code
 * (categories-store, template-storage) and the server code (server-catalogue), so both
 * hand pages exactly the same thing.
 */
export function tidyCategory<T extends ICategoryBase>(cat: T): T {
  return {
    ...cat,
    image: normalizeUploadUrl(cat.image),
    images: Array.isArray(cat.images) ? cat.images.map(normalizeUploadUrl) : cat.images,
  };
}

export interface TemplateSummary {
  id: string;
  title: string;
  category: string;
  updatedAt: number;
  thumbnailUrl?: string;
  categoryId?: string;
  canvasSize?: { width: number; height: number };
}

export function tidyTemplate(t: Omit<TemplateSummary, "updatedAt"> & { updatedAt: string | number }): TemplateSummary {
  return {
    id: t.id,
    title: t.title,
    category: t.category,
    updatedAt: new Date(t.updatedAt).getTime(),
    thumbnailUrl: normalizeUploadUrl(t.thumbnailUrl),
    canvasSize: t.canvasSize,
    categoryId: t.categoryId,
  };
}

/** The product a /pricing?type=… link means; anything unknown falls back to booklets. */
export function findProduct<T extends { id: string; slug?: string }>(categories: T[], type: string): T | undefined {
  return (
    categories.find((c) => c.slug === type || c.id === type) ||
    categories.find((c) => c.slug === "booklets" || c.id === "cat-001")
  );
}
