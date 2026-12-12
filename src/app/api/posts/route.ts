import { NextResponse } from "next/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { isUuid } from "@/lib/id";
import { db } from "@/db";
import { media as mediaTable, posts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { getFeed, getPostById, type FeedScope } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  await ensureSeeded();

  const url = new URL(req.url);
  const scopeParam = url.searchParams.get("scope") ?? "wall";
  const sort = url.searchParams.get("sort") === "held" ? "held" : "latest";
  const q = url.searchParams.get("q") ?? "";

  let scope: FeedScope = { kind: "wall" };
  if (scopeParam === "mine") scope = { kind: "mine" };
  else if (scopeParam.startsWith("circle:"))
    scope = { kind: "circle", slug: scopeParam.slice(7) };
  else if (scopeParam === "search" && q.trim()) scope = { kind: "search", q };

  const data = await getFeed(scope, { sort, viewerId: user.id });
  return NextResponse.json({ posts: data });
}

export async function POST(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const title = String(body.title ?? "").trim().slice(0, 140);
  const text = String(body.body ?? "").trim();
  const tags = Array.isArray(body.tags)
    ? body.tags.map((t: unknown) => String(t).toLowerCase().trim()).filter(Boolean).slice(0, 5)
    : [];
  const warning = !!body.warning;
  const warningLabel = warning
    ? String(body.warningLabel ?? "").trim().slice(0, 60) || "content note"
    : "";
  const circleId = body.circleId ? String(body.circleId) : null;

  if (text.length < 20)
    return NextResponse.json({ error: "Give it at least 20 characters. It can be rough." }, { status: 400 });

  const [row] = await db
    .insert(posts)
    .values({
      userId: user.id,
      circleId,
      title,
      body: text,
      tags,
      warning,
      warningLabel,
    })
    .returning({ id: posts.id });

  // claim any pending uploads this member owns — never someone else's
  // keep only well-formed ids: a malformed one would make Postgres throw a
  // malformed-UUID syntax error inside the update, surfacing as a 500
  const mediaIds = Array.isArray(body.mediaIds)
    ? body.mediaIds.map((m: unknown) => String(m)).filter(isUuid).slice(0, 4)
    : [];
  if (mediaIds.length) {
    await db
      .update(mediaTable)
      .set({ postId: row.id })
      .where(and(
        inArray(mediaTable.id, mediaIds),
        eq(mediaTable.uploaderId, user.id),
        sql`${mediaTable.postId} is null`,
      ));
  }

  const post = await getPostById(row.id, user.id);
  return NextResponse.json({ post }, { status: 201 });
}
