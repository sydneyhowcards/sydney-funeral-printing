export const NUDGE_PT = 0.5 * 72 / 25.4;
export function pageLabel(index: number, count: number, booklet: boolean) {
  return `Page ${index + 1}${booklet && index === 0 ? ' (Front Cover)' : booklet && index === count - 1 ? ' (Back Cover)' : ''}`;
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
