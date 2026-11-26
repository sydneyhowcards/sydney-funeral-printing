import { Navbar } from "@/components/navbar";
import { FloatingActions } from "@/components/FloatingActions";
import { ProfileCompletionModal } from "@/components/ProfileCompletionModal";
import { UnderDevelopmentBanner } from "@/components/UnderDevelopmentBanner";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <UnderDevelopmentBanner />
      <Navbar />
      <main className="min-h-screen">
        {children}
      </main>
      <FloatingActions />
      <ProfileCompletionModal />
    </>
  );
}
