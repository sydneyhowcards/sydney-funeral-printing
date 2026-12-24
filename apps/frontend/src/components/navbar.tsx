"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Pages that start with their own title instead of the site logo. */
const PAGES_WITHOUT_LOGO = ["/artwork-specifications"];

export function Navbar() {
  const pathname = usePathname();
  if (pathname && PAGES_WITHOUT_LOGO.includes(pathname)) return null;

  return (
    <header className="w-full">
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
