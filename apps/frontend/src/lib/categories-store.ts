"use client";
import { handleApiResponse } from './api-client';

import { categoriesData } from "./categoriesData";
import { ICategoryField, ICategoryBase } from "@sfp/shared-types";

export const getApiUrl = () => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    const protocol = window.location.protocol;
    if (hostname === 'adnan5000.binarybards.online') {
      return 'https://adnan5001.binarybards.online/api/v1';
    }
    if (hostname === '10.10.26.177') {
      return `${protocol}//10.10.26.177:5001/api/v1`;
    }
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return `${protocol}//${hostname}:5001/api/v1`;
    }
  }
  if (process.env.NEXT_PUBLIC_API_URL && !process.env.NEXT_PUBLIC_API_URL.includes('trycloudflare.com')) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  return "http://localhost:5001/api/v1";
};

export const API_URL = typeof window !== "undefined" ? getApiUrl() : (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001/api/v1");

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
    const result = await handleApiResponse(res);
    if (result.success && result.data && result.data.length > 0) {
      return result.data as Category[];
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
      return result.data as Category;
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
