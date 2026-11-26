"use client";

import React from "react";
import { X, Download, FileText, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { normalizeUploadUrl } from "@/lib/image-url";

interface PdfPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  pdfUrl?: string | null;
  title?: string;
  category?: string;
  pageCount?: number;
}

export function PdfPreviewModal({
  isOpen,
  onClose,
  pdfUrl,
  title = "PDF Artwork Preview",
  category,
  pageCount,
}: PdfPreviewModalProps) {
  if (!isOpen || !pdfUrl) return null;
  const resolvedPdfUrl = normalizeUploadUrl(pdfUrl);

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="bg-white w-full max-w-5xl h-[92vh] max-h-[900px] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3 min-w-0 pr-4">
            <div className="w-10 h-10 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0 border border-red-100">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-black text-slate-800 text-base md:text-lg uppercase tracking-tight truncate">
                  {title}
                </h3>
                <span className="bg-red-100 text-red-700 text-[10px] font-black uppercase px-2 py-0.5 rounded-md shrink-0">
                  PDF Design
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                {category ? `${category} ` : ""}
                {pageCount ? `• ${pageCount} Pages ` : ""}
                • Print-Ready Document (Non-Editable)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={resolvedPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              download
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#1C75BC] bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors"
              title="Open or Download PDF"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Download</span>
            </a>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors"
              title="Close Preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PDF Viewer Body */}
        <div className="flex-1 bg-slate-100 relative overflow-hidden flex flex-col">
          <iframe
            src={`${resolvedPdfUrl}#toolbar=1&navpanes=1&scrollbar=1`}
            title={title}
            className="w-full h-full border-0"
          />
        </div>

        {/* Modal Footer Note */}
        <div className="px-6 py-3 bg-white border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
          <span>
            Artwork was uploaded directly as a print-ready PDF and will be printed as supplied.
          </span>
          <Button
            onClick={onClose}
            className="bg-[#1C75BC] hover:bg-[#165a8f] text-white font-bold text-xs uppercase px-5 py-2 rounded-xl"
          >
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
