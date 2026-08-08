"use client";

import React, { useState, useEffect } from "react";
import { X, Upload, ImageIcon, Loader2 } from "lucide-react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription 
} from "@/components/ui/dialog";
import { getMedia, uploadMedia, Media } from "@/lib/media-client";
import { toast } from "react-hot-toast";

interface ImageGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectImage: (dataUrl: string) => void;
  designId?: string;
}

export function ImageGalleryModal({ isOpen, onClose, onSelectImage, designId }: ImageGalleryModalProps) {
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchMedia();
    }
  }, [isOpen, designId]);

  const fetchMedia = async () => {
    try {
      setLoading(true);
      const data = await getMedia(designId);
      setMedia(data);
    } catch (e: any) {
      toast.error("Failed to load gallery images: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast.error("Please select a valid image file.");
        return;
      }
      
      try {
        setUploading(true);
        const toastId = toast.loading("Uploading image...");
        const uploadedMedia = await uploadMedia(file, designId);
        toast.success("Image uploaded successfully!", { id: toastId });
        
        // Add to local state immediately
        setMedia([uploadedMedia, ...media]);
        
        // Reset input
        e.target.value = "";
      } catch (error: any) {
        toast.error("Upload failed: " + error.message);
      } finally {
        setUploading(false);
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] p-0 overflow-hidden shadow-2xl rounded-xl">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle>Image Gallery</DialogTitle>
          <DialogDescription>
            Select an image for your design or upload a new one.
          </DialogDescription>
        </DialogHeader>
        
        <div className="p-6 h-[400px] overflow-y-auto bg-gray-50/50">
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {/* Upload Button */}
              <div className="mb-6">
                <label className={`flex items-center justify-center w-full h-32 px-4 transition bg-white border-2 border-gray-300 border-dashed rounded-xl appearance-none cursor-pointer hover:border-gray-400 focus:outline-none ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
                  <span className="flex items-center space-x-2">
                    {uploading ? (
                      <Loader2 className="w-6 h-6 animate-spin text-gray-600" />
                    ) : (
                      <Upload className="w-6 h-6 text-gray-600" />
                    )}
                    <span className="font-medium text-gray-600">
                      {uploading ? "Uploading..." : "Click to upload a new image"}
                    </span>
                  </span>
                  <input type="file" name="file_upload" className="hidden" accept="image/*" onChange={handleFileChange} disabled={uploading} />
                </label>
              </div>

              {/* Gallery Grid */}
              {media.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <ImageIcon className="h-12 w-12 text-gray-300 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900">No images yet</h3>
                  <p className="mt-1 text-sm text-gray-500">Upload an image to see it here.</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-4">
                  {media.map((item) => (
                    <div 
                      key={item._id} 
                      className="group relative aspect-square rounded-lg overflow-hidden border bg-white cursor-pointer hover:ring-2 hover:ring-blue-500 transition-all"
                      onClick={() => {
                        onSelectImage(item.url);
                        onClose();
                      }}
                    >
                      <img
                        src={item.url}
                        alt={item.filename}
                        className="object-cover w-full h-full"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <span className="text-white font-medium text-sm">Select</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
