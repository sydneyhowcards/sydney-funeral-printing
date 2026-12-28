import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Browse templates | Sydney Funeral Printing",
  description: "See every memorial card, booklet and bookmark design, ready to personalise with your own photos and words.",
};

export default function TemplatesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
