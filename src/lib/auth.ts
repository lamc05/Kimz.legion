import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, type User } from "@/db/schema";
import { runMaintenance } from "./maintenance";

const COOKIE = "kl_session";
const THIRTY_DAYS = 60 * 60 * 24 * 30;

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}

export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

/**
 * A `Secure` cookie is discarded by the browser when the page was loaded over
 * plain http — the session then silently vanishes and every protected route
 * bounces back to the landing page. Only mark it secure when the request that
 * created it actually arrived over https (the platform proxy sets
 * `x-forwarded-proto`).
 */
export function requestIsHttps(req: Request) {
  const forwarded = req.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Creates a real database-backed session and hands back the raw token so the
 * client can carry it too. The cookie is the primary transport; the token is
 * the fallback (see getCurrentUser).
 */
export async function createSession(userId: string, secure = false) {
  runMaintenance(); // opportunistic cleanup of expired sessions
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + THIRTY_DAYS * 1000);
  await db.insert(sessions).values({ token, userId, expiresAt });

  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    // `none` is required for the session to survive inside a sandboxed preview
    // frame, where the app is cross-site relative to its parent. `none` is only
    // valid alongside `secure`, so plain-http loads fall back to `lax`.
    sameSite: secure ? ("none" as const) : ("lax" as const),
    path: "/",
    maxAge: THIRTY_DAYS,
    secure,
  });

  return token;
}

export async function destroySession(req?: Request) {
  const store = await cookies();
  const token =
    store.get(COOKIE)?.value ?? headerToken(req) ?? null;
  if (token) {
    await db.delete(sessions).where(eq(sessions.token, token));
  }
  store.delete(COOKIE);
}

function headerToken(req?: Request) {
  if (!req) return null;
  const raw =
    req.headers.get("x-session-token") ??
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    null;
  return raw && raw.trim() ? raw.trim() : null;
}

export async function getUserByToken(token: string | null | undefined) {
  if (!token) return null;
  const rows = await db
    .select()
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return rows[0]?.users ?? null;
}

/**
 * Resolves the signed-in member.
 *
 * Primary: the `kl_session` cookie. Fallback: `x-session-token` (or an
 * Authorization bearer token) supplied by the client. The fallback matters
 * because sandboxed preview frames and cookie-blocking browsers silently drop
 * cookies — without it a perfectly valid session looks like "please sign in
 * again" on every page.
 */
export async function getCurrentUser(req?: Request): Promise<User | null> {
  const store = await cookies();
  const fromCookie = await getUserByToken(store.get(COOKIE)?.value);
  if (fromCookie) return fromCookie;
  return getUserByToken(headerToken(req));
}

export function normalizeHandle(raw: string) {
  const base = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
  return base || "quiet_one";
}
