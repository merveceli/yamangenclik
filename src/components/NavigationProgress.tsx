"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);
  const timeoutRef = useRef<number | null>(null);
  const currentUrlRef = useRef<string>("");

  const search = searchParams?.toString() ?? "";
  const fullUrl = search ? `${pathname}?${search}` : pathname;

  useEffect(() => {
    currentUrlRef.current = fullUrl;
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    queueMicrotask(() => setNavigating(false));
  }, [fullUrl]);

  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        const destPath = dest.search ? `${dest.pathname}${dest.search}` : dest.pathname;
        if (destPath === currentUrlRef.current) return;

        setNavigating(true);
        if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
        timeoutRef.current = window.setTimeout(() => {
          setNavigating(false);
        }, 8000);
      } catch {
        // Ignore malformed URLs
      }
    }

    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!navigating) return null;

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-[100] h-1 bg-[#202020]/10 overflow-hidden pointer-events-none"
      >
        <div className="h-full w-2/3 bg-gradient-to-r from-[#FF7139] via-[#E59B52] to-[#C5EF54] animate-[pulse_0.9s_ease-in-out_infinite] rounded-r-full" />
      </div>
      <div
        role="status"
        aria-live="polite"
        className="fixed top-3 right-3 z-[100] inline-flex items-center gap-2 rounded-full bg-[#202020] text-[#F6F3EA] px-3.5 py-1.5 text-xs font-extrabold shadow-lg border border-white/15 pointer-events-none"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF7139]" />
        <span>Sayfa açılıyor...</span>
      </div>
    </>
  );
}
