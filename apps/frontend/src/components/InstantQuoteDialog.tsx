"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useProductPrice } from "@/lib/product-price";

interface InstantQuoteDialogProps {
  categoryId: string;
  productName: string;
  /** Page counts on offer, for booklets only. */
  pageOptions: string[];
  onClose: () => void;
}

/** Price list for one product, using the prices set in Admin. */
export function InstantQuoteDialog({ categoryId, productName, pageOptions, onClose }: InstantQuoteDialogProps) {
  const [pages, setPages] = useState(pageOptions[0] || "");
  const { quantities, priceFor } = useProductPrice(categoryId, Number(pages) || 0);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-[#1C75BC]">Instant quote</DialogTitle>
          <DialogDescription>{productName}. All prices include GST.</DialogDescription>
        </DialogHeader>

        {pageOptions.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-slate-700">How many pages?</legend>
            <div className="grid grid-cols-4 gap-2">
              {pageOptions.map((option) => (
                <button
                  type="button"
                  key={option}
                  aria-pressed={pages === option}
                  onClick={() => setPages(option)}
                  className={`rounded-lg border py-2 font-semibold transition-colors ${pages === option ? "border-[#1C75BC] bg-[#1C75BC] text-white" : "border-slate-200 bg-white text-slate-700 hover:border-[#1C75BC]"}`}
                >
                  {option}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <table className="w-full text-left text-slate-800">
          <thead className="sr-only">
            <tr><th>Quantity</th><th>Price</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {quantities.map((quantity) => {
              const price = priceFor(quantity);
              return (
                <tr key={quantity}>
                  <td className="py-3">{quantity} copies</td>
                  <td className="py-3 text-right font-bold">{price === null ? "Please ask us" : `$${price.toFixed(2)}`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="text-sm text-slate-500">You choose your quantity after you finish your design.</p>
      </DialogContent>
    </Dialog>
  );
}
