import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, normalizeHandle, requestIsHttps } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { firebaseConfigured, verifyFirebaseIdToken } from "@/lib/firebase";

export const dynamic = "force-dynamic";

/**
 * Human wording for each verification failure. The codes come from the
 * verifier itself, so a failed sign-in reports *why* instead of a generic
 * message — this is how the last outage was diagnosed in one round instead
 * of five.
 */
const REASONS: Record<string, string> = {
  not_configured: "Firebase sign-in is not configured on this deployment.",
  missing_token: "No Google credential arrived. Please try again.",
  rejected: "Google rejected that sign-in credential.",
  no_account: "Google verified the token but returned no account.",
  email_unverified:
    "Your Google account's email is not verified. Verify it with Google, then try again.",
  network: "Could not reach Google to verify the sign-in.",
};

/** Codes we are happy to echo back — never raw provider internals. */
const SAFE_CODES = new Set([
  "not_configured",
  "missing_token",
  "rejected",
  "no_account",
  "email_unverified",
  "network",
]);

/**
 * Exchanges a verified Firebase ID token for a Kimz Legion session.
 *
 * Account resolution mirrors the Google callback exactly — firebase uid first,
 * then email (link rather than duplicate), then a brand-new anonymous member —
 * so one person ends up with one account no matter which door they use.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  if (!firebaseConfigured()) {
    return NextResponse.json(
      { error: REASONS.not_configured, code: "not_configured" },
      { status: 503 },
    );
  }

  const idToken = String(body.idToken ?? "");
  if (!idToken) {
    return NextResponse.json({ error: REASONS.missing_token, code: "missing_token" }, { status: 401 });
  }

  const next = typeof body.next === "string" ? body.next : "";
  const target =
    next.startsWith("/") && !next.startsWith("/enter") && next !== "/" ? next : "/wall";

  // the only step that matters — never trust the browser's claims directly
  const verdict = await verifyFirebaseIdToken(idToken);
  if (!verdict.ok) {
    const message = SAFE_CODES.has(verdict.code)
      ? (REASONS[verdict.code] ?? "Google could not verify that sign-in.")
      : "Google could not verify that sign-in.";
    return NextResponse.json(
      { error: message, code: verdict.code },
      { status: 401 },
    );
  }

  const verified = verdict.user;

  await ensureSeeded();

  // 1. already linked to this Firebase uid?
  let [user] = await db
    .select({ id: users.id, handle: users.handle })
    .from(users)
    .where(eq(users.firebaseUid, verified.uid))
    .limit(1);

  // 2. same email used before? link it rather than create a second account
  if (!user && verified.email) {
    const [byEmail] = await db
      .select({ id: users.id, handle: users.handle, firebaseUid: users.firebaseUid })
      .from(users)
      .where(eq(users.email, verified.email))
      .limit(1);

    if (byEmail) {
      if (!byEmail.firebaseUid) {
        await db
          .update(users)
          .set({ firebaseUid: verified.uid })
          .where(eq(users.id, byEmail.id));
      }
      user = { id: byEmail.id, handle: byEmail.handle };
    }
  }

  // 3. brand-new anonymous member
  if (!user) {
    let handle = normalizeHandle(`f_${verified.uid.slice(0, 10)}`);
    const clash = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.handle, handle))
      .limit(1);
    if (clash.length) handle = `${handle}_${Math.floor(Math.random() * 900 + 100)}`;

    const [created] = await db
      .insert(users)
      .values({
        email: verified.email ?? `${verified.uid}@firebase.local`,
        passwordHash: "", // password sign-in is not available for this account
        handle,
        firebaseUid: verified.uid,
        note: "",
      })
      .returning({ id: users.id, handle: users.handle });

    user = { id: created.id, handle: created.handle };
  }

  const token = await createSession(user.id, requestIsHttps(req));

  const res = NextResponse.json({ ok: true, handle: user.handle, token, target });
  res.cookies.set("kl_entered", "Signed in with Google.", {
    httpOnly: false,
    path: "/",
    maxAge: 60,
    sameSite: "lax",
    secure: requestIsHttps(req),
  });
  return res;
}
