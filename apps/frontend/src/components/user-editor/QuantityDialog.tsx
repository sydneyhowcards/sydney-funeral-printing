"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface QuantityDialogProps {
  open: boolean;
  quantities: string[];
  priceFor: (qty: string) => number | null;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: (qty: string) => void;
}

/** Asks for the quantity when a customer orders a design without having chosen one yet. */
export function QuantityDialog({ open, quantities, priceFor, confirmLabel, onClose, onConfirm }: QuantityDialogProps) {
  const [qty, setQty] = useState("");

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-[#1C75BC]">How many would you like?</DialogTitle>
          <DialogDescription>Choose a quantity to see your price. All prices include GST.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2" role="radiogroup" aria-label="Quantity">
          {quantities.map((value) => {
            const price = priceFor(value);
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={qty === value}
                onClick={() => setQty(value)}
                className={`w-full flex items-center justify-between rounded-xl border-2 px-4 py-3 font-semibold transition-colors ${
                  qty === value ? "border-[#1C75BC] bg-[#E8F1F8] text-[#1C75BC]" : "border-slate-200 text-slate-700 hover:border-[#1C75BC]/50"
                }`}
              >
                <span>{value} copies</span>
                <span>{price === null ? "" : `$${price.toFixed(2)}`}</span>
              </button>
            );
          })}
        </div>
        <Button
          type="button"
          disabled={!qty}
          onClick={() => onConfirm(qty)}
          className="w-full h-12 rounded-xl bg-[#1C75BC] hover:bg-[#155a8f] text-white font-bold"
        >
          {confirmLabel}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
