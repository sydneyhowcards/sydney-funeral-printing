"use client";

import { useState, useEffect, type ReactNode } from "react";
import {
  RotateCw,
  Trash2,
  X,
  RotateCcw,
  Palette,
  Square,
  Circle,
  Triangle as TriangleIcon,
  Minus,
  Upload,
  Image as ImageIcon,
  CopyPlus,
  BringToFront,
  SendToBack,
  FlipHorizontal2,
  FlipVertical2,
  PenLine,
  Droplets,
} from "lucide-react";
import type { ShapeElement } from "../user-editor/typs";
import { useDraggable } from "@/hooks/use-draggable";
import { useEditor } from "@/context/EditorContext";
import { BASE_COLORS } from "@/lib/colors";
import { normalizeUploadUrl } from "@/lib/image-url";
import { getAuthToken } from "@/lib/auth-token";
import { uploadMedia } from "@/lib/media-client";
import {
  LINE_DEFAULT_COLOR,
  LINE_DEFAULT_WIDTH,
  SHAPE_DEFAULT_COLOR,
  SHAPE_LABELS,
  dashArrayFor,
  type StrokeDash,
} from "@/lib/shape-utils";
import { ColorPaletteModal } from "./ColorPaletteModal";

interface ShapeEditModalProps {
  shape: ShapeElement;
  position: { x: number; y: number; width: number; height: number };
  onUpdate: (shape: ShapeElement) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  onDuplicate?: () => void;
  onBringToFront?: () => void;
  onSendToBack?: () => void;
}

type ColorTarget = "fill" | "stroke";

const DASH_OPTIONS: { value: StrokeDash; label: string }[] = [
  { value: "solid", label: "Solid" },
  { value: "dashed", label: "Dashed" },
  { value: "dotted", label: "Dotted" },
];

const inputClass =
  "w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 outline-none focus:border-sky-500";
const actionClass =
  "h-10 px-2 border border-slate-300 rounded bg-white hover:bg-slate-100 flex items-center justify-center gap-1.5 text-xs sm:text-sm text-slate-700";

function Section({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-2 pt-3 border-t border-slate-200 first:pt-0 first:border-t-0">
      <h4 className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
        {icon}
        {title}
      </h4>
      {children}
    </div>
  );
}

function ColorField({
  label,
  value,
  open,
  colors,
  onToggle,
  onPick,
  onCustom,
}: {
  label: string;
  value: string;
  open: boolean;
  colors: string[];
  onToggle: () => void;
  onPick: (c: string) => void;
  onCustom: () => void;
}) {
  return (
    <div className="relative color-picker-container">
      <button
        type="button"
        onClick={onToggle}
        className={`flex items-center gap-3 p-2 border rounded-xl transition-all w-full shadow-sm group bg-white ${open ? "border-sky-500 ring-2 ring-sky-100" : "border-slate-200 hover:bg-slate-50"}`}
      >
        <div
          className="w-8 h-8 rounded-lg border border-slate-200 shadow-inner"
          style={{ backgroundColor: value }}
        />
        <div className="flex flex-col items-start">
          <span className="text-[10px] font-bold text-slate-400 uppercase">{label}</span>
          <span className="text-xs font-mono text-slate-600 uppercase">{value}</span>
        </div>
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-2 z-[100] bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 w-full min-w-48">
          <div className="grid grid-cols-8 gap-1.5 mb-3">
            {colors.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => onPick(c)}
                className={`w-full aspect-square rounded-sm transition-transform hover:scale-110 ${
                  c.toUpperCase() === "#FFFFFF" ? "border-2 border-slate-300" : "border border-slate-200"
                } ${value.toUpperCase() === c.toUpperCase() ? "ring-2 ring-sky-500 ring-offset-2" : ""}`}
                style={{ backgroundColor: c }}
                title={c}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onCustom}
            className="w-full py-2.5 text-[11px] text-sky-600 font-bold hover:bg-sky-50 rounded-xl border border-sky-100 flex items-center justify-center gap-2"
          >
            <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-red-500 via-green-500 to-blue-500" />
            Custom Color
          </button>
        </div>
      )}
    </div>
  );
}

function SliderRow({
  label,
  display,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  display: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-slate-500">
        <span>{label}</span>
        <span className="font-mono">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-sky-500"
      />
    </div>
  );
}

