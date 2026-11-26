/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { getMedia, deleteMedia, Media } from "@/lib/media-client";
import { normalizeUploadUrl } from "@/lib/image-url";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Loader2,
  Trash2,
  Copy,
  Check,
  ImageIcon,
  Search,
  X,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-hot-toast";

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function getPageNumbers(currentPage: number, totalPages: number): (number | string)[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "...", totalPages];
  }

  if (currentPage >= totalPages - 3) {
    return [1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }

  return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
}

interface GalleryImageCardProps {
  item: Media;
  onDelete: (id: string) => void;
  onCopyLink: (url: string) => void;
}

function GalleryImageCard({ item, onDelete, onCopyLink }: GalleryImageCardProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [copied, setCopied] = useState(false);

  const displayUrl = normalizeUploadUrl(item.url);

  const handleCopy = () => {
    onCopyLink(displayUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group relative border rounded-xl overflow-hidden bg-background shadow-xs hover:shadow-md transition-all flex flex-col">
      <div className="aspect-square bg-muted/40 relative flex items-center justify-center overflow-hidden">
        {/* Loading Spinner */}
        {isLoading && !isError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-muted/20 animate-pulse">
            <Loader2 className="h-6 w-6 animate-spin text-[#1C75BC]" />
            <span className="text-[11px] text-muted-foreground mt-2 font-medium">Loading...</span>
          </div>
        )}

        {/* Error Fallback */}
        {isError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center bg-muted/30">
            <ImageIcon className="h-8 w-8 text-muted-foreground/50 mb-1" />
            <span className="text-xs text-muted-foreground font-medium">Image unavailable</span>
          </div>
        ) : (
          <img
            src={displayUrl}
            alt={item.filename}
            loading="lazy"
            onLoad={() => setIsLoading(false)}
            onError={() => {
              setIsLoading(false);
              setIsError(true);
            }}
            className={`object-cover w-full h-full transition-all duration-300 group-hover:scale-105 ${
              isLoading ? "opacity-0 scale-95" : "opacity-100 scale-100"
            }`}
          />
        )}

        {/* Hover overlay with external link */}
        {!isError && (
          <a
            href={displayUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80 shadow-xs"
            title="Open original in new tab"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      <div className="p-3 flex-1 flex flex-col justify-between space-y-2 border-t bg-card">
        <div>
          <p className="text-xs font-semibold truncate text-foreground" title={item.filename}>
            {item.filename}
          </p>
          <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-1">
            <span>{formatBytes(item.size)}</span>
            {item.mimeType && (
              <span className="uppercase text-[10px] font-mono tracking-wider px-1.5 py-0.5 rounded bg-muted/80 text-muted-foreground">
                {item.mimeType.split("/")[1] || "IMG"}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs px-2 flex-1 gap-1 text-muted-foreground hover:text-foreground"
            onClick={handleCopy}
            title="Copy Link"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-600 font-medium">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive shrink-0"
            onClick={() => onDelete(item._id)}
            title="Delete Image"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function GlobalGalleryPage() {
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [pageSize, setPageSize] = useState<number>(24);
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    let isMounted = true;
    getMedia()
      .then((data) => {
        if (isMounted) {
          setMedia(data || []);
          setLoading(false);
        }
      })
      .catch((e: unknown) => {
        if (isMounted) {
          const message = e instanceof Error ? e.message : "Unknown error";
          toast.error("Failed to load gallery: " + message);
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const data = await getMedia();
      setMedia(data || []);
      toast.success("Gallery refreshed");
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Unknown error";
      toast.error("Failed to refresh gallery: " + message);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this image?")) return;
    try {
      await deleteMedia(id);
      toast.success("Image deleted successfully");
      setMedia((prev) => prev.filter((m) => m._id !== id));
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Unknown error";
      toast.error("Failed to delete image: " + message);
    }
  };

  const handleCopyLink = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success("Link copied to clipboard");
  };

  // Filter by search query
  const filteredMedia = useMemo(() => {
    if (!searchQuery.trim()) return media;
    const query = searchQuery.toLowerCase().trim();
    return media.filter((item) =>
      item.filename.toLowerCase().includes(query)
    );
  }, [media, searchQuery]);

  const totalItems = filteredMedia.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Ensure current page is valid when total items / page size changes
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const pagedMedia = useMemo(() => {
    return filteredMedia.slice(startIndex, endIndex);
  }, [filteredMedia, startIndex, endIndex]);

  const goToPage = (page: number) => {
    const target = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(target);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const pageNumbers = useMemo(() => {
    return getPageNumbers(validCurrentPage, totalPages);
  }, [validCurrentPage, totalPages]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#1C75BC]" />
        <p className="text-sm text-muted-foreground font-medium">Loading gallery...</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Global Media Gallery</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            View, search, and manage all images uploaded across designs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#1C75BC]/10 text-[#1C75BC] border border-[#1C75BC]/20">
            {media.length} {media.length === 1 ? "Image" : "Images"}
          </span>
        </div>
      </div>

      {/* Controls Bar: Search + Page Size + Refresh */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card p-3 rounded-xl border shadow-xs">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Search images by filename..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-9 pr-8 h-9 text-sm bg-background"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery("");
                setCurrentPage(1);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
              title="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Page Size & Refresh */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="hidden sm:inline">Per page:</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => {
                setPageSize(Number(val));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger size="sm" className="w-[75px] h-9 text-xs bg-background">
                <SelectValue placeholder={String(pageSize)} />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="12">12</SelectItem>
                <SelectItem value="24">24</SelectItem>
                <SelectItem value="48">48</SelectItem>
                <SelectItem value="96">96</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 text-xs bg-background"
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Refresh gallery"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {/* Grid or Empty States */}
      {media.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 text-center border rounded-xl border-dashed bg-muted/20">
          <ImageIcon className="h-12 w-12 text-muted-foreground/60 mb-3" />
          <h3 className="text-base font-semibold">No media uploaded yet</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Images uploaded from designs or templates will appear here.
          </p>
        </div>
      ) : filteredMedia.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 text-center border rounded-xl border-dashed bg-muted/20">
          <Search className="h-10 w-10 text-muted-foreground/60 mb-3" />
          <h3 className="text-base font-semibold">No matching images</h3>
          <p className="text-sm text-muted-foreground mt-1">
            No files matched &ldquo;{searchQuery}&rdquo;. Try another search term.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSearchQuery("")}
            className="mt-4 text-xs"
          >
            Clear Search
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {pagedMedia.map((item) => (
              <GalleryImageCard
                key={item._id}
                item={item}
                onDelete={handleDelete}
                onCopyLink={handleCopyLink}
              />
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t">
              <div className="text-xs text-muted-foreground">
                Showing{" "}
                <span className="font-semibold text-foreground">
                  {totalItems === 0 ? 0 : startIndex + 1}
                </span>{" "}
                to{" "}
                <span className="font-semibold text-foreground">
                  {endIndex}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-foreground">{totalItems}</span> images
                {searchQuery.trim() && (
                  <span> (filtered from {media.length} total)</span>
                )}
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-center">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => goToPage(1)}
                  disabled={validCurrentPage <= 1}
                  title="First Page"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => goToPage(validCurrentPage - 1)}
                  disabled={validCurrentPage <= 1}
                  title="Previous Page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>

                {pageNumbers.map((page, index) =>
                  typeof page === "number" ? (
                    <Button
                      key={page}
                      variant={validCurrentPage === page ? "default" : "outline"}
                      size="sm"
                      className={`h-8 min-w-8 px-2.5 text-xs font-medium ${
                        validCurrentPage === page
                          ? "bg-[#1C75BC] hover:bg-[#165c94] text-white"
                          : ""
                      }`}
                      onClick={() => goToPage(page)}
                    >
                      {page}
                    </Button>
                  ) : (
                    <span
                      key={`ellipsis-${index}`}
                      className="px-1 text-xs text-muted-foreground select-none"
                    >
                      ...
                    </span>
                  )
                )}

                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => goToPage(validCurrentPage + 1)}
                  disabled={validCurrentPage >= totalPages}
                  title="Next Page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => goToPage(totalPages)}
                  disabled={validCurrentPage >= totalPages}
                  title="Last Page"
                >
                  <ChevronsRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
