import * as fabric from "fabric";
import { applyImageBorderRender, buildImageFilters } from "./editor-canvas";

/**
 * A photo laid across the fold of an open pair of pages.
 *
 * Pages are stored and printed singly, so the photo exists once on each page, in the same place
 * relative to the fold. Each page's PDF then shows its own part and carries on into the bleed past
 * the fold. The two are linked by their ids ("abc" and "abc~span") and kept identical here.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
const SUFFIX = "~span";

export const partnerId = (id: string) => (id.endsWith(SUFFIX) ? id.slice(0, -SUFFIX.length) : id + SUFFIX);

export const isImage = (obj: any): obj is fabric.FabricImage => (obj?.type || "").toLowerCase() === "image";

export const findPartner = (obj: any, partnerCanvas?: fabric.Canvas) =>
  obj?.id && partnerCanvas
    ? (partnerCanvas.getObjects().find((o: any) => o.id === partnerId(obj.id)) as fabric.FabricImage | undefined)
    : undefined;

export interface Spread {
  /** Which half the edited photo is on. */
  side: "left" | "right";
  /** Trim width of the left page, in points. */
  leftWidth: number;
  bleedPt: number;
}

/** How far the photo reaches past the fold, and how much of it is still on its own page, in points. */
export function foldOverlap(obj: fabric.FabricObject, { side, leftWidth, bleedPt }: Spread) {
  const { tl, tr, br, bl } = obj.calcACoords();
  const xs = [tl.x, tr.x, br.x, bl.x];
  const [min, max] = [Math.min(...xs), Math.max(...xs)];
  const fold = side === "left" ? bleedPt + leftWidth : bleedPt;
  return side === "left" ? { past: max - fold, own: fold - min } : { past: fold - min, own: max - fold };
}

function copyPhoto(from: any, to: any, shift: number) {
  const element = from._originalElement || from.getElement();
  if ((to._originalElement || to.getElement()) !== element) {
    to.setElement(element);
    to.filters = [];
  }
  for (const key of [
    "top", "width", "height", "cropX", "cropY", "scaleX", "scaleY", "angle", "flipX", "flipY", "skewX", "skewY",
    "originX", "originY", "opacity", "visible", "stroke", "strokeWidth", "lockMovementX", "lockMovementY",
    "lockRotation", "lockScalingX", "lockScalingY", "lockScalingFlip", "selectable", "evented", "hasControls",
  ]) to.set(key, from[key]);
  to.set({ left: from.left + shift });
  for (const key of ["isOval", "customBorderWidth", "customBorderColor", "brightness", "contrast", "saturation", "ghosting"])
    to[key] = from[key];
  to.clipPath = from.clipPath
    ? new fabric.Ellipse({ rx: from.width / 2, ry: from.height / 2, originX: "center", originY: "center" })
    : undefined;
  applyImageBorderRender(to);
  to.dirty = true;
  const look = JSON.stringify([from.brightness, from.contrast, from.saturation, from.width, from.height]);
  if (to.__look !== look) {
    to.__look = look;
    to.filters = buildImageFilters(from);
    to.applyFilters();
  }
  to.dirty = true;
  to.setCoords();
}

/**
 * Bring the facing page into line with `obj`. A photo that only runs into the bleed (as page
 * backgrounds do) is left alone; one that goes further gains a partner, and loses it again once it
 * is pulled back off the fold. Returns true if the facing page changed.
 */
export function mirrorPhoto(
  obj: fabric.FabricObject,
  facing: fabric.Canvas,
  spread: Spread,
  mayCreate = true,
): boolean {
  const from = obj as any;
  if (!isImage(obj) || !from.id || obj.group) return false;
  let partner = findPartner(obj, facing);
  const { past } = foldOverlap(obj, spread);
  if (partner && past <= 0) {
    facing.remove(partner);
    facing.requestRenderAll();
    return true;
  }
  if (!partner) {
    if (!mayCreate || past <= spread.bleedPt + 0.5) return false;
    partner = new fabric.FabricImage(from._originalElement || from.getElement(), { id: partnerId(from.id) } as any);
    copyPhoto(from, partner, spread.side === "left" ? -spread.leftWidth : spread.leftWidth);
    facing.add(partner);
  } else {
    copyPhoto(from, partner, spread.side === "left" ? -spread.leftWidth : spread.leftWidth);
  }
  facing.requestRenderAll();
  return true;
}
