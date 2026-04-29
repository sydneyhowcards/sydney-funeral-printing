"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useEditor } from "@/context/EditorContext";

const InvitationEditor = dynamic(
  () => import("@/components/user-editor/InvitationEditor").then((mod) => mod.InvitationEditor),
  { ssr: false }
);

export default function EditorPage() {
  const { setCurrentStep } = useEditor();

  useEffect(() => {
    setCurrentStep(2);
  }, [setCurrentStep]);

  return (
    <div className="min-h-screen bg-gray-100">
      <InvitationEditor />
    </div>
  );
}
