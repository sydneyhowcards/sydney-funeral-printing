import { ActiveSelection, Canvas, config } from 'fabric';
import { NUDGE_PT } from './website-editor';
export function captureCanvas(canvas: Canvas) {
  const selected = canvas.getActiveObjects();
  const multi = selected.length > 1;
  if (multi) canvas.discardActiveObject();
  const precision = config.NUM_FRACTION_DIGITS;
  let data;
  try {
    config.NUM_FRACTION_DIGITS = Math.max(precision, 10);
    data = canvas.toObject(['id', 'locked', 'selectable', 'evented']);
  } finally { config.NUM_FRACTION_DIGITS = precision; }
  if (multi) canvas.setActiveObject(new ActiveSelection(selected, { canvas }));
  return data;
}
export function reorderSelection(canvas: Canvas, direction: 'front' | 'back') {
  const selected = new Set(canvas.getActiveObjects());
  const objects = canvas.getObjects();
  const chosen = objects.filter(object => selected.has(object));
  if (!chosen.length) return;
  const remaining = objects.filter(object => !selected.has(object));
  // Nonselectable background objects stay behind artwork.
  const background = remaining.filter(object => !object.selectable);
  const rest = remaining.filter(object => object.selectable);
  const order = direction === 'front' ? [...remaining, ...chosen] : [...background, ...chosen, ...rest];
  order.forEach((object, index) => canvas.moveObjectTo(object, index));
  canvas.requestRenderAll();
}

export function nudgeSelection(canvas: Canvas, key: string) {
  const delta: Record<string, [number, number]> = { ArrowLeft: [-NUDGE_PT, 0], ArrowRight: [NUDGE_PT, 0], ArrowUp: [0, -NUDGE_PT], ArrowDown: [0, NUDGE_PT] };
  const active = canvas.getActiveObject();
  const objects = canvas.getActiveObjects();
  if (!delta[key] || !active || !objects.length) return false;
  const [dx, dy] = delta[key];
  if (objects.some(object => (dx && object.lockMovementX) || (dy && object.lockMovementY))) return false;
  active.set({ left: active.left + dx, top: active.top + dy });
  active.setCoords(); canvas.requestRenderAll();
  return true;
}
