"use client";

import { useState, useEffect } from "react";
import { IconArrowLeft } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { Download, FileUp, FileText, Settings2, Trash2 } from "lucide-react";

interface TopMenuBarProps {
  onSave?: () => void;
  onExport?: () => void;
  onImport?: () => void;
  onDownloadPDF?: () => void;
  onClear?: () => void;
  unit: 'mm' | 'px' | 'pt';
  onUnitChange: (unit: 'mm' | 'px' | 'pt') => void;
}

export function TopMenuBar({ onSave, onExport, onImport, onDownloadPDF, onClear, unit, onUnitChange }: TopMenuBarProps) {
  const router = useRouter();
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const orderId = localStorage.getItem("admin_editing_order_id");
      if (orderId) {
        try {
          const stored = localStorage.getItem("sfp_orders");
          if (stored) {
            const parsed = JSON.parse(stored);
            const order = parsed.find((o: any) => o.id === orderId);
            if (order) {
              setEditingOrderId(order.orderNumber);
              return;
            }
          }
        } catch (e) {
          console.error(e);
        }
        setEditingOrderId(orderId);
      }
    }
  }, []);

  return (
    <div className="h-12 bg-white border-b border-[#D1E1EF] flex items-center px-4 justify-between shadow-sm z-50">
      {/* Logo Area */}
      <div className="flex items-center gap-3">
        <button 
          onClick={() => {
            if (editingOrderId && window.confirm("Are you sure you want to exit? Any unsaved changes to this order will be lost.")) {
              localStorage.removeItem("admin_editing_order_id");
              localStorage.removeItem("admin_editor_design");
              router.push("/admin/orders");
            } else {
              router.back();
            }
          }}
          className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors text-slate-500 hover:text-slate-800 flex items-center gap-1 group mr-2"
        >
          <IconArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          <span className="text-[10px] font-bold uppercase tracking-wider">Back</span>
        </button>
        <div className="w-8 h-8 bg-[#1C75BC] rounded-lg flex items-center justify-center font-bold text-white shadow-sm">
          Ai
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-bold text-slate-800 tracking-tight leading-none uppercase">Admin Designer</span>
          <span className="text-[10px] text-slate-400 font-medium tracking-wide">
            {editingOrderId ? `ORDER EDIT: ${editingOrderId}` : "TEMPLATE V1.2.0"}
          </span>
        </div>
      </div>

      {/* Project Status */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 border border-[#D1E1EF] rounded-full">
          <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${editingOrderId ? "bg-amber-500" : "bg-green-500"}`} />
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
            {editingOrderId ? "Editing Order" : "Design Active"}
          </span>
        </div>

        <div className="flex items-center gap-1 border-r border-[#D1E1EF] pr-4 mr-2">
          <button
            onClick={onClear}
            className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-all"
            title="Clear Full Design"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
          <button
            onClick={onExport}
            className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-[#1C75BC] hover:bg-slate-50 px-3 py-1.5 rounded-lg transition-all"
            title="Export Project JSON"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
          <button
            onClick={onImport}
            className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-[#1C75BC] hover:bg-slate-50 px-3 py-1.5 rounded-lg transition-all"
            title="Import Project JSON"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>
          <button
            onClick={onDownloadPDF}
            className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-all"
            title="Download as PDF"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
        </div>

        {/* Unit Selection */}
        <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 border border-[#D1E1EF] rounded-lg mr-2">
          <Settings2 className="w-3 h-3 text-slate-400" />
          <select 
            value={unit}
            onChange={(e) => onUnitChange(e.target.value as any)}
            className="bg-transparent border-none text-[10px] font-bold text-slate-600 outline-none uppercase cursor-pointer"
          >
            <option value="mm">MM</option>
            <option value="px">PX</option>
            <option value="pt">PT</option>
          </select>
        </div>
        
        {/* Save/Publish could go here */}
        <button 
          onClick={onSave}
          className="px-4 py-1.5 bg-[#1C75BC] hover:bg-[#1664a0] text-white text-xs font-bold rounded-lg transition-all shadow-sm active:scale-95 uppercase tracking-wide"
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}
