import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const [row] = await db
    .select({
      handle: users.handle,
      carries: users.carries,
      note: users.note,
      email: users.email,
      joinedAt: users.joinedAt,
    })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  return NextResponse.json({ ...row, joinedAt: row.joinedAt.toISOString() });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const values: Partial<typeof users.$inferInsert> = {};

  if (typeof body.handle === "string") {
    const handle = normalizeHandle(body.handle);
    if (handle.length < 3)
      return NextResponse.json({ error: "Handles need at least 3 characters." }, { status: 400 });
    if (handle !== user.handle) {
      const taken = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.handle, handle))
        .limit(1);
      if (taken.length)
        return NextResponse.json({ error: "That handle is already in use." }, { status: 409 });
      values.handle = handle;
    }
  }

  if (Array.isArray(body.carries))
    values.carries = body.carries
      .map((c: unknown) => String(c).toLowerCase().trim())
      .filter(Boolean)
      .slice(0, 8);

  if (typeof body.note === "string") values.note = body.note.trim().slice(0, 280);

  if (Object.keys(values).length) {
    await db.update(users).set(values).where(eq(users.id, user.id));
  }

  const [updated] = await db
    .select({
      handle: users.handle,
      carries: users.carries,
      note: users.note,
      email: users.email,
      joinedAt: users.joinedAt,
    })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  return NextResponse.json({ profile: updated });
}

function normalizeHandle(raw: string) {
  const base = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
  return base || "quiet_one";
}
