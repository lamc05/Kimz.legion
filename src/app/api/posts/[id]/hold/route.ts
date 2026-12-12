import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { posts, reactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/id";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Toggle the "I've been here" solidarity mark. Idempotent. */
export async function POST(req: Request, { params }: Ctx) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const [post] = await db.select({ id: posts.id, held: posts.heldCount }).from(posts).where(eq(posts.id, id)).limit(1);
  if (!post) return NextResponse.json({ error: "That story is gone." }, { status: 404 });

  const existing = await db
    .select({ id: reactions.id })
    .from(reactions)
    .where(and(eq(reactions.postId, id), eq(reactions.userId, user.id)))
    .limit(1);

  let held: boolean;
  if (existing.length) {
    await db.delete(reactions).where(eq(reactions.id, existing[0].id));
    held = false;
  } else {
    await db.insert(reactions).values({ postId: id, userId: user.id });
    held = true;
  }

  const [updated] = await db
    .update(posts)
    .set({
      heldCount: sql`${posts.heldCount} + ${held ? 1 : -1}`,
      updatedAt: new Date(),
    })
    .where(eq(posts.id, id))
    .returning({ heldCount: posts.heldCount });

  return NextResponse.json({ held, heldCount: updated.heldCount ?? 0 });
}
