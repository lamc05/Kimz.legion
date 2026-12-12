"use client";

import { useEffect } from "react";
import { toast } from "./toast";

/**
 * Shows the sign-in confirmation once, after the hard navigation into the app.
 *
 * Two sources, because a route handler cannot write to sessionStorage:
 *   - sessionStorage `kl_entered`   set by the password form
 *   - cookie       `kl_entered`     set by the Google callback
 * Whichever exists is consumed immediately so it never shows twice.
 */
export function EnterToast() {
  useEffect(() => {
    let message: string | null = null;
    try {
      message = window.sessionStorage.getItem("kl_entered");
      if (message) window.sessionStorage.removeItem("kl_entered");
    } catch {
      /* storage disabled */
    }

    if (!message) {
      const match = document.cookie
        .split("; ")
        .find((c) => c.startsWith("kl_entered="));
      if (match) {
        message = decodeURIComponent(match.split("=").slice(1).join("="));
        // clear it without clobbering the other cookies
        document.cookie = "kl_entered=; path=/; max-age=0; samesite=lax";
      }
    }

    if (!message) return;
    const t = window.setTimeout(() => toast(message!), 150);
    return () => window.clearTimeout(t);
  }, []);

  return null;
}
