import { ActiveSelection, cache, Canvas, config, filters, Point } from 'fabric';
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

/** Ghosted with the photo tool, whose strength is stored as both `ghosting` and the matching opacity. */
const ghostStrength = (photo: any): number | null => {
  const strength = photo.ghosting / 100;
  return strength < 1 && Math.abs((photo.opacity ?? 1) - strength) < 0.01 ? strength : null;
};

/** A white copy of a picture's own shape, so a cut-out picture gets no white box behind it. */
function whiteShape(photo: any): HTMLCanvasElement | null {
  const source = photo._originalElement || photo._element;
  if (!source || typeof document === 'undefined') return null;
  const key = [photo.cropX, photo.cropY, photo.width, photo.height].join();
  if (photo.__white?.source === source && photo.__white.key === key) return photo.__white.canvas;
  const scale = Math.min(1, 1600 / Math.max(photo.width, photo.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(photo.width * scale));
  canvas.height = Math.max(1, Math.round(photo.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(source, photo.cropX || 0, photo.cropY || 0, photo.width, photo.height, 0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  photo.__white = { source, key, canvas };
  return canvas;
}

/**
 * How a photo is drawn everywhere: in the editor, the previews and the print PDF. Ghosting back fades
 * it towards white, as in print, so nothing behind it shows through. Then its border goes on top.
 */
export function applyImageBorderRender(imageObj: CanvasBorderObject | null | undefined) {
  if (!imageObj) return;
  if (!imageObj._originalRender && imageObj._render) {
    const originalRender = imageObj._render;
    imageObj._originalRender = originalRender;
    const photo = imageObj as any;
    const setOpacity = photo._setOpacity;
    // A ghosted photo is solid: its strength is applied to the picture alone, below.
    if (setOpacity) photo._setOpacity = function(ctx: CanvasRenderingContext2D) {
      if (ghostStrength(this) === null) setOpacity.call(this, ctx);
    };
    imageObj._render = function(this: CanvasBorderObject, ctx: CanvasRenderingContext2D) {
      const strength = ghostStrength(this);
      if (strength === null) originalRender.call(this, ctx);
      else {
        const w = this.width || 0;
        const h = this.height || 0;
        const white = whiteShape(this);
        if (white) ctx.drawImage(white, -w / 2, -h / 2, w, h);
        ctx.save();
        ctx.globalAlpha *= strength;
        originalRender.call(this, ctx);
        ctx.restore();
      }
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

export interface ImageAdjustments {
  brightness?: number;
  contrast?: number;
  saturation?: number;
  ghosting?: number;
}

type ColourRow = [number, number, number, number]; // red, green, blue, then a fixed amount

const colourFilter = (rows: [ColourRow, ColourRow, ColourRow]) =>
  new filters.ColorMatrix({ matrix: [...rows.flatMap(([r, g, b, fixed]) => [r, g, b, 0, fixed]), 0, 0, 0, 1, 0] as any });

const sameForAll = (amount: number, fixed: number) =>
  colourFilter([[amount, 0, 0, fixed], [0, amount, 0, fixed], [0, 0, amount, fixed]]);

/**
 * Brightness, contrast and saturation, worked out exactly as the browser does for the picture in the
 * Edit Image box (its CSS brightness/contrast/saturate), so the page and the print file match the box.
 * Fabric's own filters use different sums: its brightness adds white and washes the photo out.
 */
export function buildImageFilters(el: ImageAdjustments): any[] {
  const list: any[] = [];
  const brightness = (el.brightness ?? 100) / 100;
  const contrast = (el.contrast ?? 100) / 100;
  const s = (el.saturation ?? 100) / 100;
  if (brightness !== 1) list.push(sameForAll(brightness, 0));
  if (contrast !== 1) list.push(sameForAll(contrast, 0.5 - 0.5 * contrast));
  if (s !== 1) {
    const [r, g, b] = [0.213 * (1 - s), 0.715 * (1 - s), 0.072 * (1 - s)];
    list.push(colourFilter([[r + s, g, b, 0], [r, g + s, b, 0], [r, g, b + s, 0]]));
  }
  return list;
}

export function applyImageFilters(imageObj: any, el?: ImageAdjustments) {
  if (!imageObj) return;
  if (el) {
    if (el.brightness !== undefined) imageObj.brightness = el.brightness;
    if (el.contrast !== undefined) imageObj.contrast = el.contrast;
    if (el.saturation !== undefined) imageObj.saturation = el.saturation;
    if (el.ghosting !== undefined) {
      imageObj.ghosting = el.ghosting;
      const targetOpacity = Math.max(0, Math.min(1, el.ghosting / 100));
      if (typeof imageObj.set === 'function') {
        imageObj.set({ opacity: targetOpacity });
      } else {
        imageObj.opacity = targetOpacity;
      }
    }
    imageObj.filters = buildImageFilters(el);
  } else {
    if (imageObj.ghosting !== undefined) {
      const targetOpacity = Math.max(0, Math.min(1, imageObj.ghosting / 100));
      if (typeof imageObj.set === 'function') {
        imageObj.set({ opacity: targetOpacity });
      } else {
        imageObj.opacity = targetOpacity;
      }
    }
    const adjustments: ImageAdjustments = {
      brightness: imageObj.brightness,
      contrast: imageObj.contrast,
      saturation: imageObj.saturation,
      ghosting: imageObj.ghosting,
    };
    imageObj.filters = buildImageFilters(adjustments);
  }
  imageObj.dirty = true; // an oval photo is drawn from a stored copy, which must be redrawn
  if (typeof imageObj.applyFilters === 'function') {
    imageObj.applyFilters();
  }
}

export function extractImageAdjustments(obj: any): Required<ImageAdjustments> {
  const brightness = obj.brightness ?? 100;
  const contrast = obj.contrast ?? 100;
  const saturation = obj.saturation ?? 100;
  let ghosting = obj.ghosting;

  if (ghosting === undefined && typeof obj.opacity === 'number') {
    ghosting = Math.round(obj.opacity * 100);
  }

  return {
    brightness,
    contrast,
    saturation,
    ghosting: ghosting ?? 100,
  };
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
      'ghosting',
      'opacity',
      'brightness',
      'contrast',
      'saturation',
      // Shape styling (see lib/shape-utils.ts)
      'shapeType',
      'strokeDash',
      'cornerRadius',
    ]);
  } finally { config.NUM_FRACTION_DIGITS = precision; }
  if (multi) canvas.setActiveObject(new ActiveSelection(selected, { canvas }));
  return data;
}

/**
 * Centres the selection across the page; several objects move together and keep their arrangement.
 * Fabric's own centerObjectH uses the page's size on screen, so it lands too far right when zoomed in.
 */
export function centreSelection(canvas: Canvas) {
  const active = canvas.getActiveObject();
  if (!active || canvas.getActiveObjects().some(object => object.lockMovementX)) return false;
  const middle = canvas.getWidth() / canvas.getZoom() / 2;
  active.setPositionByOrigin(new Point(middle, active.getCenterPoint().y), 'center', 'center');
  active.setCoords();
  canvas.requestRenderAll();
  return true;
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

/** Measure and draw again the words in a font that arrived after the page was first drawn. */
export function redrawWithFont(canvas: any, family: string) {
  cache.clearFontCache(family);
  const visit = (objects: any[]) =>
    objects.forEach((obj) => {
      if (typeof obj.initDimensions === 'function' && obj.fontFamily?.replace(/['"]/g, '').trim().toLowerCase() === family.toLowerCase()) {
        obj.initDimensions(); // the old width would cut the end off the words
        obj.dirty = true;
        obj.setCoords();
      }
      if (obj._objects) visit(obj._objects);
    });
  visit(canvas.getObjects());
  canvas.requestRenderAll();
}
