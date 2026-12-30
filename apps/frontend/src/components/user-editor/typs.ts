export interface BaseElement {
  id: string;
  visible?: boolean;
  opacity?: number;
  rotation?: number;
  /** When true the element cannot be moved, scaled or rotated in the user editor */
  locked?: boolean;
}


export interface TextElement extends BaseElement {
  type: 'text';
  content: string;
  left: number;
  top: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: 'left' | 'center' | 'right' | 'justify';
  lineHeight?: number;
  charSpacing?: number;
  width?: number;
  scaleX?: number;
  scaleY?: number;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  url: string;
  left: number;
  top: number;
  width: number;
  height: number;
  scaleX?: number;
  scaleY?: number;
  /** The part of the picture shown, in the picture's own pixels. Missing means all of it. */
  photoCrop?: { cropX: number; cropY: number; width: number; height: number };
  rotation: number;
  brightness: number;
  contrast: number;
  saturation: number;
  ghosting?: number;
  isOval?: boolean;
  borderWidth?: number;
  borderColor?: string;
}
export interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeType: 'rect' | 'circle' | 'triangle' | 'polygon' | 'ellipse' | 'path' | string;
  left: number;
  top: number;
  width: number;
  height: number;
  fill: string;
  rotation: number;
  scaleX?: number;
  scaleY?: number;
  isPattern?: boolean;
  patternSource?: string;
  patternZoom?: number;
  patternOffsetX?: number;
  patternOffsetY?: number;
  /** Border colour (shapes) or line colour (lines). */
  stroke?: string;
  /** Border / line thickness in points (strokeUniform, never unit-converted). */
  strokeWidth?: number;
  strokeDash?: 'solid' | 'dashed' | 'dotted';
  /** Square corner radius in points. */
  cornerRadius?: number;
  opacity?: number;
  flipX?: boolean;
  flipY?: boolean;
}

export type PageElement = TextElement | ImageElement | ShapeElement | any;

export interface Page {
  id: number;
  name?: string;
  elements: PageElement[];
  backgroundColor?: string;
  width?: number;
  height?: number;
  /** fabric.js canvas JSON data (from admin template) */
  canvasData?: any;
}