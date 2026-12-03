/* eslint-disable @typescript-eslint/no-explicit-any -- custom props on Fabric objects (cornerRadius, strokeDash, shapeType) are untyped, as in PageCanvas */
import * as fabric from "fabric";

/** Collision-safe id for a new shape object. */
export function newShapeId() {
  return `shape-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Website theme blue — default fill for new shapes. */
export const SHAPE_DEFAULT_COLOR = "#1C75BC";
export const LINE_DEFAULT_COLOR = "#000000";
export const LINE_DEFAULT_WIDTH = 2;

export type ShapeKind = "rect" | "circle" | "triangle" | "line";
export type StrokeDash = "solid" | "dashed" | "dotted";

export const SHAPE_LABELS: Record<string, string> = {
  rect: "Square",
  circle: "Circle",
  triangle: "Triangle",
  line: "Line",
};

/**
 * Style properties a shape element can carry. All widths are in points and are
 * NOT unit-converted: strokes are `strokeUniform`, so their on-screen thickness
 * is independent of the object's scale.
 */
export interface ShapeStyle {
  shapeType?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  strokeDash?: StrokeDash;
  cornerRadius?: number;
  opacity?: number;
  flipX?: boolean;
  flipY?: boolean;
}

export function isLineObject(obj: { type?: string } | null | undefined) {
  return (obj?.type || "").toLowerCase() === "line";
}

export function dashArrayFor(style: StrokeDash | undefined, width: number): number[] | null {
  const w = Math.max(width, 0.5);
  if (style === "dashed") return [w * 3, w * 2];
  // A near-zero dash with round caps renders as a dot.
  if (style === "dotted") return [0.01, w * 2];
  return null;
}

/** Keep rounded corners circular when the rect is scaled non-uniformly. */
export function syncCornerRadius(obj: fabric.FabricObject) {
  if ((obj.type || "").toLowerCase() !== "rect") return;
  // Only rects whose radius the editor manages; leave template rx/ry alone.
  if ((obj as any).cornerRadius === undefined) return;
  const r = Number((obj as any).cornerRadius) || 0;
  obj.set({
    rx: r / Math.abs(obj.scaleX || 1),
    ry: r / Math.abs(obj.scaleY || 1),
  } as any);
}

/**
 * Apply stroke / opacity / flip / corner-radius styling to a Fabric shape.
 * Only properties present on `style` are touched, so an element that predates
 * these fields (e.g. a template shape) keeps its original border and look.
 * Fill is handled by the caller (it may be an async image pattern).
 */
export function applyShapeStyle(obj: fabric.FabricObject, style: ShapeStyle) {
  const line = isLineObject(obj);
  const anyObj = obj as any;
  const props: Record<string, unknown> = {};

  if (style.strokeWidth !== undefined || style.stroke !== undefined || style.strokeDash !== undefined) {
    const strokeWidth = Math.max(0, Number(style.strokeWidth ?? anyObj.strokeWidth ?? 0) || 0);
    const dash: StrokeDash = style.strokeDash || anyObj.strokeDash || "solid";
    const stroke = style.stroke || (typeof anyObj.stroke === "string" ? anyObj.stroke : null) || (line ? LINE_DEFAULT_COLOR : "#000000");
    Object.assign(props, {
      stroke: strokeWidth > 0 ? stroke : null,
      strokeWidth,
      strokeUniform: true,
      strokeDashArray: strokeWidth > 0 ? dashArrayFor(dash, strokeWidth) : null,
      strokeLineCap: line || dash === "dotted" ? "round" : "butt",
    });
    // Custom prop, persisted through captureCanvas()'s property list.
    anyObj.strokeDash = dash;
  }
  if (style.opacity !== undefined) props.opacity = Math.max(0, Math.min(1, style.opacity));
  if (style.flipX !== undefined) props.flipX = line ? false : !!style.flipX;
  if (style.flipY !== undefined) props.flipY = line ? false : !!style.flipY;
  if (Object.keys(props).length) obj.set(props as any);

  if (style.shapeType) anyObj.shapeType = style.shapeType;
  if (style.cornerRadius !== undefined && (obj.type || "").toLowerCase() === "rect") {
    anyObj.cornerRadius = Math.max(0, Number(style.cornerRadius) || 0);
    syncCornerRadius(obj);
  }
}

/**
 * Lines only make sense to stretch along their length, so hide the corner and
 * top/bottom handles. Controls are per-instance and not serialised, so this
 * must run again after every load.
 */
export function configureLineControls(obj: fabric.FabricObject) {
  if (!isLineObject(obj)) return;
  obj.setControlsVisibility({ tl: false, tr: false, bl: false, br: false, mt: false, mb: false });
  obj.set({ lockScalingY: true, padding: 8 } as any);
}

/** Read the current style back off a Fabric object (canvas is ground truth). */
export function readShapeStyle(obj: any): Required<Omit<ShapeStyle, "shapeType" | "fill">> {
  const line = isLineObject(obj);
  const rawWidth = Number(obj?.strokeWidth) || 0;
  const hasStroke = !!obj?.stroke && rawWidth > 0;
  // Template shapes may not be strokeUniform; convert to the visual thickness
  // so re-applying with strokeUniform keeps the same look.
  const visualWidth = obj?.strokeUniform
    ? rawWidth
    : rawWidth * Math.max(Math.abs(obj?.scaleX || 1), Math.abs(obj?.scaleY || 1));
  let dash: StrokeDash = obj?.strokeDash || "solid";
  if (!obj?.strokeDash && Array.isArray(obj?.strokeDashArray) && obj.strokeDashArray.length) {
    dash = obj.strokeDashArray[0] < 0.1 ? "dotted" : "dashed";
  }
  return {
    stroke: typeof obj?.stroke === "string" ? obj.stroke : (line ? LINE_DEFAULT_COLOR : "#000000"),
    strokeWidth: hasStroke ? Math.round(visualWidth * 100) / 100 : (line ? LINE_DEFAULT_WIDTH : 0),
    strokeDash: dash,
    cornerRadius: Number(obj?.cornerRadius ?? (obj?.rx ? obj.rx * Math.abs(obj.scaleX || 1) : 0)) || 0,
    opacity: typeof obj?.opacity === "number" ? obj.opacity : 1,
    flipX: !!obj?.flipX,
    flipY: !!obj?.flipY,
  };
}

/** Create an unpositioned Fabric object for a shape kind at a base size (points). */
export function createShapeObject(kind: string, size: number, id: string): fabric.FabricObject {
  const common = { id, left: 0, top: 0, strokeUniform: true } as any;
  let obj: fabric.FabricObject;
  if (kind === "circle") {
    obj = new fabric.Circle({ ...common, radius: size / 2, fill: SHAPE_DEFAULT_COLOR });
  } else if (kind === "triangle") {
    obj = new fabric.Triangle({ ...common, width: size, height: size, fill: SHAPE_DEFAULT_COLOR });
  } else if (kind === "line") {
    obj = new fabric.Line([0, 0, size, 0], {
      ...common,
      stroke: LINE_DEFAULT_COLOR,
      strokeWidth: LINE_DEFAULT_WIDTH,
    });
  } else {
    obj = new fabric.Rect({ ...common, width: size, height: size, fill: SHAPE_DEFAULT_COLOR });
  }
  applyShapeStyle(obj, {
    shapeType: kind,
    stroke: kind === "line" ? LINE_DEFAULT_COLOR : "#000000",
    strokeWidth: kind === "line" ? LINE_DEFAULT_WIDTH : 0,
    strokeDash: "solid",
    cornerRadius: 0,
    opacity: 1,
    flipX: false,
    flipY: false,
  });
  configureLineControls(obj);
  return obj;
}

/** Fabric object types the editor treats as editable shapes. */
export const SHAPE_OBJECT_TYPES = ["rect", "circle", "triangle", "polygon", "ellipse", "path", "line"];
