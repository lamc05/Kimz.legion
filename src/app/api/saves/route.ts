import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { posts, saves } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Toggle "keep this slip" — the private pocket. Idempotent. */
export async function POST(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const postId = String(body?.postId ?? "");
  if (!postId) return NextResponse.json({ error: "Missing story." }, { status: 400 });

  const [post] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(eq(posts.id, postId))
    .limit(1);
  if (!post) return NextResponse.json({ error: "That story is gone." }, { status: 404 });

  const existing = await db
    .select({ id: saves.id })
    .from(saves)
    .where(and(eq(saves.postId, postId), eq(saves.userId, user.id)))
    .limit(1);

  let saved: boolean;
  if (existing.length) {
    await db.delete(saves).where(eq(saves.id, existing[0].id));
    saved = false;
  } else {
    await db.insert(saves).values({ postId, userId: user.id });
    saved = true;
  }

  return NextResponse.json({ saved });
}
