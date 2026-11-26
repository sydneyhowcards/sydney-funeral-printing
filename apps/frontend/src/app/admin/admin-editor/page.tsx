"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { RequireAdminAuth } from "@/components/RequireAuth";

export default function LegacyAdminEditorRedirect() {
  return (
    <RequireAdminAuth>
      <RedirectToEditorV2 />
    </RequireAdminAuth>
  );
}

function RedirectToEditorV2() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/admin/admin-editor-v2");
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#E8F1F8] text-slate-600 text-sm font-semibold">
      Redirecting to Admin Editor...
    </div>
  );
}
