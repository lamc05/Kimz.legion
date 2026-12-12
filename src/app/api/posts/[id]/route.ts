import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { media as mediaTable, posts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/id";
import { getPostById } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const values: Partial<typeof posts.$inferInsert> = {};
  if (typeof body.title === "string") values.title = body.title.trim().slice(0, 140);
  if (typeof body.body === "string") {
    const text = body.body.trim();
    if (text.length < 20)
      return NextResponse.json({ error: "Give it at least 20 characters." }, { status: 400 });
    values.body = text;
  }
  if (Array.isArray(body.tags))
    values.tags = body.tags
      .map((t: unknown) => String(t).toLowerCase().trim())
      .filter(Boolean)
      .slice(0, 5);
  if (typeof body.warning === "boolean") {
    values.warning = body.warning;
    values.warningLabel = body.warning
      ? String(body.warningLabel ?? "").trim().slice(0, 60) || "content note"
      : "";
  }
  if (body.circleId !== undefined)
    values.circleId = body.circleId ? String(body.circleId) : null;

  const [row] = await db
    .update(posts)
    .set({ ...values, updatedAt: new Date() })
    .where(and(eq(posts.id, id), eq(posts.userId, user.id)))
    .returning({ id: posts.id });

  if (!row) return NextResponse.json({ error: "Not your story." }, { status: 403 });
  return NextResponse.json({ post: await getPostById(id, user.id) });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

  // collect the blobs first: the cascade delete removes the rows
  const files = await db
    .select({ pathname: mediaTable.pathname })
    .from(mediaTable)
    .where(eq(mediaTable.postId, id));

  const [row] = await db
    .delete(posts)
    .where(and(eq(posts.id, id), eq(posts.userId, user.id)))
    .returning({ id: posts.id });

  if (!row) return NextResponse.json({ error: "Not your story." }, { status: 403 });

  // remove the stored bytes too, so deleting a story does not orphan files
  if (files.length) {
    try {
      const { del } = await import("@vercel/blob");
      await Promise.allSettled(files.map((f) => del(f.pathname)));
    } catch {
      /* storage cleanup is best-effort; the story itself is gone */
    }
  }

  return NextResponse.json({ ok: true });
}
