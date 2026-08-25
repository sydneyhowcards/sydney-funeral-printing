"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCartItems, removeCartItem, updateCartItemQuantity, CartItemPayload } from "@/lib/cart-api";
import { useAuth } from "@/context/AuthContext";
import { Loader2, Trash2, Plus, Minus, ArrowRight, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "react-hot-toast";
import NextImage from "next/image";
import { categoriesData } from "@/lib/categoriesData";

export default function CartPage() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const router = useRouter();
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.push("/login?redirect=/cart");
      return;
    }
    
    if (user) {
      fetchCart();
    }
  }, [user, isAuthLoading, router]);

  const fetchCart = async () => {
    try {
      setLoading(true);
      const data = await getCartItems();
      setCartItems(data || []);
      setSelectedIds((data || []).map((item: any) => item._id));
    } catch (e: any) {
      if (e?.message === "Session Expired" || e?.message === "jwt expired" || e?.message?.includes("not authorized")) {
        toast.error("Session expired. Please log in again.");
        localStorage.removeItem("sfp-access-token");
        router.push("/login?redirect=/cart");
      } else {
        console.warn("Failed to load cart:", e.message);
        toast.error("Failed to load cart items");
      }
    } finally {
      setLoading(false);
    }
  };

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
      
      let newUnitPrice: number | undefined = undefined;
      const item = cartItems.find(i => i._id === id);
      
      if (item && item.designId && item.designId.categoryId) {
        const catId = item.designId.categoryId;
        let catData = categoriesData.find(c => c.id === catId);
        if (!catData && catId === "cat-174") {
           catData = categoriesData.find(c => c.id === "cat-001");
        }
        
        if (catData && catData.pricing) {
           let totalPrice = 0;
           const qtyStr = String(newQuantity);
           if (catData.pricing.type === "table" && catData.pricing.prices) {
              const pagesCount = item.designId.pages?.length || item.designId.pageCount || 4;
              if (catData.id === "cat-001" || catId === "cat-174" || (catData as any).slug === "booklets") {
                 const pagePrices = (catData.pricing.prices as any)[String(pagesCount)];
                 if (pagePrices) totalPrice = pagePrices[qtyStr] || 0;
              } else {
                 totalPrice = (catData.pricing.prices as any)[qtyStr] || 0;
              }
           } else if ((catData.pricing as any).type === "fixed") {
              totalPrice = (catData.pricing as any)[qtyStr] || 0;
           }
           
           if (totalPrice > 0) {
              newUnitPrice = totalPrice / newQuantity;
           }
        }
      }

      await updateCartItemQuantity(id, newQuantity, newUnitPrice);
      setCartItems((prev) => 
        prev.map((i) => i._id === id ? { ...i, quantity: newQuantity, price: newUnitPrice !== undefined ? newUnitPrice : i.price } : i)
      );
      toast.success("Quantity updated");
    } catch (e) {
      console.error(e);
      toast.error("Failed to update quantity");
    } finally {
      setUpdatingId(null);
    }
  };

  if (isAuthLoading || loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1C75BC]" />
      </div>
    );
  }

  const selectedItems = cartItems.filter((item) => selectedIds.includes(item._id));
  const subtotal = selectedItems.reduce((acc, item) => acc + (item.price || 0) * item.quantity, 0);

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
              return (
                <div key={item._id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col sm:flex-row gap-6 relative items-center">
                  {/* Custom Checkbox */}
                  <div className="flex items-center justify-center pr-2">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {
                        setSelectedIds((prev) =>
                          isSelected ? prev.filter((id) => id !== item._id) : [...prev, item._id]
                        );
                      }}
                      className="w-5 h-5 text-[#1C75BC] border-gray-300 rounded focus:ring-[#1C75BC] cursor-pointer"
                    />
                  </div>
                  
                  <div className="w-full sm:w-32 h-32 bg-gray-50 rounded-xl flex items-center justify-center overflow-hidden border border-gray-100">
                  {item.designId?.thumbnailUrl ? (
                    <NextImage 
                      src={item.designId.thumbnailUrl} 
                      alt="Design preview" 
                      width={128} 
                      height={128}
                      className="object-contain w-full h-full"
                    />
                  ) : (
                    <span className="text-gray-400 text-sm">No Preview</span>
                  )}
                </div>
                
                <div className="flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h3 className="text-lg font-bold text-gray-800">
                        {item.designId?.title || "Custom Design"}
                      </h3>
                      <p className="text-sm text-gray-500">
                        {item.designId?.category || "Unknown Category"}
                        {(item.designId?.pages?.length || item.designId?.pageCount) ? ` - ${item.designId?.pages?.length || item.designId?.pageCount} Pages` : ""}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => router.push(`/editor?userDesignId=${item.designId?._id}`)}
                        className="text-gray-400 hover:text-blue-500 transition-colors p-2"
                        title="Edit Design"
                      >
                        <Edit className="w-5 h-5" />
                      </button>
                      <button 
                        onClick={() => handleRemove(item._id)}
                        disabled={updatingId === item._id}
                        className="text-gray-400 hover:text-red-500 transition-colors p-2 -mr-2"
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
                          const next = [...VALID_QUANTITIES].reverse().find(q => q < item.quantity);
                          if (next) handleUpdateQuantity(item._id, next);
                        }}
                        disabled={item.quantity <= 50 || updatingId === item._id}
                        className="p-1 text-gray-500 hover:text-gray-800 disabled:opacity-50"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-8 text-center font-medium">{item.quantity}</span>
                      <button 
                        onClick={() => {
                          const VALID_QUANTITIES = [50, 100, 200, 500, 1000];
                          const next = VALID_QUANTITIES.find(q => q > item.quantity);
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
                  <span>Shipping</span>
                  <span>Calculated at checkout</span>
                </div>
              </div>
              
              <div className="border-t border-gray-100 pt-4 mb-8">
                <div className="flex justify-between font-bold text-lg">
                  <span>Estimated Total</span>
                  <span className="text-[#1C75BC]">${subtotal.toFixed(2)}</span>
                </div>
              </div>
              
              <Button 
                onClick={() => router.push(`/checkout?items=${selectedIds.join(",")}`)}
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
    </div>
  );
}
