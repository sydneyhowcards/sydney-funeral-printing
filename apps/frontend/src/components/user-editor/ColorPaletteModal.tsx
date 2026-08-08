import React from "react";
import { X } from "lucide-react";
import { HexColorPicker } from "react-colorful";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (color: string) => void;
  currentColor: string;
}

function hexToRgb(hex: string) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 0, g: 0, b: 0 };
}

function rgbToHex(r: number, g: number, b: number) {
  return "#" + (1 << 24 | r << 16 | g << 8 | b).toString(16).slice(1).toUpperCase();
}

function rgbToCmyk(r: number, g: number, b: number) {
  let c = 1 - (r / 255);
  let m = 1 - (g / 255);
  let y = 1 - (b / 255);
  let k = Math.min(c, Math.min(m, y));
  
  if (k === 1) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }
  
  c = Math.round((c - k) / (1 - k) * 100);
  m = Math.round((m - k) / (1 - k) * 100);
  y = Math.round((y - k) / (1 - k) * 100);
  k = Math.round(k * 100);
  
  return { c, m, y, k };
}

function cmykToRgb(c: number, m: number, y: number, k: number) {
  c = c / 100;
  m = m / 100;
  y = y / 100;
  k = k / 100;
  
  const r = Math.round(255 * (1 - c) * (1 - k));
  const g = Math.round(255 * (1 - m) * (1 - k));
  const b = Math.round(255 * (1 - y) * (1 - k));
  
  return { r, g, b };
}

export const ColorPaletteModal: React.FC<Props> = ({ isOpen, onClose, onSelect, currentColor }) => {
  if (!isOpen) return null;

  const rgb = hexToRgb(currentColor);
  const cmyk = rgbToCmyk(rgb.r, rgb.g, rgb.b);

  const handleRgbChange = (key: 'r'|'g'|'b', val: string) => {
    const num = Math.min(255, Math.max(0, parseInt(val) || 0));
    const newRgb = { ...rgb, [key]: num };
    onSelect(rgbToHex(newRgb.r, newRgb.g, newRgb.b));
  };

  const handleCmykChange = (key: 'c'|'m'|'y'|'k', val: string) => {
    const num = Math.min(100, Math.max(0, parseInt(val) || 0));
    const newCmyk = { ...cmyk, [key]: num };
    const newRgb = cmykToRgb(newCmyk.c, newCmyk.m, newCmyk.y, newCmyk.k);
    onSelect(rgbToHex(newRgb.r, newRgb.g, newRgb.b));
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100] animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl p-6 w-[480px] max-w-[95vw] shadow-2xl scale-in-center animate-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-semibold text-gray-800">Custom Color</h3>
          <button 
            onClick={onClose} 
            className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="flex flex-col md:flex-row items-stretch gap-6">
          <div className="flex-1 custom-color-picker">
            <HexColorPicker 
              color={currentColor} 
              onChange={onSelect} 
              style={{ width: "100%", height: "200px" }}
            />
          </div>
          
          <div className="w-[180px] flex flex-col justify-between gap-4">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              {/* RGB Column */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-gray-600 w-3">R:</label>
                  <input type="number" min={0} max={255} value={rgb.r} onChange={(e) => handleRgbChange('r', e.target.value)} className="w-14 h-8 px-1.5 border border-gray-300 rounded text-xs" />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-gray-600 w-3">G:</label>
                  <input type="number" min={0} max={255} value={rgb.g} onChange={(e) => handleRgbChange('g', e.target.value)} className="w-14 h-8 px-1.5 border border-gray-300 rounded text-xs" />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-gray-600 w-3">B:</label>
                  <input type="number" min={0} max={255} value={rgb.b} onChange={(e) => handleRgbChange('b', e.target.value)} className="w-14 h-8 px-1.5 border border-gray-300 rounded text-xs" />
                </div>
              </div>
              
              {/* CMYK Column */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-gray-600 w-3">C:</label>
                  <div className="flex items-center gap-1 w-14"><input type="number" min={0} max={100} value={cmyk.c} onChange={(e) => handleCmykChange('c', e.target.value)} className="w-10 h-8 px-1 border border-gray-300 rounded text-xs" /><span className="text-[10px] text-gray-500">%</span></div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-gray-600 w-3">M:</label>
                  <div className="flex items-center gap-1 w-14"><input type="number" min={0} max={100} value={cmyk.m} onChange={(e) => handleCmykChange('m', e.target.value)} className="w-10 h-8 px-1 border border-gray-300 rounded text-xs" /><span className="text-[10px] text-gray-500">%</span></div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-gray-600 w-3">Y:</label>
                  <div className="flex items-center gap-1 w-14"><input type="number" min={0} max={100} value={cmyk.y} onChange={(e) => handleCmykChange('y', e.target.value)} className="w-10 h-8 px-1 border border-gray-300 rounded text-xs" /><span className="text-[10px] text-gray-500">%</span></div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-gray-600 w-3">K:</label>
                  <div className="flex items-center gap-1 w-14"><input type="number" min={0} max={100} value={cmyk.k} onChange={(e) => handleCmykChange('k', e.target.value)} className="w-10 h-8 px-1 border border-gray-300 rounded text-xs" /><span className="text-[10px] text-gray-500">%</span></div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full">
              <div className="w-8 h-8 rounded shadow-inner border border-gray-200" style={{ backgroundColor: currentColor }} />
              <input type="text" value={currentColor} onChange={(e) => onSelect(e.target.value)} className="flex-1 min-w-0 h-8 px-2 border border-gray-300 rounded text-xs font-mono uppercase" />
            </div>
          </div>
        </div>

        <div className="mt-6">
          <button
            onClick={onClose}
            className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 active:scale-[0.98] transition-all shadow-lg shadow-blue-200"
          >
            Apply Color
          </button>
        </div>
      </div>
    </div>
  );
};
