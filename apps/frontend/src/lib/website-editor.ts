export const NUDGE_PT = 0.5 * 72 / 25.4;
export function pageLabel(
  index: number,
  count: number,
  category?: string | { name?: string; id?: string; isBooklet?: boolean } | boolean
): string {
  const cat = typeof category === 'string'
    ? category
    : typeof category === 'object' && category !== null
      ? (category.name || category.id || '')
      : '';

  const isExplicitBooklet = category === true || /booklet/i.test(cat) || ['cat-001', 'cat-174'].includes(cat);
  const isFolded = /fold/i.test(cat) || ['cat-002', 'cat-916'].includes(cat);
  const isFlatOrBookmark = /flat|bookmark/i.test(cat) || ['cat-003', 'cat-004', 'cat-357', 'cat-375'].includes(cat);

  // 1. Flat Cards and Bookmarks only (2 pages: Front & Back)
  if (isFlatOrBookmark || (count === 2 && !isFolded && !isExplicitBooklet)) {
    if (index === 0) return 'Front';
    if (index === 1) return 'Back';
    return `Page ${index + 1}`;
  }

  // 2. Folded cards (Front Cover, Page 2, Page 3, Back Cover)
  if (isFolded) {
    if (index === 0) return 'Front Cover';
    if (index === count - 1) return 'Back Cover';
    return `Page ${index + 1}`;
  }

  // 3. Booklets and other multi-page products (Front Cover, Page 2... Back Cover)
  if (isExplicitBooklet || count > 2) {
    if (index === 0) return 'Front Cover';
    if (index === count - 1) return 'Back Cover';
    return `Page ${index + 1}`;
  }

  if (count === 1) return 'Front';
  return `Page ${index + 1}`;
}
/**
 * The pages seen together when the finished piece is held open, as indexes into `pages`.
 * Folded cards and booklets open to pages 2-3, 4-5 and so on; the covers, and every page of any
 * other product, are seen on their own. Display only: pages are still stored and printed singly.
 */
export function pagesInView(index: number, count: number, category?: string | boolean): number[] {
  const cat = typeof category === 'string' ? category : '';
  const opens = category === true || /booklet|fold/i.test(cat) || ['cat-001', 'cat-174', 'cat-002', 'cat-916'].includes(cat);
  if (!opens || index <= 0 || index >= count - 1) return [index];
  const left = index % 2 === 1 ? index : index - 1;
  return left + 1 < count - 1 ? [left, left + 1] : [left];
}
export function textPreviewColor(color: string) {
  return /^(#fff(?:fff)?|white|rgba?\(\s*255[ ,]+255[ ,]+255(?:[ ,/]+1)?\s*\))$/i.test(color.trim()) ? '#64748b' : color;
}
export function previewRatio(template: { canvasSize?: { width: number; height: number }; category?: string; categoryId?: string }) {
  const size = template.canvasSize;
  if (size && Number.isFinite(size.width) && Number.isFinite(size.height) && size.width > 0 && size.height > 0) return size.width / size.height;
  return template.categoryId === 'cat-004' || /bookmark/i.test(template.category || '') ? 50 / 210 : 148 / 210;
}
export function clampPanel(x: number, y: number, width: number, height: number, viewportWidth: number, viewportHeight: number) {
  return { x: Math.max(8, Math.min(x, Math.max(8, viewportWidth - width - 8))), y: Math.max(8, Math.min(y, Math.max(8, viewportHeight - Math.min(height, viewportHeight - 16) - 8))) };
}
