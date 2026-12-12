/**
 * Best-effort client IP for rate limiting.
 *
 * Behind a proxy the socket address is the load balancer, so the forwarded
 * header is authoritative. When several proxies append to it, the first entry
 * is the originating client; the rest are the intermediaries.
 */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}
