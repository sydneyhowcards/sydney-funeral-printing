"use client";
import { useState, useCallback, useRef, useEffect } from "react";
import { clampPanel } from '@/lib/website-editor';

type Position = { x: number; y: number };
export function useDraggable(initialX = 0, initialY = 0, storageKey?: string) {
  const [position, setPosition] = useState<Position>({ x: initialX, y: initialY });
  const [isDragging, setIsDragging] = useState(false);
  const current = useRef(position);
  const panel = useRef<HTMLElement | null>(null);
  const frame = useRef<number | null>(null);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const constrain = useCallback((value: Position) => {
    const rect = panel.current?.getBoundingClientRect();
    return clampPanel(value.x, value.y, rect?.width || 340, rect?.height || 250, window.innerWidth, window.innerHeight);
  }, []);
  const remember = useCallback(() => {
    if (storageKey) try { sessionStorage.setItem(storageKey, JSON.stringify(current.current)); } catch { /* Storage may be disabled. */ }
  }, [storageKey]);
  useEffect(() => {
    let value = { x: initialX, y: initialY };
    if (storageKey) try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) value = saved;
    } catch { /* Use the initial location. */ }
    // Measure after the modal has mounted, before applying a saved position.
    const timer = requestAnimationFrame(() => {
      if (storageKey) panel.current = document.querySelector(`[data-drag-panel="${storageKey}"]`);
      current.current = constrain(value); setPosition(current.current);
    });
    const resize = () => { current.current = constrain(current.current); setPosition(current.current); remember(); };
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(timer); if (frame.current !== null) cancelAnimationFrame(frame.current); window.removeEventListener('resize', resize); };
  }, [initialX, initialY, storageKey, constrain, remember]);
  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button,input,textarea,select,a')) return;
    panel.current = e.currentTarget.parentElement;
    drag.current = { x: e.clientX - current.current.x, y: e.clientY - current.current.y, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId); setIsDragging(true); e.preventDefault();
  }, []);
  const onPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    current.current = constrain({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y });
    if (frame.current === null) frame.current = requestAnimationFrame(() => { frame.current = null; setPosition(current.current); });
  }, [constrain]);
  const onPointerUp = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (!drag.current) return;
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setIsDragging(false); setPosition(current.current); remember();
  }, [remember]);
  // Existing floating toolbar uses mouse input; keep its handler compatible.
  const onMouseDown = useCallback((e: React.MouseEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button,input,textarea,select')) return;
    e.preventDefault();
    const start = { x: e.clientX - current.current.x, y: e.clientY - current.current.y };
    const move = (event: MouseEvent) => { current.current = constrain({ x: event.clientX - start.x, y: event.clientY - start.y }); setPosition(current.current); };
    const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); remember(); };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up, { once: true });
  }, [constrain, remember]);
  return { position, isDragging, onMouseDown, onPointerDown, onPointerMove, onPointerUp };
}
