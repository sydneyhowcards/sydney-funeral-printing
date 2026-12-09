"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { PostageNoticeContent } from "@sfp/shared-types";
import { getPostageNotice, DEFAULT_POSTAGE_NOTICE } from "@/lib/postage-notice-api";
import { getSiteNotice } from "@/lib/site-notice-api";
import { PostageNoticeDialog } from "@/components/PostageNoticeDialog";
import { UNDER_DEV_CLOSED_EVENT, UNDER_DEV_STORAGE_KEY } from "@/components/UnderDevelopmentBanner";

const SEEN_KEY = "sfp-postage-notice-seen-at";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function seenRecently(): boolean {
  try {
    const at = Number(localStorage.getItem(SEEN_KEY));
    return Number.isFinite(at) && at > 0 && Date.now() - at < ONE_DAY_MS;
  } catch {
    return false;
  }
}

/**
 * "Pick-up or Postage?" popup shown at most once every 24 hours per browser.
 * Never on admin pages or checkout (checkout shows its own version when the
 * customer picks Australia Post), and never on top of the under-development popup.
 */
export function PostageNoticeOnVisit() {
  const pathname = usePathname();
  const [notice, setNotice] = useState<PostageNoticeContent>(DEFAULT_POSTAGE_NOTICE);
  const [open, setOpen] = useState(false);
  const excluded = !!pathname && (pathname.startsWith("/admin") || pathname.startsWith("/checkout"));

  useEffect(() => {
    if (excluded || open || seenRecently()) return;
    let active = true;
    let onUnderDevClosed: (() => void) | undefined;

    Promise.all([getPostageNotice(), getSiteNotice()]).then(([postage, site]) => {
      if (!active || !postage.showOnVisit) return;
      setNotice(postage);
      let underDevShowing = false;
      try {
        underDevShowing = site.enabled && sessionStorage.getItem(UNDER_DEV_STORAGE_KEY) !== "true";
      } catch { /* storage blocked: just show it */ }
      if (!underDevShowing) {
        setOpen(true);
        return;
      }
      onUnderDevClosed = () => {
        // Let the first dialog finish closing before opening this one.
        setTimeout(() => { if (active && !seenRecently()) setOpen(true); }, 350);
      };
      window.addEventListener(UNDER_DEV_CLOSED_EVENT, onUnderDevClosed, { once: true });
    });

    return () => {
      active = false;
      if (onUnderDevClosed) window.removeEventListener(UNDER_DEV_CLOSED_EVENT, onUnderDevClosed);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const close = () => {
    try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch { /* ignore */ }
    setOpen(false);
  };

  if (excluded) return null;
  return (
    <PostageNoticeDialog
      open={open}
      title={notice.title}
      message={notice.visitMessage}
      onClose={close}
      primaryLabel={notice.visitButtonLabel}
      onPrimary={close}
    />
  );
}
