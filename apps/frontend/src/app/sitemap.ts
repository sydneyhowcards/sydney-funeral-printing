import type { MetadataRoute } from "next";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://sydneyfuneralprinting.com.au").replace(/\/+$/, "");

const PUBLIC_PATHS = [
  "",
  "/pricing?type=booklets",
  "/pricing?type=foldedCards",
  "/pricing?type=flatCards",
  "/pricing?type=bookmarks",
  "/templates",
  "/instant-quote",
  "/select-design",
  "/artwork-specifications",
  "/using-ai-artwork-specifications",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PUBLIC_PATHS.map((routePath, index) => ({
    url: `${siteUrl}${routePath}`,
    lastModified,
    changeFrequency: index === 0 ? "weekly" : "monthly",
    priority: index === 0 ? 1 : 0.8,
  }));
}
