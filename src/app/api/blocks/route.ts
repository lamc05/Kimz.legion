import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { blocks, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { isUuid } from "@/lib/id";

export const dynamic = "force-dynamic";

/**
 * Blocking.
 *
 * Google Play requires in-app blocking for any app with user-generated
 * content. Blocking here hides the blocker from the blocked member's slips
 * and replies, and hides theirs from the blocker's — it does not delete
 * anything, so the wall keeps its record intact.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  await ensureSeeded();

  const body = await req.json().catch(() => null);
  const targetId = String(body?.userId ?? "");
  if (!isUuid(targetId))
    return NextResponse.json({ error: "That member is gone." }, { status: 404 });
  if (targetId === user.id)
    return NextResponse.json({ error: "You cannot block yourself." }, { status: 400 });

  const [target] = await db
    .select({ id: users.id, handle: users.handle })
    .from(users)
    .where(eq(users.id, targetId))
    .limit(1);
  if (!target)
    return NextResponse.json({ error: "That member is gone." }, { status: 404 });

  const existing = await db
    .select({ id: blocks.id })
    .from(blocks)
    .where(and(eq(blocks.blockerId, user.id), eq(blocks.blockedId, targetId)))
    .limit(1);

  let blocked: boolean;
  if (existing.length) {
    await db.delete(blocks).where(eq(blocks.id, existing[0].id));
    blocked = false;
  } else {
    await db.insert(blocks).values({ blockerId: user.id, blockedId: targetId });
    blocked = true;
  }

  return NextResponse.json({ blocked, handle: target.handle });
}

/** Everyone the signed-in member has blocked. */
export async function GET(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const rows = await db
    .select({ id: users.id, handle: users.handle, createdAt: blocks.createdAt })
    .from(blocks)
    .innerJoin(users, eq(blocks.blockedId, users.id))
    .where(eq(blocks.blockerId, user.id))
    .orderBy(blocks.createdAt);

  return NextResponse.json({
    blocked: rows.map((r) => ({ handle: r.handle, at: r.createdAt.toISOString() })),
  });
}
