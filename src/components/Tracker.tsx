"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * First-party page-view counter.
 *
 * Fires once per route change, fire-and-forget, and sends only the path and
 * the referring hostname — no cookie, no identifier, no user agent. If the
 * request fails, nothing happens: an analytics call must never break the
 * page it is measuring.
 *
 * The endpoint deduplicates to one row per day per path, so a busy day is
 * one update rather than one insert per visitor.
 */
export function Tracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!pathname?.startsWith("/")) return;

    // A member's shared link carries ?ref=<handle>, which is the only way
    // word of mouth is attributable. It is sanitised to handle shape before
    // it leaves the browser so a crafted query cannot inject anything.
    const fromQuery = new URLSearchParams(window.location.search).get("ref");
    const ref = fromQuery && /^[a-z0-9_]{2,24}$/i.test(fromQuery) ? `member:${fromQuery}` : "";

    const body = JSON.stringify({
      path: pathname,
      referrer: ref || document.referrer || "",
    });

    // wait for the page to settle so the beacon never delays it
    const t = window.setTimeout(() => {
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => undefined);
    }, 300);

    return () => window.clearTimeout(t);
  }, [pathname]);

  return null;
}
