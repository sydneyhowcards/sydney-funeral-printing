import { Navbar } from "@/components/navbar";
import { FloatingActions } from "@/components/FloatingActions";
import { ProfileCompletionModal } from "@/components/ProfileCompletionModal";
import { UnderDevelopmentBanner } from "@/components/UnderDevelopmentBanner";
import { PostageNoticeOnVisit } from "@/components/PostageNoticeOnVisit";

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
      <PostageNoticeOnVisit />
    </>
  );
}
