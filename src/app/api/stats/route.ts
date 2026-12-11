import { NextResponse } from "next/server";
import { eq, sql, count, and, inArray } from "drizzle-orm";
import { db } from "@/db";
import { memberships, posts, reactions, replies, circles, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const [stories] = await db
    .select({ n: count(posts.id) })
    .from(posts)
    .where(eq(posts.userId, user.id));

  const [replyRows] = await db
    .select({ n: count(replies.id) })
    .from(replies)
    .where(eq(replies.userId, user.id));

  const myPosts = await db.select({ id: posts.id }).from(posts).where(eq(posts.userId, user.id));
  let heldReceived = 0;
  if (myPosts.length) {
    const [held] = await db
      .select({ n: sql<number>`coalesce(sum(${posts.heldCount}),0)::int` })
      .from(posts)
      .where(inArray(posts.id, myPosts.map((p) => p.id)));
    heldReceived = held?.n ?? 0;
  }

  const [circ] = await db
    .select({ n: count(memberships.id) })
    .from(memberships)
    .where(eq(memberships.userId, user.id));

  const [given] = await db
    .select({ n: count(reactions.id) })
    .from(reactions)
    .where(eq(reactions.userId, user.id));

  const [circleCount] = await db.select({ n: count(circles.id) }).from(circles);
  const [wallCount] = await db.select({ n: count(users.id) }).from(users);

  return NextResponse.json({
    stories: stories.n,
    replies: replyRows.n,
    heldReceived,
    heldGiven: given.n,
    circles: circ.n,
    circleTotal: circleCount.n,
    members: wallCount.n,
  });
}
