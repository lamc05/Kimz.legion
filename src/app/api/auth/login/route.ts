import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, verifyPassword, hashPassword, requestIsHttps } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { checkAuthRate, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");

  if (!email || !password)
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });

  // throttle before touching the database — sign in is unauthenticated
  const throttled = await checkAuthRate(req, email || clientIp(req));
  if (throttled) return NextResponse.json({ error: throttled }, { status: 429 });

  await ensureSeeded();

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  // always run the comparison so a missing account and a wrong password take
  // the same time and path — no user enumeration
  const valid = user ? await verifyPassword(password, user.passwordHash) : await hashPassword("x");
  if (!user || !valid)
    return NextResponse.json({ error: "Email and password do not match." }, { status: 401 });

  const token = await createSession(user.id, requestIsHttps(req));
  return NextResponse.json({ ok: true, handle: user.handle, token });
}
