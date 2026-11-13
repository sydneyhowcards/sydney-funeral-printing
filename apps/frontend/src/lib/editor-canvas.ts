import { ActiveSelection, Canvas, config } from 'fabric';
import { NUDGE_PT } from './website-editor';

export type CanvasBorderObject = {
  width?: number;
  height?: number;
  scaleX?: number;
  scaleY?: number;
  customBorderWidth?: number;
  customBorderColor?: string;
  isOval?: boolean;
  borderWidth?: number;
  borderColor?: string;
  _originalRender?: (ctx: CanvasRenderingContext2D) => void;
  _render?: (ctx: CanvasRenderingContext2D) => void;
};

export function applyImageBorderRender(imageObj: CanvasBorderObject | null | undefined) {
  if (!imageObj) return;
  if (!imageObj._originalRender && imageObj._render) {
    const originalRender = imageObj._render;
    imageObj._originalRender = originalRender;
    imageObj._render = function(this: CanvasBorderObject, ctx: CanvasRenderingContext2D) {
      originalRender.call(this, ctx);
      const customBorderWidth = this.customBorderWidth ?? this.borderWidth;
      if (customBorderWidth && customBorderWidth > 0) {
        ctx.save();
        ctx.beginPath();
        const scaleX = Math.abs(this.scaleX || 1);
        const scaleY = Math.abs(this.scaleY || 1);
        const maxScale = Math.max(scaleX, scaleY);
        ctx.lineWidth = customBorderWidth / maxScale;
        ctx.strokeStyle = this.customBorderColor ?? this.borderColor ?? '#000000';
        const w = this.width || 0;
        const h = this.height || 0;
        if (this.isOval) {
          ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 2 * Math.PI);
        } else {
          ctx.rect(-w / 2, -h / 2, w, h);
        }
        ctx.stroke();
        ctx.restore();
      }
    };
  }
}

export function captureCanvas(canvas: Canvas) {
  const selected = canvas.getActiveObjects();
  const multi = selected.length > 1;
  if (multi) canvas.discardActiveObject();
  const precision = config.NUM_FRACTION_DIGITS;
  let data;
  try {
    config.NUM_FRACTION_DIGITS = Math.max(precision, 10);
    data = canvas.toObject([
      'id',
      'locked',
      'selectable',
      'evented',
      'isOval',
      'customBorderWidth',
      'customBorderColor',
      'borderWidth',
      'borderColor',
    ]);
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
