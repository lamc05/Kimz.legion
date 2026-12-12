import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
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

  const token = await createSession(user.id, requestIsHttps(req));
  return NextResponse.json({ ok: true, handle: user.handle, token });
}