export function ShapeEditModal({
  shape,
  onUpdate,
  onDelete,
  onClose,
  onDuplicate,
  onBringToFront,
  onSendToBack,
}: ShapeEditModalProps) {
  const isLine = shape.shapeType === "line";
  const isRect = shape.shapeType === "rect";

  const [fill, setFill] = useState(shape.fill || SHAPE_DEFAULT_COLOR);
  const [isPattern, setIsPattern] = useState(shape.isPattern || false);
  const [patternSource, setPatternSource] = useState(shape.patternSource || "");
  const [patternZoom, setPatternZoom] = useState(shape.patternZoom || 1);
  const [patternOffsetX, setPatternOffsetX] = useState(shape.patternOffsetX || 0);
  const [patternOffsetY, setPatternOffsetY] = useState(shape.patternOffsetY || 0);
  const [openPlate, setOpenPlate] = useState<ColorTarget | null>(null);
  const [paletteTarget, setPaletteTarget] = useState<ColorTarget | null>(null);
  const [customColors, setCustomColors] = useState<string[]>([]);

  // Current style, read from the (parent-updated) shape prop.
  const stroke = shape.stroke || (isLine ? LINE_DEFAULT_COLOR : "#000000");
  const strokeWidth = shape.strokeWidth ?? (isLine ? LINE_DEFAULT_WIDTH : 0);
  const strokeDash: StrokeDash = shape.strokeDash || "solid";
  const opacity = shape.opacity ?? 1;
  const cornerRadius = shape.cornerRadius || 0;
  const rotation = shape.rotation || 0;
  const displayRotation = Math.round(rotation > 180 ? rotation - 360 : rotation);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const stored = localStorage.getItem("customColors");
        if (stored) setCustomColors(JSON.parse(stored));
      } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const { unit } = useEditor();
  const toUserFactor = unit === "px" || unit === "pt" ? 1 : 25.4 / 72;
  const unitLabel = unit === "px" ? "px" : unit === "pt" ? "pt" : "mm";
  const toUser = (val: number) => val * toUserFactor;
  const fromUser = (val: number) => val / toUserFactor;

  const initialX = typeof window !== "undefined" ? (window.innerWidth - 640) / 2 : 50;
  const initialY = typeof window !== "undefined" ? Math.max(20, (window.innerHeight - 640) / 2) : 60;
  const { position: modalPos, onPointerDown, onPointerMove, onPointerUp } = useDraggable(
    initialX,
    initialY,
    "sfp-shape-panel",
  );

  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Click outside a colour plate closes it.
  useEffect(() => {
    if (!openPlate) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".color-picker-container")) setOpenPlate(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [openPlate]);

  const update = (patch: Partial<ShapeElement>) => onUpdate({ ...shape, ...patch });

  const pickColor = (target: ColorTarget, color: string) => {
    if (target === "fill") {
      setFill(color);
      setIsPattern(false);
      update({ fill: color, isPattern: false });
    } else {
      // Picking a border colour on a borderless shape should make it visible.
      update({ stroke: color, strokeWidth: strokeWidth > 0 ? strokeWidth : 2 });
    }
  };

  const handleCustomColorAdd = (c: string) => {
    if (paletteTarget) pickColor(paletteTarget, c);
    const upperC = c.toUpperCase();
    const known = BASE_COLORS.some((b) => b.toUpperCase() === upperC) || customColors.some((x) => x.toUpperCase() === upperC);
    if (!known) {
      const newColors = [...customColors, upperC].slice(-16);
      setCustomColors(newColors);
      try { localStorage.setItem("customColors", JSON.stringify(newColors)); } catch {}
    }
  };

  const handleReset = () => {
    setFill(SHAPE_DEFAULT_COLOR);
    setIsPattern(false);
    update({
      fill: isLine ? "" : SHAPE_DEFAULT_COLOR,
      isPattern: false,
      stroke: isLine ? LINE_DEFAULT_COLOR : "#000000",
      strokeWidth: isLine ? LINE_DEFAULT_WIDTH : 0,
      strokeDash: "solid",
      cornerRadius: 0,
      opacity: 1,
      rotation: 0,
      flipX: false,
      flipY: false,
    });
  };

  const applyPatternUrl = (url: string) => {
    setIsPattern(true);
    setPatternSource(url);
    update({ isPattern: true, patternSource: url, patternZoom, patternOffsetX, patternOffsetY });
  };

  const handleImageUpdate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const keepInDesign = () => {
      const reader = new FileReader();
      reader.onload = (event) => applyPatternUrl(event.target?.result as string);
      reader.readAsDataURL(file);
    };
    // Uploading without an account would send them to the login page and lose their work.
    if (!getAuthToken()) return keepInDesign();
    uploadMedia(file)
      .then((uploaded) => applyPatternUrl(normalizeUploadUrl(uploaded.url)))
      .catch(keepInDesign);
  };

  const updatePattern = (key: "patternZoom" | "patternOffsetX" | "patternOffsetY", value: number) => {
    if (key === "patternZoom") setPatternZoom(value);
    if (key === "patternOffsetX") setPatternOffsetX(value);
    if (key === "patternOffsetY") setPatternOffsetY(value);
    update({ [key]: value });
  };

  const ShapeIcon = isLine ? Minus : shape.shapeType === "circle" ? Circle : shape.shapeType === "triangle" ? TriangleIcon : Square;
  const title = SHAPE_LABELS[shape.shapeType] || "Shape";
  const maxCorner = Math.max(1, Math.min(shape.width || 0, shape.height || 0) / 2);

  /** SVG preview mirroring fill, border, dash, corners, opacity, flip and rotation. */
  const renderPreview = () => {
    const box = 100;
    const w = shape.width || 1;
    const h = isLine ? 0 : shape.height || 1;
    const k = box / Math.max(w, h, 1);
    const pw = w * k;
    const ph = isLine ? 0 : h * k;
    const x = 60 - pw / 2;
    const y = 60 - ph / 2;
    const sw = strokeWidth > 0 ? Math.max(strokeWidth * k, 0.75) : 0;
    const dash = sw > 0 ? dashArrayFor(strokeDash, sw)?.join(" ") : undefined;
    const fillValue = isLine ? "none" : isPattern && patternSource ? "url(#shape-preview-pattern)" : fill;
    const flip = `translate(${shape.flipX ? 120 : 0} ${shape.flipY ? 120 : 0}) scale(${shape.flipX ? -1 : 1} ${shape.flipY ? -1 : 1})`;
    const common = {
      fill: fillValue,
      stroke: sw > 0 ? stroke : "none",
      strokeWidth: sw,
      strokeDasharray: dash,
      strokeLinecap: (isLine || strokeDash === "dotted" ? "round" : "butt") as "round" | "butt",
    };

    let el: ReactNode;
    if (isLine) {
      el = <line x1={x} y1={60} x2={x + pw} y2={60} {...common} />;
    } else if (shape.shapeType === "circle" || shape.shapeType === "ellipse") {
      el = <ellipse cx={60} cy={60} rx={pw / 2} ry={ph / 2} {...common} />;
    } else if (shape.shapeType === "triangle") {
      el = <polygon points={`${60},${y} ${x + pw},${y + ph} ${x},${y + ph}`} {...common} />;
    } else {
      const r = Math.min(cornerRadius * k, pw / 2, ph / 2);
      el = <rect x={x} y={y} width={pw} height={ph} rx={r} ry={r} {...common} />;
    }

    return (
      <svg viewBox="0 0 120 120" className="w-36 h-36 overflow-visible" aria-label={`${title} preview`}>
        {isPattern && patternSource && (
          <defs>
            <pattern id="shape-preview-pattern" patternContentUnits="objectBoundingBox" width="1" height="1">
              <image
                href={normalizeUploadUrl(patternSource)}
                width="1"
                height="1"
                preserveAspectRatio="xMidYMid slice"
              />
            </pattern>
          </defs>
        )}
        <g opacity={opacity} transform={`rotate(${rotation} 60 60)`}>
          <g transform={flip}>{el}</g>
        </g>
      </svg>
    );
  };

  return (
    <div
      className={`fixed bg-white rounded-xl shadow-2xl border border-slate-200 flex flex-col z-[1000] ${
        isMobile ? "inset-4 w-auto h-auto" : "w-[640px] max-w-[95vw] max-h-[90vh]"
      } overflow-hidden`}
      data-drag-panel="sfp-shape-panel"
      style={!isMobile ? { left: `${modalPos.x}px`, top: `${modalPos.y}px` } : {}}
    >
      {/* Header */}
      <div
        className={`px-4 py-3 flex items-center justify-between bg-slate-50 border-b border-slate-200 ${!isMobile ? "cursor-move" : ""}`}
        onPointerDown={!isMobile ? onPointerDown : undefined}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ touchAction: "none" }}
      >
        <div className="flex items-center gap-2 text-slate-700">
          <ShapeIcon className="w-4 h-4" />
          <h3 className="text-sm font-semibold">Edit {title}</h3>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-slate-200 rounded text-slate-500" aria-label="Close">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Actions */}
      <div className="p-3 border-b border-slate-200 bg-slate-50">
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {!isLine && (
            <label className={`${actionClass} cursor-pointer`}>
              <Upload className="w-4 h-4" />
              Image Fill
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpdate} />
            </label>
          )}
          <button onClick={() => update({ rotation: (rotation + 90) % 360 })} className={actionClass}>
            <RotateCw className="w-4 h-4" />
            Rotate 90°
          </button>
          {onDuplicate && (
            <button onClick={onDuplicate} className={actionClass}>
              <CopyPlus className="w-4 h-4" />
              Duplicate
            </button>
          )}
          {onBringToFront && (
            <button onClick={onBringToFront} className={actionClass}>
              <BringToFront className="w-4 h-4" />
              To Front
            </button>
          )}
          {onSendToBack && (
            <button onClick={onSendToBack} className={actionClass}>
              <SendToBack className="w-4 h-4" />
              To Back
            </button>
          )}
          <button onClick={handleReset} className={actionClass}>
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            onClick={() => onDelete(shape.id)}
            className={`${actionClass} !border-rose-300 !text-rose-600 hover:!bg-rose-50`}
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left: preview, geometry */}
        <div className="space-y-4">
          <div className="border border-slate-200 rounded bg-[repeating-conic-gradient(#f1f5f9_0%_25%,#ffffff_0%_50%)] [background-size:16px_16px] min-h-44 flex items-center justify-center p-4">
            {renderPreview()}
          </div>

          <div className="space-y-3 border border-slate-200 rounded p-3">
            <Section title="Rotation" icon={<RotateCw className="w-3 h-3" />}>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={displayRotation}
                  onChange={(e) => update({ rotation: (Number(e.target.value) + 360) % 360 })}
                  className="flex-1 accent-sky-500"
                  aria-label="Rotation"
                />
                <input
                  type="number"
                  min={-180}
                  max={180}
                  value={displayRotation}
                  onChange={(e) => update({ rotation: (((Number(e.target.value) || 0) % 360) + 360) % 360 })}
                  className={`${inputClass} !w-16`}
                  aria-label="Rotation in degrees"
                />
                <span className="text-xs text-slate-500">°</span>
              </div>
            </Section>

            {!isLine && (
              <Section title="Flip">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => update({ flipX: !shape.flipX })}
                    aria-pressed={!!shape.flipX}
                    className={`${actionClass} ${shape.flipX ? "!border-sky-500 !bg-sky-50 !text-sky-700" : ""}`}
                  >
                    <FlipHorizontal2 className="w-4 h-4" />
                    Horizontal
                  </button>
                  <button
                    onClick={() => update({ flipY: !shape.flipY })}
                    aria-pressed={!!shape.flipY}
                    className={`${actionClass} ${shape.flipY ? "!border-sky-500 !bg-sky-50 !text-sky-700" : ""}`}
                  >
                    <FlipVertical2 className="w-4 h-4" />
                    Vertical
                  </button>
                </div>
              </Section>
            )}

            <Section title={`Position & size (${unitLabel})`}>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[10px] text-slate-500 font-bold uppercase">
                  X Position
                  <input
                    type="number"
                    step="0.1"
                    className={`${inputClass} mt-1`}
                    value={parseFloat(toUser(shape.left).toFixed(2))}
                    onChange={(e) => update({ left: fromUser(parseFloat(e.target.value) || 0) })}
                  />
                </label>
                <label className="text-[10px] text-slate-500 font-bold uppercase">
                  Y Position
                  <input
                    type="number"
                    step="0.1"
                    className={`${inputClass} mt-1`}
                    value={parseFloat(toUser(shape.top).toFixed(2))}
                    onChange={(e) => update({ top: fromUser(parseFloat(e.target.value) || 0) })}
                  />
                </label>
                <label className="text-[10px] text-slate-500 font-bold uppercase">
                  {isLine ? "Length" : "Width"}
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    className={`${inputClass} mt-1`}
                    value={parseFloat(toUser(shape.width).toFixed(2))}
                    onChange={(e) => {
                      const v = fromUser(parseFloat(e.target.value) || 0);
                      if (v > 0) update({ width: v });
                    }}
                  />
                </label>
                {!isLine && (
                  <label className="text-[10px] text-slate-500 font-bold uppercase">
                    Height
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      className={`${inputClass} mt-1`}
                      value={parseFloat(toUser(shape.height).toFixed(2))}
                      onChange={(e) => {
                        const v = fromUser(parseFloat(e.target.value) || 0);
                        if (v > 0) update({ height: v });
                      }}
                    />
                  </label>
                )}
              </div>
            </Section>
          </div>
        </div>

        {/* Right: appearance */}
        <div className="space-y-3 border border-slate-200 rounded p-3">
          {!isLine && (
            <Section title="Fill colour" icon={<Palette className="w-3 h-3" />}>
              <ColorField
                label={isPattern ? "Image fill active" : "Current fill"}
                value={fill}
                open={openPlate === "fill"}
                colors={[...BASE_COLORS, ...customColors]}
                onToggle={() => setOpenPlate(openPlate === "fill" ? null : "fill")}
                onPick={(c) => pickColor("fill", c)}
                onCustom={() => { setPaletteTarget("fill"); setOpenPlate(null); }}
              />
            </Section>
          )}

          {!isLine && isPattern && (
            <Section title="Image fill" icon={<ImageIcon className="w-3 h-3" />}>
              <SliderRow label="Zoom" display={`${Math.round(patternZoom * 100)}%`} min={0.1} max={5} step={0.01} value={patternZoom} onChange={(v) => updatePattern("patternZoom", v)} />
              <SliderRow label="X Position" display={String(patternOffsetX)} min={-200} max={200} step={1} value={patternOffsetX} onChange={(v) => updatePattern("patternOffsetX", v)} />
              <SliderRow label="Y Position" display={String(patternOffsetY)} min={-200} max={200} step={1} value={patternOffsetY} onChange={(v) => updatePattern("patternOffsetY", v)} />
              <button
                onClick={() => { setIsPattern(false); update({ isPattern: false, fill }); }}
                className="text-rose-500 hover:text-rose-700 text-xs"
              >
                Remove image
              </button>
            </Section>
          )}

          <Section title={isLine ? "Line" : "Border"} icon={<PenLine className="w-3 h-3" />}>
            <ColorField
              label={isLine ? "Line colour" : "Border colour"}
              value={stroke}
              open={openPlate === "stroke"}
              colors={[...BASE_COLORS, ...customColors]}
              onToggle={() => setOpenPlate(openPlate === "stroke" ? null : "stroke")}
              onPick={(c) => pickColor("stroke", c)}
              onCustom={() => { setPaletteTarget("stroke"); setOpenPlate(null); }}
            />
            <SliderRow
              label="Thickness"
              display={strokeWidth > 0 ? `${strokeWidth} pt` : "None"}
              min={isLine ? 0.5 : 0}
              max={20}
              step={0.5}
              value={strokeWidth}
              onChange={(v) => update({ strokeWidth: v })}
            />
            <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Line style">
              {DASH_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  role="radio"
                  aria-checked={strokeDash === o.value}
                  disabled={strokeWidth <= 0}
                  onClick={() => update({ strokeDash: o.value })}
                  className={`h-8 rounded border text-xs flex flex-col items-center justify-center gap-0.5 disabled:opacity-40 ${
                    strokeDash === o.value ? "border-sky-500 bg-sky-50 text-sky-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <svg width="36" height="4" aria-hidden="true">
                    <line x1="2" y1="2" x2="34" y2="2" stroke="currentColor" strokeWidth="2" strokeLinecap={o.value === "dotted" ? "round" : "butt"} strokeDasharray={dashArrayFor(o.value, 2)?.join(" ")} />
                  </svg>
                  {o.label}
                </button>
              ))}
            </div>
          </Section>

          {isRect && (
            <Section title="Rounded corners" icon={<Square className="w-3 h-3" />}>
              <SliderRow
                label="Corner radius"
                display={`${parseFloat(toUser(cornerRadius).toFixed(1))} ${unitLabel}`}
                min={0}
                max={Math.round(maxCorner * 10) / 10}
                step={0.5}
                value={Math.min(cornerRadius, maxCorner)}
                onChange={(v) => update({ cornerRadius: v })}
              />
            </Section>
          )}

          <Section title="Transparency" icon={<Droplets className="w-3 h-3" />}>
            <SliderRow
              label="Opacity"
              display={`${Math.round(opacity * 100)}%`}
              min={0.05}
              max={1}
              step={0.01}
              value={opacity}
              onChange={(v) => update({ opacity: v })}
            />
          </Section>
        </div>
      </div>

      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
        <button
          onClick={onClose}
          className="h-10 min-w-30 px-4 bg-sky-500 text-white rounded font-semibold text-sm hover:bg-sky-600"
        >
          DONE
        </button>
      </div>

      <ColorPaletteModal
        isOpen={paletteTarget !== null}
        onClose={() => setPaletteTarget(null)}
        onSelect={handleCustomColorAdd}
        currentColor={paletteTarget === "stroke" ? stroke : fill}
      />
    </div>
  );
}
