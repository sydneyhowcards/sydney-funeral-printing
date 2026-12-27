import { useEffect, useState } from "react";
import { fetchSingleCategory } from "@/lib/categories-store";

const DEFAULT_QUANTITIES = ["50", "100", "200", "500", "1000"];

export type PriceTable = Record<string, unknown>;

/** Total price for a quantity (and page count, for booklets) from an admin price table. Null when there is no price. */
export function lookupPrice(prices: PriceTable | undefined, qty: string, pages: number): number | null {
  if (!prices || !qty) return null;
  const byPages = prices[String(pages)];
  const byQty = prices[qty];
  const value =
    byPages && typeof byPages === "object"
      ? (byPages as PriceTable)[qty]
      : byQty && typeof byQty === "object"
        ? (byQty as PriceTable)[String(pages)]
        : byQty;
  const price = Number(value);
  return Number.isFinite(price) && price > 0 ? price : null;
}

/** The lowest price for the smallest quantity sold, for "From $95 for 50". */
export function startingPrice(prices: PriceTable | undefined, quantities: string[] = DEFAULT_QUANTITIES) {
  if (!prices) return null;
  const nested = Object.values(prices).filter((value) => value && typeof value === "object") as PriceTable[];
  // Booklet tables are also split by number of pages, so try every page count in the table.
  const pageCounts = nested.length ? [...Object.keys(prices), ...nested.flatMap(Object.keys)].map(Number) : [0];
  for (const quantity of [...quantities].sort((a, b) => Number(a) - Number(b))) {
    const found = pageCounts.map((pages) => lookupPrice(prices, quantity, pages)).filter((price) => price !== null);
    if (found.length) return { quantity, price: Math.min(...found) };
  }
  return null;
}

/** Quantities and prices for a product, as set in Admin. */
export function useProductPrice(categoryId: string | undefined, pages: number, enabled = true) {
  const [data, setData] = useState<{ id: string; quantities: string[]; prices: PriceTable } | null>(null);

  useEffect(() => {
    if (!enabled || !categoryId) return;
    let active = true;
    fetchSingleCategory(categoryId).then((category) => {
      if (!active || !category) return;
      const values = category.fields?.find((f) => f.key === "quantity" || f.key === "qty")?.values;
      const pricing = category.pricing as { prices?: PriceTable } | undefined;
      setData({
        id: categoryId,
        quantities: values?.length ? values.map(String) : DEFAULT_QUANTITIES,
        prices: pricing && typeof pricing === "object" ? pricing.prices || {} : {},
      });
    });
    return () => {
      active = false;
    };
  }, [categoryId, enabled]);

  const current = data && data.id === categoryId ? data : null;
  return {
    quantities: current?.quantities ?? DEFAULT_QUANTITIES,
    priceFor: (qty: string) => lookupPrice(current?.prices, qty, pages),
  };
}
