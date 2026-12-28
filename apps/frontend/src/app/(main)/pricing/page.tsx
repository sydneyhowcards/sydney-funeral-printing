import { ProductPage } from "@/components/ProductPage";
import { getProductPage } from "@/lib/server-catalogue";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const { type } = await searchParams;
  const productType = (Array.isArray(type) ? type[0] : type) || "booklets";
  const page = await getProductPage(productType);
  // The key gives each product its own fresh page, so no photo or popup carries over from the last one.
  return (
    <ProductPage
      key={productType}
      type={productType}
      initialProduct={page?.product ?? null}
      initialTemplates={page?.templates ?? null}
    />
  );
}
