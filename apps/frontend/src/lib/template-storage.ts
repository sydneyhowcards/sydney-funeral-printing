"use client";
import { handleApiResponse } from './api-client';
import { normalizeUploadUrl } from './image-url';

import { saveToDB, getFromDB } from "./storage";

// ────────────────────────────────────────────────────────────
// Template Design Data Structure
// ────────────────────────────────────────────────────────────

export interface TemplateDesign {
  id: string;
  title: string;
  description?: string;
  category: string;
  categoryId?: string;
  /** Canvas size in points (trim area – excluding bleed) */
  canvasSize: { width: number; height: number };
  /** Bleed value in mm. 0 or undefined means no bleed */
  bleed: number;
  /** Final size in points (canvas + bleed on each side) */
  finalSize: { width: number; height: number };
  /** Per-page data, each containing fabric.js canvas JSON */
  pages: TemplatePage[];
  /** Whether this template is publicly visible */
  isPublic?: boolean;
  thumbnailUrl?: string;
  version: string;
  createdAt: number;
  updatedAt: number;
}

export interface TemplatePage {
  id: number;
  name: string;
  width: number;
  height: number;
  backgroundImage: string | null;
  hasContent: boolean;
  /** Full fabric.js canvas JSON blob (produced by canvas.toJSON()) */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  canvasData: any;
}

// ────────────────────────────────────────────────────────────
// Storage Keys
// ────────────────────────────────────────────────────────────

const TEMPLATES_INDEX_KEY = "admin-templates-index";
const TEMPLATE_PREFIX = "admin-template-";

// ────────────────────────────────────────────────────────────
// Helper: mm ↔ pt conversion at 72 DPI
// ────────────────────────────────────────────────────────────

const PT_PER_MM = 72 / 25.4;

function computeFinalSize(
  canvasWidth: number,
  canvasHeight: number,
  bleedMm: number,
): { width: number; height: number } {
  const bleedPt = bleedMm * PT_PER_MM;
  return {
    width: canvasWidth + bleedPt * 2,
    height: canvasHeight + bleedPt * 2,
  };
}

import { API_URL } from "./api-url";

/**
 * Template mutations are admin-guarded on the backend (template.route.ts), so
 * POST/PATCH/DELETE must carry the bearer token. The GETs stay anonymous — the
 * storefront reads templates before the customer signs in.
 */
const getAuthHeaders = (): Record<string, string> => {
  const token =
    typeof window !== "undefined"
      ? (localStorage.getItem("sfp-admin-access-token") || localStorage.getItem("sfp-access-token"))
      : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

/** Save a template design to the backend. */
export async function saveTemplate(template: TemplateDesign): Promise<void> {
  const isUpdate = await loadTemplate(template.id).then(t => t !== null);

  const url = isUpdate
    ? `${API_URL}/templates/${template.id}`
    : `${API_URL}/templates`;

  const method = isUpdate ? 'PATCH' : 'POST';

  const res = await fetch(url, {
    method,
    headers: getAuthHeaders(),
    body: JSON.stringify(template),
  });

  if (!res.ok) {
    console.error('Failed to save template', await res.text());
    throw new Error('Failed to save template');
  }
}

/** Load a single template design by ID. Returns null if not found / corrupt. */
export async function loadTemplate(designId: string): Promise<TemplateDesign | null> {
  try {
    const res = await fetch(`${API_URL}/templates/${designId}`, { headers: getAuthHeaders(), cache: 'no-store' });
    if (!res.ok) return null;
    const json = await handleApiResponse(res);
    const data = json.data;
    if (data) {
      if (data.thumbnailUrl) {
        data.thumbnailUrl = normalizeUploadUrl(data.thumbnailUrl);
      }
      if (Array.isArray(data.pages)) {
        data.pages = data.pages.map((p: any, i: number) => ({
          ...p,
          id: p.id || p._id || (i + 1)
        }));
      }
    }
    return data as TemplateDesign;
  } catch (e) {
    console.error("Failed to load template from API", e);
    return null;
  }
}

/** Get the index of all saved templates (lightweight – no canvas data). */
export async function getTemplateIndex(categoryId?: string): Promise<
  { id: string; title: string; category: string; updatedAt: number; thumbnailUrl?: string; categoryId?: string; canvasSize?: { width: number; height: number } }[]
> {
  try {
    const url = categoryId 
      ? `${API_URL}/templates?light=true&categoryId=${categoryId}`
      : `${API_URL}/templates?light=true`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = await handleApiResponse(res);
    return json.data.map((t: any) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      updatedAt: new Date(t.updatedAt).getTime(),
      thumbnailUrl: normalizeUploadUrl(t.thumbnailUrl),
      canvasSize: t.canvasSize,
      categoryId: t.categoryId,
    }));
  } catch (e) {
    console.error("Failed to fetch template index from API", e);
    return [];
  }
}

/** Delete a template by ID. */
export async function deleteTemplate(designId: string): Promise<void> {
  try {
    const res = await fetch(`${API_URL}/templates/${designId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      console.error('Failed to delete template', await res.text());
    }
  } catch (e) {
    console.error("Failed to delete template from API", e);
  }
}

/** Build a TemplateDesign object from current admin editor state. */
export function buildTemplateDesign(params: {
  id?: string;
  title: string;
  description?: string;
  category: string;
  categoryId?: string;
  isPublic?: boolean;
  pages: TemplatePage[];
  customDimensions?: { width: number; height: number };
  bleedMm?: number;
  thumbnailUrl?: string;
}): TemplateDesign & { thumbnailUrl?: string } {
  // Use first page dimensions as the "canvas size"
  const firstPage = params.pages[0];
  const targetWidth = params.customDimensions?.width ?? firstPage?.width ?? 595.3;
  const targetHeight = params.customDimensions?.height ?? firstPage?.height ?? 841.9;
  const targetBleedMm = params.bleedMm ?? 0;

  return {
    id: params.id || `template-${Date.now()}`,
    title: params.title,
    description: params.description,
    category: params.category || "Uncategorized",
    categoryId: params.categoryId,
    isPublic: params.isPublic ?? true,
    canvasSize: { width: targetWidth, height: targetHeight },
    bleed: targetBleedMm,
    finalSize: computeFinalSize(targetWidth, targetHeight, targetBleedMm),
    pages: params.pages.map((p, index) => ({
      ...p,
      name: p.name || `Page ${index + 1}`,
      hasContent: p.hasContent ?? true,
      backgroundImage: p.backgroundImage ?? null,
      canvasData: p.canvasData || {
        version: "5.3.0",
        objects: [],
        background: (p as any).backgroundColor || "#ffffff"
      }
    })),
    version: "1.0.0",
    thumbnailUrl: params.thumbnailUrl,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}
