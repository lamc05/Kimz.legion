"use client";

import { useEffect } from "react";
import { toast } from "./toast";

/**
 * Shows the sign-in confirmation once, after the hard navigation into the
 * app — the toast store itself does not survive a full page load.
 */
export function EnterToast() {
  useEffect(() => {
    let message: string | null = null;
    try {
      message = window.sessionStorage.getItem("kl_entered");
      if (message) window.sessionStorage.removeItem("kl_entered");
    } catch {
      return;
    }
    if (message) {
      const t = window.setTimeout(() => toast(message!), 120);
      return () => window.clearTimeout(t);
    }
  }, []);

  return null;
}
