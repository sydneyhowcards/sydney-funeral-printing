import { HomePage } from "@/components/HomePage";
import { getCategories } from "@/lib/server-catalogue";

export const dynamic = "force-dynamic";

export default async function Page() {
  return <HomePage initialCategories={await getCategories()} />;
}
