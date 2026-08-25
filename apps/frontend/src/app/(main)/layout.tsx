import { Navbar } from "@/components/navbar";
import { FloatingActions } from "@/components/FloatingActions";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar />
      <main className="min-h-screen">
        {children}
      </main>
      <FloatingActions />
    </>
  );
}
