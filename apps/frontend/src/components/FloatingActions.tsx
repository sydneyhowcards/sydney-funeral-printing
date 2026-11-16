"use client";

import React, { useState, useEffect } from 'react';
import { ShoppingCart, LayoutTemplate, X, Loader2, User, Mail } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { getCartItems } from '@/lib/cart-api';

export function FloatingActions() {
  const { user } = useAuth();
  const router = useRouter();
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    if (user) {
      // Very simple poll for now, ideally would use a React context for global cart state
      const fetchCart = async () => {
        try {
          const items = await getCartItems();
          setCartCount(items?.length || 0);
        } catch (e) {
          // ignore
        }
      };
      fetchCart();
      const interval = setInterval(fetchCart, 5000);
      return () => clearInterval(interval);
    }
  }, [user]);

  if (!user) return null;

  return (
    <div className="fixed bottom-6 right-6 flex flex-col gap-4 z-50">
      {/* Support Email Button */}
      <a
        href="mailto:support@sydneyfuneralprinting.com.au"
        className="group relative bg-white border-2 border-[#1C75BC] text-[#1C75BC] p-4 rounded-full shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all flex items-center justify-center"
        aria-label="Email Support"
      >
        <Mail className="w-6 h-6" />
        <span className="absolute right-full mr-4 bg-gray-800 text-white text-xs px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          Contact Support (support@sydneyfuneralprinting.com.au)
        </span>
      </a>

      {/* Saved Designs Button */}
      <button
        onClick={() => {
          router.push(user && ['ADMIN', 'SUPER_ADMIN', 'EDITOR'].includes(user.role) ? '/admin/add-design' : '/my-designs');
        }}
        className="group relative bg-white border-2 border-[#1C75BC] text-[#1C75BC] p-4 rounded-full shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all flex items-center justify-center"
      >
        <LayoutTemplate className="w-6 h-6" />
        <span className="absolute right-full mr-4 bg-gray-800 text-white text-xs px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          {user && ['ADMIN', 'SUPER_ADMIN', 'EDITOR'].includes(user.role) ? 'Templates' : 'My Saved Designs'}
        </span>
      </button>

      {/* Profile Button */}
      <button
        onClick={() => router.push('/profile')}
        className="group relative bg-white border-2 border-[#1C75BC] text-[#1C75BC] p-4 rounded-full shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all flex items-center justify-center"
      >
        <User className="w-6 h-6" />
        <span className="absolute right-full mr-4 bg-gray-800 text-white text-xs px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          My Profile
        </span>
      </button>

      {/* Cart Button */}
      <button
        onClick={() => router.push('/cart')}
        className="group relative bg-[#1C75BC] text-white p-4 rounded-full shadow-lg hover:shadow-xl hover:bg-[#15609c] hover:-translate-y-1 transition-all flex items-center justify-center"
      >
        <ShoppingCart className="w-6 h-6" />
        {cartCount > 0 && (
          <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center border-2 border-white">
            {cartCount}
          </span>
        )}
        <span className="absolute right-full mr-4 bg-gray-800 text-white text-xs px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          My Cart
        </span>
      </button>
    </div>
  );
}
