import { sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";
import { clientIp } from "./ip";

/**
 * Fixed-window rate limiting for the authentication endpoints.
 *
 * State lives in Postgres rather than memory, because on serverless each
 * function instance keeps its own Map — a limit of 8 attempts becomes 8 × N
 * instances, and a cold start wipes it entirely. A database row is shared by
 * every instance, so the limit means what it says.
 *
 * Cost: one write per attempt, only on the two unauthenticated auth
 * endpoints. Everything else is untouched.
 */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_IP = 40;
const MAX_PER_IDENTIFIER = 8;

/** Counts this attempt atomically and returns the resulting bucket. */
async function hit(key: string, now: Date): Promise<{ count: number; resetAt: Date }> {
  const resetAt = new Date(now.getTime() + WINDOW_MS);

  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, resetAt })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.resetAt} > ${now.toISOString()}::timestamptz
                       then ${rateLimits.count} + 1 else 1 end`,
        resetAt: sql`greatest(${rateLimits.resetAt}, ${resetAt.toISOString()}::timestamptz)`,
      },
    })
    .returning({ count: rateLimits.count, resetAt: rateLimits.resetAt });

  return { count: row?.count ?? 1, resetAt: row?.resetAt ?? resetAt };
}

/**
 * Returns `null` when the attempt is allowed, or a message to send back.
 * Records the attempt either way.
 */
export async function checkAuthRate(
  req: Request,
  identifier: string,
): Promise<string | null> {
  const now = new Date();
  const id = identifier.toLowerCase();

  const [byIp, byId] = await Promise.all([
    hit(`ip:${clientIp(req)}`, now),
    hit(`id:${id}`, now),
  ]);

  if (byIp.count > MAX_PER_IP) {
    return "Too many attempts from this device. Try again in a few minutes.";
  }
  if (byId.count > MAX_PER_IDENTIFIER) {
    return "Too many attempts for that account. Try again in a few minutes.";
  }

  return null;
}

export { clientIp };
