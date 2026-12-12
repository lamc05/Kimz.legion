import { lt } from "drizzle-orm";
import { db } from "@/db";
import { sessions } from "@/db/schema";

/**
 * Housekeeping that runs at most once per hour per instance.
 *
 * Expired sessions are deleted rather than left to accumulate: every sign-in
 * inserts a row, so an app with steady traffic grows the table without bound
 * unless something removes rows whose expiry has passed.
 *
 * Kept in-process rather than a cron because it is cheap (one indexed
 * statement) and idempotent — running it twice is harmless.
 */
const globalForMaintenance = globalThis as typeof globalThis & {
  __klLastMaintenance?: number;
};

const HOUR = 60 * 60 * 1000;

export function runMaintenance(): void {
  const last = globalForMaintenance.__klLastMaintenance ?? 0;
  const now = Date.now();
  if (now - last < HOUR) return;
  globalForMaintenance.__klLastMaintenance = now;

  // fire and forget: a failure here must never break the request that
  // happened to trigger it
  void db.delete(sessions).where(lt(sessions.expiresAt, new Date())).catch(() => undefined);
}
