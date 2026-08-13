"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCartItems, removeCartItem } from "@/lib/cart-api";
import { useAuth } from "@/context/AuthContext";
import { Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "react-hot-toast";
import NextImage from "next/image";
import { addOrder } from "@/lib/orders-store";

export default function CheckoutPage() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const router = useRouter();
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  // Form state
  const [firstName, setFirstName] = useState(user?.name?.split(' ')[0] || "");
  const [lastName, setLastName] = useState(user?.name?.split(' ').slice(1).join(' ') || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.push("/login?redirect=/checkout");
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
      if (data && data.length > 0) {
        setCartItems(data);
      } else {
        toast.error("Your cart is empty");
        router.push("/cart");
      }
    } catch (e) {
      console.error(e);
      toast.error("Failed to load cart");
    } finally {
      setLoading(false);
    }
  };

  const handleCheckout = async () => {
    if (!firstName || !lastName || !email || !phone || !address) {
      toast.error("Please fill in all contact and shipping details.");
      return;
    }
    
    setSubmitting(true);
    try {
      // Process orders for each cart item
      for (const item of cartItems) {
        addOrder({
          customerName: `${firstName} ${lastName}`,
          email,
          phone,
          category: item.designId?.category || "Custom Design",
          qty: item.quantity,
          price: `$${((item.price || 0) * item.quantity).toFixed(2)}`,
          status: "Pending",
          designData: item.designId?.pages || [],
        });
        
        // Remove from cart
        await removeCartItem(item._id);
      }
      
      setSuccess(true);
      toast.success("Order placed successfully!");
    } catch (error) {
      console.error(error);
      toast.error("Failed to place order.");
    } finally {
      setSubmitting(false);
    }
  };

  if (isAuthLoading || loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1C75BC]" />
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-[#E8F1F8] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Check className="w-10 h-10 text-green-500" />
          </div>
          <h2 className="text-3xl font-black text-slate-800 mb-4">Order Confirmed!</h2>
          <p className="text-slate-600 mb-8">
            Thank you for your purchase. We have received your order and will begin processing it shortly.
          </p>
          <Button
            onClick={() => router.push("/")}
            className="w-full bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold h-14 rounded-xl text-lg"
          >
            Return to Home
          </Button>
        </div>
      </div>
    );
  }

  const subtotal = cartItems.reduce((acc, item) => acc + (item.price || 0) * item.quantity, 0);

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        <h1 className="text-3xl font-bold text-[#1C75BC] mb-8">Checkout</h1>
        
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Checkout Form */}
          <div className="flex-1 space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <h3 className="text-xl font-bold text-gray-800 mb-6">Contact & Shipping Information</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700">First Name</label>
                  <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First Name" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700">Last Name</label>
                  <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last Name" />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <label className="text-sm font-bold text-gray-700">Email Address</label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <label className="text-sm font-bold text-gray-700">Phone Number</label>
                  <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone Number" />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <label className="text-sm font-bold text-gray-700">Shipping Address</label>
                  <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Full shipping address" />
                </div>
              </div>
            </div>
            
            <Button
              onClick={handleCheckout}
              disabled={submitting}
              className="w-full bg-[#1C75BC] hover:bg-[#15609c] text-white font-bold h-14 rounded-xl text-lg shadow-lg hover:shadow-xl transition-all"
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" /> Processing...
                </span>
              ) : (
                `Complete Purchase ($${subtotal.toFixed(2)})`
              )}
            </Button>
          </div>

          {/* Order Summary */}
          <div className="lg:w-96">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 sticky top-6">
              <h3 className="text-xl font-bold text-gray-800 mb-6">Order Summary</h3>
              <div className="space-y-4 mb-6 max-h-[400px] overflow-y-auto pr-2">
                {cartItems.map((item) => (
                  <div key={item._id} className="flex gap-4 border-b border-gray-100 pb-4 last:border-0">
                    <div className="w-16 h-16 bg-gray-50 rounded-lg flex-shrink-0 flex items-center justify-center overflow-hidden">
                      {item.designId?.thumbnailUrl ? (
                        <NextImage src={item.designId.thumbnailUrl} alt="Design" width={64} height={64} className="object-contain" />
                      ) : (
                        <span className="text-[10px] text-gray-400">No Image</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-sm text-gray-800 line-clamp-1">{item.designId?.title}</p>
                      <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                      <p className="text-sm font-bold text-[#1C75BC] mt-1">${((item.price || 0) * item.quantity).toFixed(2)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-gray-100 pt-4 space-y-2">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-lg text-gray-800 pt-2 border-t border-gray-100 mt-2">
                  <span>Total</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
