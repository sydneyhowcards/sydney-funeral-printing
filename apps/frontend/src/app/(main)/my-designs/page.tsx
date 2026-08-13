"use client";

import React, { useEffect, useState } from "react";
import { getUserDesigns, deleteUserDesign } from "@/lib/user-designs-api";
import { addToCart } from "@/lib/cart-api";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, ShoppingCart, LayoutTemplate, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "react-hot-toast";
import NextImage from "next/image";

export default function MyDesignsPage() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const router = useRouter();
  const [designs, setDesigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.push("/login?redirect=/my-designs");
      return;
    }
    if (user) {
      fetchDesigns();
    }
  }, [user, isAuthLoading, router]);

  const fetchDesigns = async () => {
    try {
      setLoading(true);
      const data = await getUserDesigns();
      setDesigns(data || []);
    } catch (e: any) {
      if (e?.message === "Session Expired" || e?.message === "jwt expired" || e?.message?.includes("not authorized")) {
        toast.error("Session expired. Please log in again.");
        localStorage.removeItem("sfp-access-token");
        router.push("/login?redirect=/my-designs");
      } else {
        console.warn("Failed to load your designs:", e.message);
        toast.error("Failed to load your designs.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this design?")) return;
    try {
      await deleteUserDesign(id);
      setDesigns((prev) => prev.filter((d) => d._id !== id));
      toast.success("Design deleted.");
    } catch (e) {
      console.error(e);
      toast.error("Failed to delete design.");
    }
  };

  const handleAddToCart = async (id: string) => {
    try {
      await addToCart({
        designId: id,
        quantity: 1,
        price: 0,
      });
      toast.success("Added to cart!");
      router.push("/cart");
    } catch (e) {
      console.error(e);
      toast.error("Failed to add to cart.");
    }
  };

  if (isAuthLoading || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1C75BC]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="flex items-center gap-3 mb-8">
          <LayoutTemplate className="w-8 h-8 text-[#1C75BC]" />
          <h1 className="text-3xl font-bold text-gray-800">My Saved Designs</h1>
        </div>

        {designs.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl shadow-sm border border-gray-100 text-center">
            <LayoutTemplate className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-gray-700 mb-2">No designs yet</h2>
            <p className="text-gray-500 mb-6 max-w-md mx-auto">
              You haven't saved any designs. Start creating a design from our templates to see it here!
            </p>
            <Button
              onClick={() => router.push("/")}
              className="bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold h-12 px-8 rounded-xl"
            >
              Browse Templates
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {designs.map((design) => (
              <div key={design._id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow group">
                <div className="aspect-[4/3] bg-gray-50 relative border-b border-gray-100 flex items-center justify-center">
                  {design.thumbnailUrl ? (
                    <NextImage 
                      src={design.thumbnailUrl} 
                      alt={design.title} 
                      fill 
                      className="object-contain p-4"
                    />
                  ) : (
                    <LayoutTemplate className="w-12 h-12 text-gray-300" />
                  )}
                  
                  {/* Hover Overlay Actions */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                    <Button 
                      size="sm"
                      onClick={() => handleAddToCart(design._id)}
                      className="bg-[#1C75BC] hover:bg-[#15609c] text-white"
                    >
                      <ShoppingCart className="w-4 h-4 mr-2" />
                      Order
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => router.push(`/editor?userDesignId=${design._id}`)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button 
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDelete(design._id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                
                <div className="p-4">
                  <h3 className="font-bold text-gray-800 line-clamp-1">{design.title || "Untitled Design"}</h3>
                  <p className="text-xs text-gray-500 mt-1">{design.category || "Custom Design"}</p>
                  <p className="text-xs text-gray-400 mt-2">
                    Saved: {new Date(design.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
