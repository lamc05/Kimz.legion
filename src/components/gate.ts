"use client";

import { toast } from "./toast";

export type RouterLike = { push: (href: string) => void };

/**
 * Send a signed-out visitor to the members entrance, remembering where they
 * were so they land back exactly there once they sign in.
 */
export function gateToEnter(
  router: RouterLike,
  next: string,
  message = "Sign in to do that.",
) {
  toast(message);
  const dest = next.startsWith("/") ? next : "/wall";
  router.push(`/enter?next=${encodeURIComponent(dest)}`);
}
