/**
 * Fixed-window rate limiting for the authentication endpoints.
 *
 * Sign in / sign up are the only unauthenticated write paths in the app, so
 * they are the only ones that need throttling. Attempts are tracked in memory
 * per process — correct for a single Node instance, which is how this app is
 * deployed. Behind multiple replicas, swap this for a shared store
 * (Redis, or the `login_attempts` table) without changing the call sites.
 */

type Bucket = { count: number; resetAt: number };

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_PER_IP = 40;
const MAX_PER_IDENTIFIER = 8;

const buckets = new Map<string, Bucket>();

/** Bounded so a long-running process cannot grow this without limit. */
const MAX_BUCKETS = 10_000;

function hit(key: string, max: number, now: number): boolean {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    if (buckets.size > MAX_BUCKETS) buckets.clear();
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  existing.count += 1;
  return existing.count <= max;
}

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/** Returns `null` when allowed, or a message to return to the caller. */
export function checkAuthRate(req: Request, identifier: string): string | null {
  const now = Date.now();
  const ip = clientIp(req);
  const key = `ip:${ip}`;
  const idKey = `id:${identifier.toLowerCase()}`;

  if (!hit(key, MAX_PER_IP, now))
    return "Too many attempts from this device. Try again in a few minutes.";
  if (!hit(idKey, MAX_PER_IDENTIFIER, now))
    return "Too many attempts for that account. Try again in a few minutes.";

  return null;
}

/** Test/admin helper — clears state between runs. */
export function resetRateLimit() {
  buckets.clear();
}
