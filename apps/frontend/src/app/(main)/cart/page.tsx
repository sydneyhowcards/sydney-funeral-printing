"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCartItems, removeCartItem, updateCartItemQuantity } from "@/lib/cart-api";
import { clearAuthSession } from "@/lib/auth-token";
import { useAuth } from "@/context/AuthContext";
import { RequireCustomerAuth } from "@/components/RequireAuth";
import { buildLoginRedirectUrl, getCurrentBrowserUrl } from "@/lib/auth-redirect";
import { Loader2, Trash2, Plus, Minus, ArrowRight, Edit, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "react-hot-toast";
import NextImage from "next/image";
import { PdfPreviewModal } from "@/components/ui/PdfPreviewModal";
import { normalizeUploadUrl } from "@/lib/image-url";

export default function CartPage() {
  return (
    <RequireCustomerAuth>
      <CartContent />
    </RequireCustomerAuth>
  );
}

function CartContent() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const router = useRouter();
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewingPdf, setPreviewingPdf] = useState<{
    url: string;
    title: string;
    category?: string;
    pageCount?: number;
  } | null>(null);

  const fetchCart = async () => {
    try {
      setLoading(true);
      const data = await getCartItems();
      setCartItems(data || []);
      setSelectedIds((data || []).map((item: any) => item._id));
    } catch (e: any) {
      if (
        e?.message === "Session Expired" ||
        e?.message === "jwt expired" ||
        e?.message?.includes("not authorized")
      ) {
        toast.error("Session expired. Please log in again.");
        clearAuthSession("customer");
        router.replace(buildLoginRedirectUrl(getCurrentBrowserUrl()));
      } else {
        console.warn("Failed to load cart:", e.message);
        toast.error("Failed to load cart items");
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
        fetchCart();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [user, isAuthLoading, router]);

  const handleRemove = async (id: string) => {
    try {
      setUpdatingId(id);
      await removeCartItem(id);
      setCartItems((prev) => prev.filter((item) => item._id !== id));
      setSelectedIds((prev) => prev.filter((itemId) => itemId !== id));
      toast.success("Item removed from cart");
    } catch (e) {
      console.error(e);
      toast.error("Failed to remove item");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdateQuantity = async (id: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    try {
      setUpdatingId(id);

      const result = await updateCartItemQuantity(id, newQuantity);
      setCartItems((prev) =>
        prev.map((item) =>
          item._id === id
            ? { ...item, quantity: result.data.quantity, price: result.data.price }
            : item
        )
      );
      toast.success("Quantity updated");
    } catch (e) {
      console.error(e);
      toast.error("Failed to update quantity");
    } finally {
      setUpdatingId(null);
    }
  };

  if (isAuthLoading || !user || loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1C75BC]" />
      </div>
    );
  }

  const selectedItems = cartItems.filter((item) => selectedIds.includes(item._id));
  const subtotal = selectedItems.reduce(
    (acc, item) => acc + (item.price || 0) * item.quantity,
    0
  );

  return (
    <div className="container mx-auto px-4 py-12 max-w-5xl">
      <h1 className="text-3xl font-bold text-[#1C75BC] mb-8">Shopping Cart</h1>

      {cartItems.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl shadow-sm border border-gray-100">
          <p className="text-xl text-gray-500 mb-6">Your cart is empty.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-6">
            {cartItems.map((item) => {
              const isSelected = selectedIds.includes(item._id);
              const isPdf = item.designId?.isPdfUpload;

              return (
                <div
                  key={item._id}
                  className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col sm:flex-row gap-6 relative items-center"
                >
                  {/* Custom Checkbox */}
                  <div className="flex items-center justify-center pr-2">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {
                        setSelectedIds((prev) =>
                          isSelected
                            ? prev.filter((id) => id !== item._id)
                            : [...prev, item._id]
                        );
                      }}
                      className="w-5 h-5 text-[#1C75BC] border-gray-300 rounded focus:ring-[#1C75BC] cursor-pointer"
                    />
                  </div>

                  <div className="w-full sm:w-32 h-32 bg-gray-50 rounded-xl flex items-center justify-center overflow-hidden border border-gray-100 relative">
                    {item.designId?.thumbnailUrl ? (
                      <NextImage
                        src={normalizeUploadUrl(item.designId.thumbnailUrl)}
                        alt="Design preview"
                        width={128}
                        height={128}
                        className="object-contain w-full h-full p-1"
                      />
                    ) : (
                      <span className="text-gray-400 text-sm">No Preview</span>
                    )}
                  </div>

                  <div className="flex-1 flex flex-col w-full">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold text-gray-800">
                            {item.designId?.title || "Custom Design"}
                          </h3>
                          {isPdf && (
                            <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-red-100 text-red-700 rounded-md shrink-0">
                              PDF Artwork
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 mt-0.5">
                          {item.designId?.category || "Unknown Category"}
                          {item.designId?.pages?.length || item.designId?.pageCount
                            ? ` - ${item.designId?.pages?.length || item.designId?.pageCount} Pages`
                            : ""}
                          {isPdf && " • (Includes $30 PDF setup fee)"}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        {isPdf ? (
                          <button
                            onClick={() =>
                              setPreviewingPdf({
                                url: item.designId?.pdfUrl,
                                title: item.designId?.title,
                                category: item.designId?.category,
                                pageCount:
                                  item.designId?.pageCount || item.designId?.pages?.length,
                              })
                            }
                            className="text-[#1C75BC] hover:text-[#165a8f] hover:bg-blue-50 transition-colors p-2 rounded-lg"
                            title="Preview PDF Artwork"
                          >
                            <Eye className="w-5 h-5" />
                          </button>
                        ) : (
                          <button
                            onClick={() =>
                              router.push(`/editor?userDesignId=${item.designId?._id}`)
                            }
                            className="text-gray-400 hover:text-blue-500 transition-colors p-2 rounded-lg"
                            title="Edit Design"
                          >
                            <Edit className="w-5 h-5" />
                          </button>
                        )}

                        <button
                          onClick={() => handleRemove(item._id)}
                          disabled={updatingId === item._id}
                          className="text-gray-400 hover:text-red-500 transition-colors p-2 rounded-lg"
                          title="Remove Item"
                        >
                          {updatingId === item._id ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : (
                            <Trash2 className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="mt-auto flex items-center justify-between pt-4 border-t border-gray-100">
                      <div className="flex items-center gap-3 bg-gray-50 rounded-lg p-1 border border-gray-200">
                        <button
                          onClick={() => {
                            const VALID_QUANTITIES = [50, 100, 200, 500, 1000];
                            const next = [...VALID_QUANTITIES]
                              .reverse()
                              .find((q) => q < item.quantity);
                            if (next) handleUpdateQuantity(item._id, next);
                          }}
                          disabled={item.quantity <= 50 || updatingId === item._id}
                          className="p-1 text-gray-500 hover:text-gray-800 disabled:opacity-50"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-8 text-center font-medium">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => {
                            const VALID_QUANTITIES = [50, 100, 200, 500, 1000];
                            const next = VALID_QUANTITIES.find((q) => q > item.quantity);
                            if (next) handleUpdateQuantity(item._id, next);
                          }}
                          disabled={item.quantity >= 1000 || updatingId === item._id}
                          className="p-1 text-gray-500 hover:text-gray-800 disabled:opacity-50"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="text-lg font-bold text-[#1C75BC]">
                        ${((item.price || 0) * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="md:col-span-1">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sticky top-6">
              <h3 className="text-xl font-bold text-gray-800 mb-6">Order Summary</h3>

              <div className="space-y-4 mb-6">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal ({selectedItems.length} selected items)</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Delivery</span>
                  <span className="text-xs text-slate-500 font-medium">Free Pick-up or $20 Post</span>
                </div>
              </div>

              <div className="border-t border-gray-100 pt-4 mb-8">
                <div className="flex justify-between font-bold text-lg">
                  <span>Estimated Total</span>
                  <span className="text-[#1C75BC]">${subtotal.toFixed(2)}</span>
                </div>
              </div>

              <Button
                onClick={() =>
                  router.push(`/checkout?items=${selectedIds.join(",")}`)
                }
                disabled={selectedIds.length === 0}
                className="w-full bg-[#1C75BC] hover:bg-[#15609c] text-white py-6 text-lg rounded-xl flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Proceed to Checkout
                <ArrowRight className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* PDF Artwork Preview Modal */}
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
