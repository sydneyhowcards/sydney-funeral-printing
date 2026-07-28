import { EditorProvider } from "@/context/EditorContext";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";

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
      </body>
    </html>
  );
}
