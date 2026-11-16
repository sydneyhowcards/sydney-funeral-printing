import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { FloatingActions } from "@/components/FloatingActions";
import { ProfileCompletionModal } from "@/components/ProfileCompletionModal";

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
      <Footer />
      <FloatingActions />
      <ProfileCompletionModal />
    </>
  );
}
