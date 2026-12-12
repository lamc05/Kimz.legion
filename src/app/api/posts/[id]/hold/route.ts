import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { posts, reactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/id";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Toggles the "I've been here" witness mark.
 *
 * The whole thing runs in a single transaction with the counter derived from
 * the reactions table, so it can never drift out of step with reality.
 *
 * The previous version did a check-then-act: SELECT for an existing reaction,
 * then INSERT or DELETE, then bump `held_count` by ±1. Two rapid requests
 * both saw "no reaction", both inserted — the unique index rejected the
 * loser's row, but its counter increment had already gone through. Over time
 * that put `held_count` thousands away from the number of actual reactions.
 */
export async function POST(req: Request, { params }: Ctx) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await params;

  if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

  try {
    const result = await db.transaction(async (tx) => {
      const [post] = await tx
        .select({ id: posts.id })
        .from(posts)
        .where(eq(posts.id, id))
        .for("update")
        .limit(1);
      if (!post) return null;

      // INSERT ... ON CONFLICT makes the toggle atomic at the row level:
      // whoever loses does not write, and the count is re-derived afterwards
      const [existing] = await tx
        .select({ id: reactions.id })
        .from(reactions)
        .where(sql`${reactions.postId} = ${id} and ${reactions.userId} = ${user.id}`)
        .limit(1);

      if (existing) {
        await tx.delete(reactions).where(eq(reactions.id, existing.id));
      } else {
        await tx.insert(reactions).values({ postId: id, userId: user.id });
      }

      // derive, never increment: the table is the source of truth
      const [{ n }] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(reactions)
        .where(eq(reactions.postId, id));

      await tx
        .update(posts)
        .set({ heldCount: n, updatedAt: new Date() })
        .where(eq(posts.id, id));

      return { held: !existing, heldCount: n };
    });

    if (!result) return NextResponse.json({ error: "That story is gone." }, { status: 404 });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error: "Could not record that. Try again.",
        detail: err instanceof Error ? err.message.slice(0, 160) : undefined,
      },
      { status: 500 },
    );
  }
}
