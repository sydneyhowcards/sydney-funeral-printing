import { TemplatesPage } from "@/components/TemplatesPage";
import { getCategories, getTemplates } from "@/lib/server-catalogue";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [categories, templates] = await Promise.all([getCategories(), getTemplates()]);
  return <TemplatesPage initialCategories={categories} initialTemplates={templates} />;
}
