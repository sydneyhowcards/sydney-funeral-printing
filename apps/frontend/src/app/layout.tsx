import type { Metadata } from "next";
import { EditorProvider } from "@/context/EditorContext";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";
import { Toaster } from "react-hot-toast";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://sydneyfuneralprinting.com.au";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Sydney Funeral Printing — Order of Service Booklets, Cards & Bookmarks",
    template: "%s | Sydney Funeral Printing",
  },
  description:
    "Design and print funeral booklets, order of ceremony programs, folded and flat memorial cards, and laminated bookmarks in Sydney with same-day and express turnaround.",
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "Sydney Funeral Printing",
    title: "Sydney Funeral Printing — Memorial & Order of Service Printing",
    description:
      "Create personalised funeral booklets, memorial cards, and bookmarks online with compassionate support and local Sydney printing.",
    images: [{ url: "/logo.png", alt: "Sydney Funeral Printing" }],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased text-[#1C75BC]" suppressHydrationWarning>
        <AuthProvider>
          <EditorProvider>
            {children}
          </EditorProvider>
        </AuthProvider>
        <Toaster position="top-center" toastOptions={{ duration: 4000 }} />
      </body>
    </html>
  );
}
