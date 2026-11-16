"use client";
import { handleApiResponse } from './api-client';

import { categoriesData } from "./categoriesData";
import { ICategoryField, ICategoryBase } from "@sfp/shared-types";
import { normalizeUploadUrl } from "./image-url";

import { getApiUrl, API_URL } from "./api-url";
export { getApiUrl, API_URL };

export type CategoryField = ICategoryField;

export interface Category extends ICategoryBase {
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
  const token = typeof window !== "undefined" ? (localStorage.getItem("sfp-admin-access-token") || localStorage.getItem("sfp-access-token")) : "";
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
    const result = await handleApiResponse(res);
    if (result.success && result.data && result.data.length > 0) {
      return (result.data as Category[]).map((cat) => ({
        ...cat,
        image: normalizeUploadUrl(cat.image),
        images: Array.isArray(cat.images) ? cat.images.map(normalizeUploadUrl) : cat.images,
      }));
    }
    return [];
  } catch (error) {
    console.error("Error fetching categories:", error);
    return [];
  }
}

export async function fetchSingleCategory(id: string): Promise<Category | null> {
  try {
    const res = await fetch(`${API_URL}/categories/${id}`, {
      cache: "no-store",
    });
    const result = await handleApiResponse(res);
    if (result.success && result.data) {
      const cat = result.data as Category;
      return {
        ...cat,
        image: normalizeUploadUrl(cat.image),
        images: Array.isArray(cat.images) ? cat.images.map(normalizeUploadUrl) : cat.images,
      };
    }
    return null;
  } catch (error) {
    console.error("Error fetching single category:", error);
    return null;
  }
}

export async function createCategory(category: Category): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/categories`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(category),
    });
    const result = await handleApiResponse(res);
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
    const result = await handleApiResponse(res);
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
    const result = await handleApiResponse(res);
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
