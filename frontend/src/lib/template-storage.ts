"use client";

import { saveToDB, getFromDB } from "./storage";

// ────────────────────────────────────────────────────────────
// Template Design Data Structure
// ────────────────────────────────────────────────────────────

export interface TemplateDesign {
  id: string;
  title: string;
  description?: string;
  category: string;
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

// ────────────────────────────────────────────────────────────
// CRUD helpers
// ────────────────────────────────────────────────────────────

/** Save a template design to IndexedDB (primary) + localStorage (fallback). */
export async function saveTemplate(template: TemplateDesign): Promise<void> {
  // Persist the template itself
  await saveToDB(`${TEMPLATE_PREFIX}${template.id}`, template);

  // Update the index
  const index = await getTemplateIndex();
  const entry = { id: template.id, title: template.title, category: template.category, updatedAt: template.updatedAt };
  const existing = index.findIndex((t) => t.id === template.id);
  if (existing >= 0) {
    index[existing] = entry;
  } else {
    index.push(entry);
  }
  await saveToDB(TEMPLATES_INDEX_KEY, index);

  // Mirror to localStorage as a fallback (ignore quota errors)
  try {
    localStorage.setItem(`${TEMPLATE_PREFIX}${template.id}`, JSON.stringify(template));
    localStorage.setItem(TEMPLATES_INDEX_KEY, JSON.stringify(index));
  } catch {
    // quota exceeded – IndexedDB is the primary store anyway
  }
}

/** Load a single template design by ID. Returns null if not found / corrupt. */
export async function loadTemplate(designId: string): Promise<TemplateDesign | null> {
  const key = `${TEMPLATE_PREFIX}${designId}`;
  console.log('[Template Load] Looking for key:', key, 'designId:', designId);

  try {
    // Try IndexedDB first
    const data = await getFromDB(key);
    console.log('[Template Load] IndexedDB result:', data ? 'FOUND' : 'NOT FOUND');
    if (data) return data as TemplateDesign;
  } catch (e) {
    console.warn("Failed to load template from IndexedDB, trying localStorage", e);
  }

  // Fallback to localStorage
  try {
    const raw = localStorage.getItem(key);
    console.log('[Template Load] localStorage result:', raw ? 'FOUND' : 'NOT FOUND');
    if (raw) return JSON.parse(raw) as TemplateDesign;
  } catch (e) {
    console.error("Failed to load template from localStorage", e);
  }

  return null;
}

/** Get the index of all saved templates (lightweight – no canvas data). */
export async function getTemplateIndex(): Promise<
  { id: string; title: string; category: string; updatedAt: number }[]
> {
  try {
    const data = await getFromDB(TEMPLATES_INDEX_KEY);
    if (Array.isArray(data)) return data;
  } catch {
    // fall through
  }

  try {
    const raw = localStorage.getItem(TEMPLATES_INDEX_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fall through
  }

  return [];
}

/** Delete a template by ID. */
export async function deleteTemplate(designId: string): Promise<void> {
  // Remove from IndexedDB
  await saveToDB(`${TEMPLATE_PREFIX}${designId}`, undefined);

  // Update index
  const index = await getTemplateIndex();
  const filtered = index.filter((t) => t.id !== designId);
  await saveToDB(TEMPLATES_INDEX_KEY, filtered);

  // Mirror to localStorage
  try {
    localStorage.removeItem(`${TEMPLATE_PREFIX}${designId}`);
    localStorage.setItem(TEMPLATES_INDEX_KEY, JSON.stringify(filtered));
  } catch {
    // ignore
  }
}

/** Build a TemplateDesign object from current admin editor state. */
export function buildTemplateDesign(params: {
  id?: string;
  title: string;
  description?: string;
  category: string;
  isPublic?: boolean;
  pages: TemplatePage[];
  customDimensions?: { width: number; height: number };
  bleedMm?: number;
}): TemplateDesign {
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
    isPublic: params.isPublic ?? true,
    canvasSize: { width: targetWidth, height: targetHeight },
    bleed: targetBleedMm,
    finalSize: computeFinalSize(targetWidth, targetHeight, targetBleedMm),
    pages: params.pages,
    version: "1.0.0",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}
