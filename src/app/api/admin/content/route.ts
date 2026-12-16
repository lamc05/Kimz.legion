import { NextResponse } from "next/server";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { media, posts, replies, users } from "@/db/schema";
import { adminRoute, audit } from "@/lib/admin";
import { isUuid } from "@/lib/id";

export const dynamic = "force-dynamic";

/** Stories and replies, newest first, with the flags a reviewer needs. */
export async function GET(req: Request) {
  return adminRoute(req, async () => {
    const url = new URL(req.url);
    const kind = url.searchParams.get("kind") ?? "posts";
    const q = url.searchParams.get("q")?.trim() ?? "";
    const flagged = url.searchParams.get("flagged") === "1";
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 50), 200);
    const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);

    if (kind === "replies") {
      const where = [];
      if (q) where.push(sql`lower(${replies.body}) like ${`%${q.toLowerCase()}%`}`);

      const rows = await db
        .select({
          id: replies.id,
          body: replies.body,
          createdAt: replies.createdAt,
          author: users.handle,
          postId: replies.postId,
          reportCount: sql<number>`(select count(*) from reports r where r.target_id = ${replies.id})::int`,
        })
        .from(replies)
        .innerJoin(users, eq(replies.userId, users.id))
        .where(where.length ? and(...(where as never[])) : undefined)
        .orderBy(desc(replies.createdAt))
        .limit(limit)
        .offset(offset);

      const [totals] = await db.select({ n: count(replies.id) }).from(replies);
      return NextResponse.json({
        kind,
        items: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
        total: totals?.n ?? 0,
      });
    }

    const where = [];
    if (q) {
      const like = `%${q.toLowerCase()}%`;
      where.push(
        sql`lower(${posts.title}) like ${like} or lower(${posts.body}) like ${like} or lower(${users.handle}) like ${like}`,
      );
    }
    if (flagged) where.push(sql`${posts.warning} = true`);

    const rows = await db
      .select({
        id: posts.id,
        title: posts.title,
        body: posts.body,
        tags: posts.tags,
        warning: posts.warning,
        warningLabel: posts.warningLabel,
        held: posts.heldCount,
        createdAt: posts.createdAt,
        author: users.handle,
        mediaCount: sql<number>`(select count(*) from media m where m.post_id = ${posts.id})::int`,
        replyCount: sql<number>`(select count(*) from replies r where r.post_id = ${posts.id})::int`,
        reportCount: sql<number>`(select count(*) from reports rp where rp.target_id = ${posts.id})::int`,
      })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.id))
      .where(where.length ? and(...(where as never[])) : undefined)
      .orderBy(desc(posts.createdAt))
      .limit(limit)
      .offset(offset);

    const [totals] = await db.select({ n: count(posts.id) }).from(posts);
    const [flaggedCount] = await db
      .select({ n: count(posts.id) })
      .from(posts)
      .where(eq(posts.warning, true));

    return NextResponse.json({
      kind,
      items: rows.map((r) => ({
        ...r,
        body: r.body.slice(0, 600),
        createdAt: r.createdAt.toISOString(),
      })),
      total: totals?.n ?? 0,
      flagged: flaggedCount?.n ?? 0,
    });
  });
}

/** Delete a story (and its replies, media rows and blobs). */
export async function DELETE(req: Request) {
  return adminRoute(req, async (admin) => {
    const url = new URL(req.url);
    const kind = url.searchParams.get("kind") ?? "posts";
    const id = url.searchParams.get("id") ?? "";
    if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

    if (kind === "replies") {
      const [existing] = await db
        .select({ id: replies.id, author: users.handle, body: replies.body })
        .from(replies)
        .innerJoin(users, eq(replies.userId, users.id))
        .where(eq(replies.id, id))
        .limit(1);
      if (!existing)
        return NextResponse.json({ error: "That reply is gone." }, { status: 404 });

      await db.delete(replies).where(eq(replies.id, id));
      await audit(admin.id, "reply.delete", `by @${existing.author}: ${existing.body.slice(0, 120)}`, {
        type: "reply",
        id,
      });
      return NextResponse.json({ ok: true });
    }

    const [existing] = await db
      .select({ id: posts.id, title: posts.title, author: users.handle })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.id))
      .where(eq(posts.id, id))
      .limit(1);
    if (!existing)
      return NextResponse.json({ error: "That story is gone." }, { status: 404 });

    const files = await db
      .select({ pathname: media.pathname })
      .from(media)
      .where(eq(media.postId, id));

    await db.delete(posts).where(eq(posts.id, id));

    if (files.length) {
      try {
        const { del } = await import("@vercel/blob");
        await Promise.allSettled(files.map((f) => del(f.pathname)));
      } catch {
        /* storage cleanup is best-effort */
      }
    }

    await audit(
      admin.id,
      "post.delete",
      `"${existing.title}" by @${existing.author} (${files.length} file(s) purged)`,
      { type: "post", id },
    );

    return NextResponse.json({ ok: true, filesRemoved: files.length });
  });
}

/** Bulk delete — the queue is the one place one-at-a-time is painful. */
export async function PUT(req: Request) {
  return adminRoute(req, async (admin) => {
    const body = await req.json().catch(() => null);
    const ids: string[] = Array.isArray(body?.ids) ? body.ids.map(String) : [];
    const kind = String(body?.kind ?? "posts");

    if (!ids.length || ids.length > 100)
      return NextResponse.json({ error: "Send 1–100 ids." }, { status: 400 });
    if (!ids.every(isUuid))
      return NextResponse.json({ error: "One of those ids is malformed." }, { status: 400 });

    const table = kind === "replies" ? replies : posts;
    const targets = await db
      .delete(table)
      .where(inArray(table.id, ids))
      .returning({ id: table.id });

    await audit(admin.id, `content.bulk_delete_${kind}`, `${targets.length} item(s) removed`);

    return NextResponse.json({ ok: true, removed: targets.length });
  });
}
