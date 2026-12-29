/**
 * Extra pages that carry on the look of the inside spread instead of arriving blank.
 *
 * Pages 2 and 3 are the pattern: a new left-hand page copies page 2 and a new right-hand page
 * copies page 3, so a background running across the fold still lines up.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
const SPAN = "~span"; // links the two halves of a photo across the fold, see spread-images.ts

/** Copy one page's contents under new ids, keeping photos across the fold linked within `tag`. */
function copyContents(page: any, tag: string) {
  const renew = (item: any): any => {
    const copy = { ...item };
    if (typeof item.id === "string") {
      const linked = item.id.endsWith(SPAN);
      copy.id = `${linked ? item.id.slice(0, -SPAN.length) : item.id}-${tag}${linked ? SPAN : ""}`;
    }
    if (Array.isArray(item.objects)) copy.objects = item.objects.map(renew);
    return copy;
  };
  const source = JSON.parse(JSON.stringify({ elements: page?.elements || [], canvasData: page?.canvasData || null }));
  return {
    elements: source.elements.map(renew),
    canvasData: source.canvasData && { ...source.canvasData, objects: (source.canvasData.objects || []).map(renew) },
  };
}

/**
 * Contents for `count` pages inserted at position `at` (0 is the front cover). Designs without an
 * inside spread to copy get blank contents, as before.
 */
export function matchingContents(pages: any[], at: number, count: number, stamp: number | string = Date.now()) {
  const hasInside = pages.length >= 4;
  return Array.from({ length: count }, (_, i) => {
    if (!hasInside) return { elements: [] as any[], canvasData: null };
    const position = at + i;
    const source = pages[position % 2 === 1 ? 1 : 2];
    return { ...copyContents(source, `${stamp}-${Math.floor((position + 1) / 2)}`), backgroundColor: source.backgroundColor || "#ffffff" };
  });
}
