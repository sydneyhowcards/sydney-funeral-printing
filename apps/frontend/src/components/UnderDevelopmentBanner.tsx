"use client";

import React, { useEffect, useState, useCallback } from "react";
import { usePathname } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Construction, ArrowRight } from "lucide-react";
import { getSiteNotice, DEFAULT_SITE_NOTICE } from "@/lib/site-notice-api";
import type { SiteNoticeContent } from "@sfp/shared-types";

export const UNDER_DEV_STORAGE_KEY = "sfp-under-dev-banner-dismissed";
/** Fired on window when the popup is dismissed, so other popups can wait their turn. */
export const UNDER_DEV_CLOSED_EVENT = "sfp:under-dev-closed";

const EMAIL_PATTERN = /([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/;

/** Popup contents, shared with the preview in Admin > Website Content. Emails in the message become links. */
export function DevelopmentNoticeBody({ notice, onDismiss }: { notice: SiteNoticeContent; onDismiss: () => void }) {
  return (
    <>
      <div className="bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 p-6 flex items-center justify-center">
        <div className="w-14 h-14 rounded-2xl bg-slate-950 text-amber-400 flex items-center justify-center shadow-md">
          <Construction className="w-8 h-8" />
        </div>
      </div>
      <div className="p-6 md:p-8 space-y-6">
        <DialogHeader className="text-center sm:text-center space-y-2">
          <DialogTitle className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">
            {notice.title || DEFAULT_SITE_NOTICE.title}
          </DialogTitle>
          <DialogDescription className="text-slate-600 text-base leading-relaxed pt-1 whitespace-pre-line break-words">
            {notice.message.split(EMAIL_PATTERN).map((part, index) =>
              index % 2 === 1 ? (
                <a key={index} href={`mailto:${part}`} className="font-bold text-[#1C75BC] underline hover:text-[#155a8f]">
                  {part}
                </a>
              ) : (
                part
              ),
            )}
          </DialogDescription>
        </DialogHeader>
        <Button
          type="button"
          onClick={onDismiss}
          className="w-full bg-[#1C75BC] hover:bg-[#155a8f] text-white py-6 rounded-xl text-base font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>{notice.buttonLabel || DEFAULT_SITE_NOTICE.buttonLabel}</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </>
  );
}

export function UnderDevelopmentBanner() {
  const pathname = usePathname();
  const [notice, setNotice] = useState<SiteNoticeContent>(DEFAULT_SITE_NOTICE);
  const [isOpen, setIsOpen] = useState(false);
  const [dismissed, setDismissed] = useState(true); // default true on SSR to avoid hydration mismatch

  useEffect(() => {
    // Never show on admin paths
    if (pathname?.startsWith("/admin")) {
      setIsOpen(false);
      return;
    }

    let isMounted = true;
    const isDismissed = sessionStorage.getItem(UNDER_DEV_STORAGE_KEY) === "true";
    setDismissed(isDismissed);

    getSiteNotice()
      .then((data) => {
        if (!isMounted) return;
        setNotice(data);
        if (data.enabled && !isDismissed) {
          setIsOpen(true);
        } else {
          setIsOpen(false);
        }
      })
      .catch(() => {
        if (!isMounted) return;
        if (!isDismissed) {
          setIsOpen(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [pathname]);

  const handleDismiss = useCallback(() => {
    try {
      sessionStorage.setItem(UNDER_DEV_STORAGE_KEY, "true");
    } catch {}
    setDismissed(true);
    setIsOpen(false);
    window.dispatchEvent(new Event(UNDER_DEV_CLOSED_EVENT));
  }, []);

  const handleReopen = useCallback(() => {
    setIsOpen(true);
  }, []);

  // Do not render anything on admin paths or if disabled
  if (pathname?.startsWith("/admin") || !notice.enabled) {
    return null;
  }

  return (
    <>
      {/* Subtle top notification strip once dismissed */}
      {dismissed && (
        <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-semibold shadow-xs flex items-center justify-between gap-3">
          <div className="container mx-auto flex items-center justify-center gap-2 text-center">
            <span className="inline-flex items-center gap-1.5 bg-slate-950 text-amber-400 text-[10px] uppercase font-black px-2 py-0.5 rounded-full tracking-wider">
              <Construction className="w-3 h-3" /> Under Development
            </span>
            <span className="truncate">
              This website is currently under active development.
            </span>
            <button
              type="button"
              onClick={handleReopen}
              className="underline hover:text-slate-900 cursor-pointer text-xs ml-1 font-bold whitespace-nowrap"
            >
              Read Notice
            </button>
          </div>
        </div>
      )}

      {/* Large popup banner */}
      <Dialog open={isOpen} onOpenChange={(open) => !open && handleDismiss()}>
        <DialogContent
          showCloseButton={true}
          className="sm:max-w-xl p-0 overflow-hidden border-2 border-[#1C75BC]/30 shadow-2xl rounded-2xl bg-white"
        >
          <DevelopmentNoticeBody notice={notice} onDismiss={handleDismiss} />
        </DialogContent>
      </Dialog>
    </>
  );
}
