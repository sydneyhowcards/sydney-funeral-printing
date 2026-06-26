export interface CategoryEditorConfig {
  id: string;
  name: string;
  canvasWidth: number;
  canvasHeight: number;
  initialPageCount: number;
  canAddPages: boolean;
  canDeletePages: boolean;
  minPages: number;
}

// Points = mm * 2.8346456693
// A5 (148x210mm) = 419.5 x 595.3 pts
// Bookmark (55x200mm) = 155.9 x 566.9 pts
const A5_WIDTH = 419.5;
const A5_HEIGHT = 595.3;

export const CATEGORY_CONFIGS: Record<string, CategoryEditorConfig> = {
  "cat-001": {
    id: "cat-001",
    name: "A5 Booklets / Order of Ceremony",
    canvasWidth: A5_WIDTH,
    canvasHeight: A5_HEIGHT,
    initialPageCount: 3,
    canAddPages: true,
    canDeletePages: true,
    minPages: 3,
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
    canvasWidth: 155.9,
    canvasHeight: 566.9,
    initialPageCount: 2,
    canAddPages: false,
    canDeletePages: false,
    minPages: 2,
  },
};

export function getCategoryConfig(categoryId: string | null): CategoryEditorConfig | null {
  if (!categoryId) return null;
  return CATEGORY_CONFIGS[categoryId] || null;
}
