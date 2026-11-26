"use client";

import React, { useEffect, useState } from "react";
import { getUserDesigns, deleteUserDesign, duplicateUserDesign } from "@/lib/user-designs-api";
import { addToCart, getCartItems } from "@/lib/cart-api";
import { useAuth } from "@/context/AuthContext";
import { RequireCustomerAuth } from "@/components/RequireAuth";
import { buildLoginRedirectUrl, getCurrentBrowserUrl } from "@/lib/auth-redirect";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, ShoppingCart, LayoutTemplate, Edit, Copy, CheckCircle, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "react-hot-toast";
import NextImage from "next/image";
import { fetchCategories, fetchSingleCategory } from "@/lib/categories-store";
import { clearAuthSession } from "@/lib/auth-token";
import { PdfPreviewModal } from "@/components/ui/PdfPreviewModal";
import { normalizeUploadUrl } from "@/lib/image-url";

export default function MyDesignsPage() {
  return (
    <RequireCustomerAuth>
      <MyDesignsContent />
    </RequireCustomerAuth>
  );
}

function MyDesignsContent() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const router = useRouter();
  const [designs, setDesigns] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [cartDesignIds, setCartDesignIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [previewingPdf, setPreviewingPdf] = useState<{
    url: string;
    title: string;
    category?: string;
    pageCount?: number;
  } | null>(null);

  const loadCategories = async () => {
    try {
      const data = await fetchCategories();
      setCategories(data || []);
    } catch (e) {
      console.warn("Failed to load categories:", e);
    }
  };

  const loadCart = async () => {
    try {
      const items = await getCartItems();
      if (items && Array.isArray(items)) {
        const ids = new Set<string>();
        items.forEach((item: any) => {
          if (item.designId) ids.add(item.designId._id || item.designId);
        });
        setCartDesignIds(ids);
      }
    } catch (e) {
      console.warn("Failed to load cart:", e);
    }
  };

  const fetchDesigns = async () => {
    try {
      setLoading(true);
      const data = await getUserDesigns();
      setDesigns(data || []);
    } catch (e: any) {
      if (e?.message === "Session Expired" || e?.message === "jwt expired" || e?.message?.includes("not authorized")) {
        toast.error("Session expired. Please log in again.");
        clearAuthSession("customer");
        router.replace(buildLoginRedirectUrl(getCurrentBrowserUrl()));
      } else {
        console.warn("Failed to load your designs:", e.message);
        toast.error("Failed to load your designs.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace(buildLoginRedirectUrl(getCurrentBrowserUrl()));
      return;
    }
    if (user) {
      const timer = setTimeout(() => {
        Promise.all([fetchDesigns(), loadCategories(), loadCart()]);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [user, isAuthLoading, router]);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this design?")) return;
    try {
      await deleteUserDesign(id);
      setDesigns((prev) => prev.filter((d) => d._id !== id));
      toast.success("Design deleted.");
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Failed to delete design.");
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const duplicatedDesign = await duplicateUserDesign(id);
      setDesigns((prev) => [duplicatedDesign, ...prev]);
      toast.success("Design duplicated successfully.");
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Failed to duplicate design.");
    }
  };

  const handleAddToCart = async (design: any) => {
    try {
      let price = 0;
      const qty = 100;

      const matchedCat =
        categories.find((c) => c.id === design.categoryId) ||
        categories.find((c) => c.name === design.category);
      const liveCat =
        design.categoryId && (!matchedCat?.pricing || typeof matchedCat.pricing !== "object")
          ? (await fetchSingleCategory(design.categoryId)) || matchedCat
          : matchedCat;

      let pricingObj: any =
        liveCat?.pricing && typeof liveCat.pricing === "object"
          ? (liveCat.pricing as any).prices
          : undefined;
      let isBooklet =
        design.categoryId === "cat-001" ||
        design.categoryId === "cat-174" ||
        (liveCat?.name || design.category || "").toLowerCase().includes("booklet");

      if (!pricingObj || Object.keys(pricingObj).length === 0) {
        const { categoriesData } = await import("@/lib/categoriesData");
        const catData =
          categoriesData.find((c) => c.id === design.categoryId) ||
          categoriesData.find((c) => c.name === design.category) ||
          (isBooklet
            ? categoriesData.find((c) => c.id === "cat-001")
            : (design.category || "").toLowerCase().includes("folded") || design.categoryId === "cat-916"
              ? categoriesData.find((c) => c.id === "cat-002")
              : (design.category || "").toLowerCase().includes("bookmark") || design.categoryId === "cat-375"
                ? categoriesData.find((c) => c.id === "cat-004")
                : categoriesData.find((c) => c.id === "cat-003"));
        pricingObj = catData?.pricing?.prices;
        if (catData?.id === "cat-001") isBooklet = true;
      }

      if (pricingObj) {
        const pagesStr = String(design.pageCount || design.pages?.length || 4);
        const qtyStr = String(qty);
        if (isBooklet) {
          const byPage = pricingObj[pagesStr];
          const byQty = pricingObj[qtyStr];
          if (byPage && typeof byPage === "object") {
            price = Number(byPage[qtyStr]) || 0;
          } else if (byQty && typeof byQty === "object") {
            price = Number(byQty[pagesStr]) || 0;
          }
        } else {
          price = Number(pricingObj[qtyStr]) || 0;
        }
      }

      if (design.isPdfUpload) {
        price += 30; // $30 AUD flat fee for PDF uploads
      }

      const unitPrice = qty > 0 ? price / qty : price;

      await addToCart({
        designId: design._id,
        quantity: qty,
        price: unitPrice,
      });
      toast.success("Added to cart!");
      router.push("/cart");
    } catch (e) {
      console.error(e);
      toast.error("Failed to add to cart.");
    }
  };

  if (isAuthLoading || !user || loading) {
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
              You haven&apos;t saved any designs. Start creating a design from our templates to see it here!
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
                  {design.isOrdered && (
                    <div className="absolute top-3 left-3 bg-purple-500 text-white text-xs font-bold px-2 py-1 rounded-md shadow-sm z-10 flex items-center">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Ordered
                    </div>
                  )}
                  {design.isPdfUpload && !design.isOrdered && (
                    <div className="absolute top-3 left-3 bg-red-600 text-white text-[10px] font-black uppercase px-2 py-1 rounded-md shadow-sm z-10">
                      PDF Artwork
                    </div>
                  )}
                  {cartDesignIds.has(design._id) && !design.isOrdered && (
                    <div className="absolute top-3 right-3 bg-green-500 text-white text-xs font-bold px-2 py-1 rounded-md shadow-sm z-10 flex items-center">
                      <ShoppingCart className="w-3 h-3 mr-1" />
                      In Cart
                    </div>
                  )}
                  {design.thumbnailUrl ? (
                    <NextImage 
                      src={normalizeUploadUrl(design.thumbnailUrl)} 
                      alt={design.title} 
                      fill 
                      className="object-contain p-4"
                    />
                  ) : (
                    <LayoutTemplate className="w-12 h-12 text-gray-300" />
                  )}
                  
                  {/* Hover Overlay Actions */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                    {design.isOrdered ? (
                      <Button
                        size="sm"
                        onClick={() => handleDuplicate(design._id)}
                        className="bg-white hover:bg-gray-100 text-gray-800"
                      >
                        <Copy className="w-4 h-4 mr-2" />
                        Duplicate
                      </Button>
                    ) : (
                      <>
                        <Button 
                          size="sm"
                          onClick={() => handleAddToCart(design)}
                          className="bg-[#1C75BC] hover:bg-[#15609c] text-white"
                        >
                          <ShoppingCart className="w-4 h-4 mr-2" />
                          Order
                        </Button>
                        {design.isPdfUpload ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              setPreviewingPdf({
                                url: design.pdfUrl,
                                title: design.title,
                                category: design.category,
                                pageCount: design.pageCount || design.pages?.length,
                              })
                            }
                            title="Preview PDF Artwork"
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => router.push(`/editor?userDesignId=${design._id}`)}
                            title="Edit Design"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                        )}
                        <Button 
                          size="sm"
                          variant="secondary"
                          onClick={() => handleDuplicate(design._id)}
                          title="Duplicate"
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Button 
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDelete(design._id)}
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </>
                    )}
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

      {/* PDF Preview Modal */}
      <PdfPreviewModal
        isOpen={!!previewingPdf}
        onClose={() => setPreviewingPdf(null)}
        pdfUrl={previewingPdf?.url}
        title={previewingPdf?.title}
        category={previewingPdf?.category}
        pageCount={previewingPdf?.pageCount}
      />
    </div>
  );
}
