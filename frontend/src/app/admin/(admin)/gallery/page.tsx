"use client";

import React, { useEffect, useState } from "react";
import { getMedia, deleteMedia, Media } from "@/lib/media-client";
import { Button } from "@/components/ui/button";
import { Loader2, Trash2, Copy, ImageIcon } from "lucide-react";
import { toast } from "react-hot-toast";

export default function GlobalGalleryPage() {
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMedia();
  }, []);

  const fetchMedia = async () => {
    try {
      setLoading(true);
      const data = await getMedia();
      setMedia(data);
    } catch (e: any) {
      toast.error("Failed to load gallery: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this image?")) return;
    try {
      await deleteMedia(id);
      toast.success("Image deleted successfully");
      setMedia((prev) => prev.filter((m) => m._id !== id));
    } catch (e: any) {
      toast.error("Failed to delete image: " + e.message);
    }
  };

  const handleCopyLink = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success("Link copied to clipboard");
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Global Media Gallery</h1>
        <p className="text-muted-foreground mt-2">
          View and manage all images uploaded across all designs.
        </p>
      </div>

      {media.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center border rounded-lg border-dashed bg-muted/30">
          <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold">No media found</h3>
          <p className="text-muted-foreground">Uploaded images will appear here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {media.map((item) => (
            <div key={item._id} className="group relative border rounded-lg overflow-hidden bg-background shadow-sm hover:shadow-md transition-all">
              <div className="aspect-square bg-muted/50 flex items-center justify-center overflow-hidden">
                <img
                  src={item.url}
                  alt={item.filename}
                  className="object-cover w-full h-full"
                />
              </div>
              <div className="p-2 space-y-1">
                <p className="text-xs font-medium truncate" title={item.filename}>
                  {item.filename}
                </p>
                <div className="flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => handleCopyLink(item.url)}
                    title="Copy Link"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:bg-destructive/10"
                    onClick={() => handleDelete(item._id)}
                    title="Delete Image"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
