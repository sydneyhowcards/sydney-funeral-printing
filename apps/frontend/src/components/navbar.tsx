"use client";

import Image from "next/image";
import Link from "next/link";
import { Mail } from "lucide-react";

export function Navbar() {
  return (
    <header className="w-full">
      <div className="bg-[#1C75BC] text-white text-xs py-2 px-4 shadow-sm">
        <div className="container mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
          <span className="font-medium tracking-wide text-white/90 text-center sm:text-left">
            Compassionate & High-Quality Funeral Printing Services
          </span>
          <a
            href="mailto:support@sydneyfuneralprinting.com.au"
            className="flex items-center gap-1.5 text-white font-semibold hover:underline transition-all"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Need Help? support@sydneyfuneralprinting.com.au</span>
          </a>
        </div>
      </div>
      <nav className="w-full bg-[#E8F1F8] py-2">
        <div className="container mx-auto px-4 md:px-0">
          <div className="flex justify-center">
            <Link
              href="/"
              className="flex flex-col md:flex-row items-center gap-3 font-semibold text-center md:text-left"
            >
              <div>
                <Image
                  width={173}
                  height={145}
                  src="/logo.png"
                  alt="Logo"
                  className="w-32 md:w-[173px] h-auto object-contain"
                />
              </div>
              <div>
                <span className="text-[#1C75BC] flex flex-col md:flex-row md:space-x-3 items-center md:items-start gotham-black text-4xl md:text-7xl font-normal leading-tight md:leading-normal">
                  <div>Sydney</div>
                  <div>Funeral</div>
                  <div className="font-black">Printing</div>
                </span>
              </div>
            </Link>
          </div>
        </div>
      </nav>
    </header>
  );
}
