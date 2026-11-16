"use client";

import Link from "next/link";
import { Mail } from "lucide-react";

export function Footer() {
  return (
    <footer className="w-full bg-slate-900 text-slate-300 py-12 mt-20 border-t border-slate-800">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <span className="text-xl font-black text-white tracking-wide">
              Sydney Funeral Printing
            </span>
            <p className="text-sm text-slate-400 mt-2 leading-relaxed">
              Professional, prompt and compassionate funeral stationery, orders of service booklets, folded cards, and memorial printing across Australia.
            </p>
          </div>

          <div>
            <h4 className="text-sm uppercase tracking-wider text-slate-400 font-bold mb-3">
              Quick Links
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/" className="hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/instant-quote" className="hover:text-white transition-colors">
                  Pricing & Instant Quote
                </Link>
              </li>
              <li>
                <Link href="/using-ai-artwork-specifications" className="hover:text-white transition-colors">
                  AI & Artwork Specifications
                </Link>
              </li>
              <li>
                <Link href="/cart" className="hover:text-white transition-colors">
                  My Cart
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm uppercase tracking-wider text-slate-400 font-bold mb-3">
              Contact & Support
            </h4>
            <p className="text-xs text-slate-400 mb-2">
              Have questions or need assistance with your design or order? Click below to email our support team directly:
            </p>
            <a
              href="mailto:support@sydneyfuneralprinting.com.au"
              className="inline-flex items-center gap-2 bg-[#1C75BC] hover:bg-[#15609c] text-white px-4 py-2.5 rounded-xl font-semibold text-sm transition-all shadow-md shadow-blue-900/30 mb-3"
            >
              <Mail className="w-4 h-4" />
              support@sydneyfuneralprinting.com.au
            </a>
            <div className="text-xs text-slate-400 mt-2">
              Order Inquiries:{" "}
              <a
                href="mailto:order@sydneyfuneralprinting.com.au"
                className="text-slate-300 hover:text-white underline underline-offset-2"
              >
                order@sydneyfuneralprinting.com.au
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Sydney Funeral Printing. All rights reserved.</p>
          <p>Supporting families with care, dignity, and excellence.</p>
        </div>
      </div>
    </footer>
  );
}
