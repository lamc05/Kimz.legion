import { headers } from "next/headers";

/**
 * Canonical origin for absolute URLs (sitemap, robots, OpenGraph).
 *
 * Priority: an explicit `NEXT_PUBLIC_SITE_URL`, then whatever host the request
 * actually arrived on (including the platform proxy's forwarded proto), then a
 * local fallback. Deriving it means a deployment is correct without being
 * configured first.
 */
export async function canonicalOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/+$/, "");

  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) {
      const proto = (h.get("x-forwarded-proto") ?? "http").split(",")[0].trim();
      return `${proto}://${host}`;
    }
  } catch {
    /* rendering without request context */
  }

  return "http://localhost:3000";
}
