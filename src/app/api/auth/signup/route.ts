import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { analyticsDaily, users } from "@/db/schema";
import { createSession, hashPassword, normalizeHandle, requestIsHttps } from "@/lib/auth";
import { allocateUser } from "@/lib/allocate";
import { ensureSeeded } from "@/lib/seed";
import { checkAuthRate, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const rawHandle = String(body.handle ?? "").trim();
  // an empty handle is fine — give them one rather than blocking the signup
  const requested =
    rawHandle === ""
      ? `voice_${Math.floor(Math.random() * 9000 + 1000)}`
      : normalizeHandle(rawHandle);

  // throttle before doing any work — this is an unauthenticated write path
  const throttled = await checkAuthRate(req, email || clientIp(req));
  if (throttled) return NextResponse.json({ error: throttled }, { status: 429 });

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return NextResponse.json({ error: "That email does not look right." }, { status: 400 });
  if (password.length < 8)
    return NextResponse.json({ error: "Password needs at least 8 characters." }, { status: 400 });
  if (requested.length < 3)
    return NextResponse.json(
      { error: "Pick an anonymous handle of at least 3 characters." },
      { status: 400 },
    );

  await ensureSeeded();

  let user: { id: string; handle: string } | undefined;
  const created = await allocateUser({ handle: requested, email, passwordHash: await hashPassword(password) });
  if (!created.ok) {
    return NextResponse.json(
      { error: created.reason === "email_taken" ? "That email is already on the wall." : "Could not create your account right now." },
      { status: created.reason === "email_taken" ? 409 : 503 },
    );
  }
  user = { id: created.id, handle: created.handle };
  if (!user) {
    return NextResponse.json(
      { error: "Could not allocate a handle right now. Please try again." },
      { status: 503 },
    );
  }

  // record the conversion against the source that produced it, so the traffic
  // report answers the only question that matters: did this source bring
  // someone who actually joined?
  await recordSignup(body);

  const token = await createSession(user.id, requestIsHttps(req));
  return NextResponse.json({ ok: true, handle: user.handle, token });
}

/**
 * Attributes a new member to the source that referred them.
 *
 * The browser sends `ref` — a member handle from a shared link, or the
 * referring hostname. It is validated to handle shape before it is stored, so
 * a crafted value cannot inject anything, and a failure here never blocks the
 * account from being created.
 */
async function recordSignup(body: Record<string, unknown>): Promise<void> {
  try {
    // the body has already been read by the handler above, so it is passed
    // through — a Request stream can only be consumed once
    const raw = String(body.ref ?? "").slice(0, 200);

    let referrer = "direct";
    if (raw.startsWith("member:")) {
      const handle = raw.slice(7);
      referrer = /^[a-z0-9_]{2,24}$/i.test(handle) ? raw : "direct";
    } else if (raw) {
      try {
        const host = new URL(raw).hostname;
        referrer = host.endsWith(".kimzlegion.dpdns.org") ? "direct" : host.slice(0, 200);
      } catch {
        referrer = "direct";
      }
    }

    const now = new Date();
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    await db
      .insert(analyticsDaily)
      .values({ day, path: "/enter", referrer, signups: 1, updatedAt: now })
      .onConflictDoUpdate({
        target: [analyticsDaily.day, analyticsDaily.path, analyticsDaily.referrer],
        set: { signups: sql`${analyticsDaily.signups} + 1`, updatedAt: now },
      });
  } catch {
    // attribution must never block the account it is attributing
  }
}
