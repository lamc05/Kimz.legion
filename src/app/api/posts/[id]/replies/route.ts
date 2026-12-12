import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { posts, replies } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/id";
import { getPostById } from "@/lib/queries";
import { notifications } from "@/db/schema";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const post = await getPostById(id, user.id);
  if (!post) return NextResponse.json({ error: "That story is gone." }, { status: 404 });
  return NextResponse.json({ post });
}

export async function POST(req: Request, { params }: Ctx) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await params;

  const body = await req.json().catch(() => null);
  const text = String(body?.body ?? "").trim();
  if (text.length < 2)
    return NextResponse.json({ error: "Say a little more than that." }, { status: 400 });

  const [post] = await db.select({ id: posts.id }).from(posts).where(eq(posts.id, id)).limit(1);
  if (!post) return NextResponse.json({ error: "That story is gone." }, { status: 404 });

  await db.insert(replies).values({ postId: id, userId: user.id, body: text.slice(0, 2000) });

  // tell the author someone answered — never tell them who you are in real life
  const [author] = await db
    .select({ userId: posts.userId })
    .from(posts)
    .where(eq(posts.id, id))
    .limit(1);
  if (author && author.userId !== user.id) {
    await db.insert(notifications).values({
      userId: author.userId,
      actorId: user.id,
      postId: id,
      kind: "reply",
    });
  }

  const full = await getPostById(id, user.id);
  return NextResponse.json({ post: full }, { status: 201 });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  return NextResponse.json({ error: "Use /api/replies/[id]." }, { status: 400 });
}


