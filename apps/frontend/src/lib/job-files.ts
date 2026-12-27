export interface JobItem {
  category?: string;
  quantity: number;
  pageCount?: number;
}

/** Short product codes used in print file names. */
export function productCode({ category = "", pageCount }: Pick<JobItem, "category" | "pageCount">): string {
  if (/bookmark/i.test(category)) return "BM";
  if (/booklet/i.test(category)) return pageCount ? `B${pageCount}P` : "B";
  if (/fold/i.test(category)) return "FC";
  if (/card/i.test(category)) return "C";
  return category.replace(/[^a-z0-9]+/gi, "").toUpperCase() || "ART";
}

/** One file name per item, such as SFP1001-BM-200. Matching items in a job end in -A, -B and so on. */
export function printFileNames(jobNumber: string, items: JobItem[]): string[] {
  const names = items.map((item) => `${jobNumber}-${productCode(item)}-${item.quantity}`);
  return names.map((name, index) => {
    if (names.filter((other) => other === name).length === 1) return name;
    const position = names.slice(0, index).filter((other) => other === name).length;
    return `${name}-${String.fromCharCode(65 + position)}`;
  });
}

/** Highest job number first; anything without one goes last, newest first. */
export function byJobNumber(a: { orderNumber: string; createdAt: string }, b: { orderNumber: string; createdAt: string }): number {
  const number = (order: { orderNumber: string }) => Number(/^SFP(\d+)$/.exec(order.orderNumber)?.[1] ?? 0);
  return number(b) - number(a) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}
