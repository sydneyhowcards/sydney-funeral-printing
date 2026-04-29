import { EditorProvider } from "@/context/EditorContext";
import "./globals.css";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased text-[#1C75BC]">
        <EditorProvider>
          {children}
        </EditorProvider>
      </body>
    </html>
  );
}
