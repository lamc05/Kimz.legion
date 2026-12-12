import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, normalizeHandle, requestIsHttps } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { exchangeCode, googleConfigured } from "@/lib/google";
import { canonicalOrigin } from "@/lib/origin";

export const dynamic = "force-dynamic";

const STATE_COOKIE = "kl_oauth_state";
const CONFIRM_COOKIE = "kl_entered";

function fail(origin: string, reason: string) {
  const base = origin.replace(/\/+$/, "");
  const res = NextResponse.redirect(`${base}/enter?error=${encodeURIComponent(reason)}`, 302);
  res.cookies.set(STATE_COOKIE, "", { maxAge: 0, path: "/" });
  return res;
}

/**
 * Step 2 of Sign in with Google.
 *
 * Order matters: validate `state` before spending the code (CSRF), then
 * resolve the account — by Google subject id first, then by email, then a
 * brand-new anonymous member — then issue an ordinary session. From here the
 * rest of the app cannot tell a Google sign-in from a password sign-in.
 */
export async function GET(req: Request) {
  const origin = await canonicalOrigin();
  const base = origin.replace(/\/+$/, "");
  const url = new URL(req.url);

  if (!googleConfigured()) return fail(origin, "google_not_configured");

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return fail(origin, oauthError === "access_denied" ? "cancelled" : oauthError);
  }

  const store = await cookies();
  const expected = store.get(STATE_COOKIE)?.value;
  store.delete(STATE_COOKIE); // consume it so a code cannot be replayed

  if (!code || !state || !expected || state !== expected) {
    return fail(origin, "state_mismatch");
  }

  const profile = await exchangeCode(origin, code);
  if (!profile) return fail(origin, "google_rejected");

  await ensureSeeded();

  // 1. already linked to this Google account?
  let [user] = await db
    .select({ id: users.id, handle: users.handle })
    .from(users)
    .where(eq(users.googleId, profile.sub))
    .limit(1);

  // 2. same email used with a password before? link it rather than duplicate
  if (!user) {
    const [byEmail] = await db
      .select({ id: users.id, handle: users.handle, googleId: users.googleId })
      .from(users)
      .where(eq(users.email, profile.email))
      .limit(1);

    if (byEmail) {
      if (!byEmail.googleId) {
        await db
          .update(users)
          .set({ googleId: profile.sub })
          .where(eq(users.id, byEmail.id));
      }
      user = { id: byEmail.id, handle: byEmail.handle };
    }
  }

  // 3. brand-new anonymous member — Google's name is never used as the handle
  if (!user) {
    let handle = normalizeHandle(`g_${profile.sub.slice(0, 10)}`);
    const clash = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.handle, handle))
      .limit(1);
    if (clash.length) handle = `${handle}_${Math.floor(Math.random() * 900 + 100)}`;

    const [created] = await db
      .insert(users)
      .values({
        email: profile.email,
        passwordHash: "", // password login is disabled for this account
        handle,
        googleId: profile.sub,
        note: "",
      })
      .returning({ id: users.id, handle: users.handle });

    user = { id: created.id, handle: created.handle };
  }

  const token = await createSession(user.id, requestIsHttps(req));

  // where to land after signing in
  const dest = url.searchParams.get("next");
  const target =
    dest && dest.startsWith("/") && !dest.startsWith("/enter") && dest !== "/"
      ? dest
      : "/wall";

  const res = NextResponse.redirect(`${base}${target}`, 302);

  // Route handlers cannot touch sessionStorage, so the confirmation travels as
  // a short-lived cookie that EnterToast reads and clears after navigation.
  res.cookies.set(STATE_COOKIE, "", { maxAge: 0, path: "/" });
  res.cookies.set(CONFIRM_COOKIE, "Signed in with Google.", {
    httpOnly: false,
    path: "/",
    maxAge: 60,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
  });
  return res;
}
