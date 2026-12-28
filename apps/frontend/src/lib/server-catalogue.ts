import type { Category } from "./categories-store";
import { findProduct, tidyCategory, tidyTemplate, type TemplateSummary } from "./catalogue";

/**
 * Products and templates fetched on the server, so they arrive inside the page. The server sits
 * beside the API; a customer's browser is a quarter of a second away from it for every question.
 *
 * Never cached: a change made in admin shows on the next visit. Every function returns null when
 * the API is slow or down, and the page then loads the same thing from the browser instead.
 *
 * SERVER_API_ORIGIN is set in next.config.ts. Use this file from server components only.
 */
const TIMEOUT_MS = 3000;

async function getList<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${process.env.SERVER_API_ORIGIN}/api/v1${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.success && json.data ? (json.data as T) : null;
  } catch (error) {
    console.error(`Server fetch failed for ${path}; the browser will load it instead`, error);
    return null;
  }
}

export async function getCategories(): Promise<Category[] | null> {
  const data = await getList<Category[]>("/categories");
  return data?.length ? data.map(tidyCategory) : null;
}

export async function getTemplates(categoryId?: string): Promise<TemplateSummary[] | null> {
  const filter = categoryId ? `&categoryId=${encodeURIComponent(categoryId)}` : "";
  const data = await getList<Parameters<typeof tidyTemplate>[0][]>(`/templates?light=true${filter}`);
  return data ? data.map(tidyTemplate) : null;
}

export async function getProductPage(type: string): Promise<{ product: Category; templates: TemplateSummary[] | null } | null> {
  const listed = findProduct((await getCategories()) ?? [], type);
  if (!listed) return null;
  const [full, templates] = await Promise.all([
    getList<Category>(`/categories/${encodeURIComponent(listed.id)}`),
    getTemplates(listed.id),
  ]);
  return { product: full ? tidyCategory(full) : listed, templates };
}
