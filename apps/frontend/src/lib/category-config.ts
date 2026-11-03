import { fetchCategories } from "./categories-store";

export interface CategoryEditorConfig {
  id: string;
  name: string;
  canvasWidth: number;
  canvasHeight: number;
  initialPageCount: number;
  canAddPages: boolean;
  canDeletePages: boolean;
  minPages: number;
  /** If set, pages are added/removed in chunks of this size (e.g. 4 for booklets) */
  pageIncrement?: number;
}

// Points = mm * 2.8346456693
// A5 (148x210mm) = 419.53 x 595.28 pts
// Bookmark (50x210mm) = 141.73 x 595.28 pts
const A5_WIDTH = 419.5275590564;
const A5_HEIGHT = 595.275590553;

export const CATEGORY_CONFIGS: Record<string, CategoryEditorConfig> = {
  "cat-001": {
    id: "cat-001",
    name: "Booklets",
    canvasWidth: A5_WIDTH,
    canvasHeight: A5_HEIGHT,
    initialPageCount: 4,
    canAddPages: true,
    canDeletePages: true,
    minPages: 4,
    pageIncrement: 4,
  },
  "cat-174": {
    id: "cat-174",
    name: "Booklets",
    canvasWidth: A5_WIDTH,
    canvasHeight: A5_HEIGHT,
    initialPageCount: 4,
    canAddPages: true,
    canDeletePages: true,
    minPages: 4,
    pageIncrement: 4,
  },
  "cat-002": {
    id: "cat-002",
    name: "Folded A5 Cards",
    canvasWidth: A5_WIDTH,
    canvasHeight: A5_HEIGHT,
    initialPageCount: 4,
    canAddPages: false,
    canDeletePages: false,
    minPages: 4,
  },
  "cat-003": {
    id: "cat-003",
    name: "Flat A5 Cards",
    canvasWidth: A5_WIDTH,
    canvasHeight: A5_HEIGHT,
    initialPageCount: 2,
    canAddPages: false,
    canDeletePages: false,
    minPages: 2,
  },
  "cat-004": {
    id: "cat-004",
    name: "Bookmarks",
    canvasWidth: 141.732283465,
    canvasHeight: A5_HEIGHT,
    initialPageCount: 2,
    canAddPages: false,
    canDeletePages: false,
    minPages: 2,
  },
};



export function getCategoryConfig(categoryId: string | null): CategoryEditorConfig | null {
  if (!categoryId) return null;
  return CATEGORY_CONFIGS[categoryId] || (categoryId === "cat-174" ? CATEGORY_CONFIGS["cat-001"] : null);
}

export async function getCategoryConfigAsync(categoryId: string | null): Promise<CategoryEditorConfig | null> {
  if (!categoryId) return null;
  
  try {
    const categories = await fetchCategories();
    const cat = categories.find(c => c.id === categoryId);
    const isBooklet = categoryId === "cat-001" || categoryId === "cat-174" || (cat?.name && /booklet/i.test(cat.name));
    const fallback = CATEGORY_CONFIGS[categoryId] || (isBooklet ? CATEGORY_CONFIGS["cat-001"] : null);
    
    if (cat && cat.editorConfig) {
      return {
        id: cat.id,
        name: cat.name,
        canvasWidth: cat.editorConfig.canvasWidth || fallback?.canvasWidth || A5_WIDTH,
        canvasHeight: cat.editorConfig.canvasHeight || fallback?.canvasHeight || A5_HEIGHT,
        initialPageCount: cat.editorConfig.initialPageCount || fallback?.initialPageCount || (isBooklet ? 4 : 2),
        canAddPages: isBooklet ? true : (cat.editorConfig.canAddPages ?? fallback?.canAddPages ?? false),
        canDeletePages: isBooklet ? true : (cat.editorConfig.canDeletePages ?? fallback?.canDeletePages ?? false),
        minPages: cat.editorConfig.minPages || fallback?.minPages || (isBooklet ? 4 : 2),
        pageIncrement: fallback?.pageIncrement || (isBooklet ? 4 : 1),
      };
    }
  } catch (error) {
    console.error("Failed to fetch category config:", error);
  }
  
  return CATEGORY_CONFIGS[categoryId] || (categoryId === "cat-174" ? CATEGORY_CONFIGS["cat-001"] : null);
}
