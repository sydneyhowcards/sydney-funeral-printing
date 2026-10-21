"use client";
import { useParams } from "next/navigation";
import { TemplateLibrary } from "@/components/admin/TemplateLibrary";
export default function ProductTemplatesPage() {
  const { categoryId } = useParams<{ categoryId: string }>();
  return <TemplateLibrary key={categoryId} categoryId={categoryId} />;
}
