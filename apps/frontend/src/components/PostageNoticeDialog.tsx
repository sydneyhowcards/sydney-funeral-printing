"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Store, Truck } from "lucide-react";

type Props = {
  open: boolean;
  title: string;
  message: string;
  /** Closing with the X / Escape / outside click. */
  onClose: () => void;
  /** Main (blue) button. */
  primaryLabel: string;
  onPrimary: () => void;
  /** Optional second (outline) button. */
  secondaryLabel?: string;
  onSecondary?: () => void;
};

/** Presentational "Pick-up or Postage?" dialog, shared by the visit popup, checkout and admin preview. */
export function PostageNoticeDialog({ open, title, message, onClose, primaryLabel, onPrimary, secondaryLabel, onSecondary }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent showCloseButton className="sm:max-w-lg p-0 overflow-hidden rounded-2xl border-2 border-[#1C75BC]/30 bg-white shadow-2xl">
        <div className="bg-gradient-to-br from-[#1C75BC] to-[#155a8f] p-6 flex items-center justify-center gap-3 text-white">
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center">
            <Store className="w-6 h-6" />
          </div>
          <span className="text-sm font-black uppercase tracking-widest opacity-80">or</span>
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center">
            <Truck className="w-6 h-6" />
          </div>
        </div>
        <div className="p-6 md:p-8 space-y-6">
          <DialogHeader className="text-center sm:text-center space-y-3">
            <DialogTitle className="text-2xl font-black text-[#1C75BC] tracking-tight">{title}</DialogTitle>
            <DialogDescription className="text-slate-700 text-sm md:text-base leading-relaxed whitespace-pre-line">
              {message}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              onClick={onPrimary}
              className="w-full bg-[#1C75BC] hover:bg-[#155a8f] text-white py-6 rounded-xl text-base font-bold cursor-pointer"
            >
              {primaryLabel}
            </Button>
            {secondaryLabel && onSecondary && (
              <Button
                type="button"
                variant="outline"
                onClick={onSecondary}
                className="w-full border-[#1C75BC] text-[#1C75BC] hover:bg-blue-50 py-6 rounded-xl text-base font-bold cursor-pointer"
              >
                {secondaryLabel}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
