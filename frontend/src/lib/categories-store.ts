"use client";

import { categoriesData } from "../../public/categoriesData";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001/api/v1";

export interface CategoryField {
  id: string;
  name: string;
  key: string;
  type: string;
  values: string[];
  required: boolean;
}

export interface Category {
  id: string; // The ID expected from DB, often we still map to the string id
  name: string;
  description: string;
  longDescription: string;
  features: string[];
  specifications: {
    title: string;
    details: string;
  };
  image: string;
  images?: string[];
  imageAlt: string;
  url: string;
  fields: CategoryField[];
  pricing: {
    type: string;
    prices: any;
  };
  editorConfig?: {
    canvasWidth?: number;
    canvasHeight?: number;
    initialPageCount?: number;
    canAddPages?: boolean;
    canDeletePages?: boolean;
    minPages?: number;
  };
  slug?: string;
  _id?: string; // MongoDB _id
}

// Map the cat-XXX IDs to slugs for pricing pages
export const ID_TO_SLUG: Record<string, string> = {
  "cat-001": "booklets",
  "cat-002": "foldedCards",
  "cat-003": "flatCards",
  "cat-004": "bookmarks",
};

export const SLUG_TO_ID: Record<string, string> = {
  "booklets": "cat-001",
  "foldedCards": "cat-002",
  "flatCards": "cat-003",
  "bookmarks": "cat-004",
};

const getAuthHeaders = () => {
  const token = typeof window !== "undefined" ? localStorage.getItem("sfp-access-token") : "";
  return {
    "Content-Type": "application/json",
    Authorization: token ? `Bearer ${token}` : "",
  };
};

export async function fetchCategories(): Promise<Category[]> {
  try {
    const res = await fetch(`${API_URL}/categories`, {
      cache: "no-store",
    });
    const result = await res.json();
    if (result.success && result.data && result.data.length > 0) {
      return result.data as Category[];
    }
    return [];
  } catch (error) {
    console.error("Error fetching categories:", error);
    return [];
  }
}

export async function createCategory(category: Category): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/categories`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(category),
    });
    const result = await res.json();
    return result.success;
  } catch (error) {
    console.error("Error creating category:", error);
    return false;
  }
}

export async function updateCategory(id: string, category: Partial<Category>): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/categories/${id}`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      body: JSON.stringify(category),
    });
    const result = await res.json();
    return result.success;
  } catch (error) {
    console.error("Error updating category:", error);
    return false;
  }
}

export async function deleteCategory(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/categories/${id}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    const result = await res.json();
    return result.success;
  } catch (error) {
    console.error("Error deleting category:", error);
    return false;
  }
}

// Fallback synchronous methods so we don't instantly break components using it.
// These will be removed/refactored.
export function loadCategories(): Category[] {
  // Try loading from localStorage if it exists, for backwards compatibility
  if (typeof window === "undefined") {
    return [];
  }
  const stored = localStorage.getItem("sfp-categories");
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return [];
    }
  }
  return [];
}

export function saveCategories(categories: Category[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("sfp-categories", JSON.stringify(categories));
}
