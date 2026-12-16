import { NextResponse } from "next/server";
import { count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { media, posts, users } from "@/db/schema";
import { adminRoute, audit } from "@/lib/admin";
import { isUuid } from "@/lib/id";

export const dynamic = "force-dynamic";

/**
 * Media library.
 *
 * Storage is the one part of the app that grows with every byte a member
 * uploads, so the panel reports it rather than assuming it is free.
 */
export async function GET(req: Request) {
  return adminRoute(req, async () => {
    const url = new URL(req.url);
    const kind = url.searchParams.get("kind") ?? "";
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 50), 200);
    const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);

    const where = [];
    if (kind && ["image", "audio", "video"].includes(kind))
      where.push(eq(media.kind, kind as never));

    const rows = await db
      .select({
        id: media.id,
        kind: media.kind,
        url: media.url,
        mimeType: media.mimeType,
        bytes: media.bytes,
        alt: media.alt,
        createdAt: media.createdAt,
        postId: media.postId,
        poster: users.handle,
        postTitle: posts.title,
        orphan: sql<boolean>`(${media.postId} is null)`,
      })
      .from(media)
      .innerJoin(users, eq(media.uploaderId, users.id))
      .leftJoin(posts, eq(media.postId, posts.id))
      .where(where.length ? (where[0] as never) : undefined)
      .orderBy(desc(media.createdAt))
      .limit(limit)
      .offset(offset);

    const [usage] = await db
      .select({
        bytes: sql<number>`coalesce(sum(${media.bytes}),0)::bigint`,
        files: count(media.id),
        orphans: sql<number>`count(*) filter (where ${media.postId} is null)::int`,
        images: sql<number>`count(*) filter (where ${media.kind} = 'image')::int`,
        audio: sql<number>`count(*) filter (where ${media.kind} = 'audio')::int`,
        video: sql<number>`count(*) filter (where ${media.kind} = 'video')::int`,
      })
      .from(media);

    return NextResponse.json({
      items: rows.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })),
      usage: {
        bytes: Number(usage?.bytes ?? 0),
        files: usage?.files ?? 0,
        orphans: usage?.orphans ?? 0,
        images: usage?.images ?? 0,
        audio: usage?.audio ?? 0,
        video: usage?.video ?? 0,
        gigabytes: ((Number(usage?.bytes ?? 0) || 0) / 1024 ** 3).toFixed(3),
      },
    });
  });
}

/** Delete an upload and its bytes. */
export async function DELETE(req: Request) {
  return adminRoute(req, async (admin) => {
    const url = new URL(req.url);
    const id = url.searchParams.get("id") ?? "";
    if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const [existing] = await db
      .select({
        id: media.id,
        url: media.url,
        pathname: media.pathname,
        bytes: media.bytes,
        kind: media.kind,
        postId: media.postId,
      })
      .from(media)
      .where(eq(media.id, id))
      .limit(1);
    if (!existing)
      return NextResponse.json({ error: "That file is gone." }, { status: 404 });

    await db.delete(media).where(eq(media.id, id));

    let purged = false;
    try {
      const { del } = await import("@vercel/blob");
      await del(existing.pathname);
      purged = true;
    } catch {
      /* the row is gone either way; an orphaned blob is recoverable */
    }

    await audit(
      admin.id,
      "media.delete",
      `${existing.kind} ${existing.bytes} bytes${existing.postId ? "" : " (pending)"}${purged ? " · bytes purged" : " · bytes remain in storage"}`,
      { type: "media", id },
    );

    return NextResponse.json({ ok: true, purged });
  });
}
