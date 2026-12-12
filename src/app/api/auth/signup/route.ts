import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, hashPassword, normalizeHandle, requestIsHttps } from "@/lib/auth";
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

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing.length)
    return NextResponse.json({ error: "That email is already on the wall." }, { status: 409 });

  let handle = requested;
  const taken = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.handle, handle))
    .limit(1);
  if (taken.length) handle = `${requested}_${Math.floor(Math.random() * 900 + 100)}`;

  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword(password), handle })
    .returning({ id: users.id, handle: users.handle });

  const token = await createSession(user.id, requestIsHttps(req));
  return NextResponse.json({ ok: true, handle: user.handle, token });
}
