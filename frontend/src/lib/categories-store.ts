"use client";

import { categoriesData } from "../../public/categoriesData";

const STORAGE_KEY = "sfp-categories";

export interface CategoryField {
  id: string;
  name: string;
  key: string;
  type: string;
  values: string[];
  required: boolean;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  longDescription: string;
  features: string[];
  specifications: {
    title: string;
    details: string;
  };
  image: string;
  imageAlt: string;
  url: string;
  fields: CategoryField[];
  pricing: {
    type: string;
    prices: any;
  };
  slug?: string;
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

export function getInitialCategories(): Category[] {
  const parsed = JSON.parse(JSON.stringify(categoriesData)) as any[];
  return parsed.map((cat) => {
    let image = cat.image;
    let name = cat.name;

    // Use nice default images from the homepage instead of placeholder urls where possible
    if (cat.id === "cat-001") {
      image = "/home/booklets.jpg";
      name = "A5 Booklets / Order of Ceremony";
    } else if (cat.id === "cat-002") {
      image = "/home/folded-card.jpg";
      name = "Folded Cards";
    } else if (cat.id === "cat-003") {
      image = "/home/flat-cards.png";
      name = "Flat Cards";
    } else if (cat.id === "cat-004") {
      image = "/home/bookmarks.jpg";
      name = "Bookmarks";
    }

    return {
      ...cat,
      name,
      image,
      slug: ID_TO_SLUG[cat.id] || cat.id,
    } as Category;
  });
}

export function loadCategories(): Category[] {
  if (typeof window === "undefined") {
    return getInitialCategories();
  }
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    const initial = getInitialCategories();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return getInitialCategories();
  }
}

export function saveCategories(categories: Category[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(categories));
}
