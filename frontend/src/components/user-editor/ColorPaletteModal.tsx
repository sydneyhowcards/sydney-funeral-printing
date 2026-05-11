import React from "react";
import { X } from "lucide-react";
import { HexColorPicker } from "react-colorful";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (color: string) => void;
  currentColor: string;
}

export const ColorPaletteModal: React.FC<Props> = ({ isOpen, onClose, onSelect, currentColor }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100] animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl p-6 w-80 shadow-2xl scale-in-center animate-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-semibold text-gray-800">Custom Color</h3>
          <button 
            onClick={onClose} 
            className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="flex flex-col items-center gap-6">
          <div className="custom-color-picker w-full">
            <HexColorPicker 
              color={currentColor} 
              onChange={onSelect} 
              style={{ width: "100%", height: "200px" }}
            />
          </div>
          
          <div className="flex items-center gap-3 w-full bg-gray-50 p-3 rounded-xl border border-gray-100">
            <div 
              className="w-10 h-10 rounded-lg shadow-inner border border-white"
              style={{ backgroundColor: currentColor }}
            />
            <input
              type="text"
              value={currentColor}
              onChange={(e) => onSelect(e.target.value)}
              className="bg-transparent border-none focus:ring-0 text-sm font-mono uppercase w-full text-gray-700"
            />
          </div>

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
