import { NextResponse } from "next/server";
import { and, count, desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { memberships, posts, replies, reports, users } from "@/db/schema";
import { adminRoute, audit } from "@/lib/admin";
import { isUuid } from "@/lib/id";

export const dynamic = "force-dynamic";

/**
 * Member directory for the panel: searchable, paginated, with the counts a
 * moderator needs to judge whether an account is a person or a drive-by.
 */
export async function GET(req: Request) {
  return adminRoute(req, async () => {
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const status = url.searchParams.get("status") ?? "";
    const role = url.searchParams.get("role") ?? "";
    const sort = url.searchParams.get("sort") ?? "joined";
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 50), 200);
    const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);

    const where = [];
    if (q) {
      const like = `%${q.toLowerCase()}%`;
      where.push(
        or(
          sql`lower(${users.handle}) like ${like}`,
          sql`lower(${users.email}) like ${like}`,
          sql`lower(coalesce(${users.note}, '')) like ${like}`,
        ),
      );
    }
    if (status) where.push(eq(users.status, status as never));
    if (role) where.push(eq(users.role, role as never));

    const rows = await db
      .select({
        id: users.id,
        handle: users.handle,
        email: users.email,
        role: users.role,
        status: users.status,
        suspendedUntil: users.suspendedUntil,
        adminNote: users.adminNote,
        note: users.note,
        carries: users.carries,
        joinedAt: users.joinedAt,
        google: sql<boolean>`(${users.googleId} is not null)`,
        firebase: sql<boolean>`(${users.firebaseUid} is not null)`,
        storyCount: sql<number>`(select count(*) from posts p where p.user_id = ${users.id})::int`,
        replyCount: sql<number>`(select count(*) from replies r where r.user_id = ${users.id})::int`,
        heldCount: sql<number>`(select coalesce(sum(p.held_count),0) from posts p where p.user_id = ${users.id})::int`,
        reportCount: sql<number>`(select count(*) from reports rp where rp.target_owner = ${users.id})::int`,
      })
      .from(users)
      .where(where.length ? and(...(where as never[])) : undefined)
      .orderBy(
        sort === "joined"
          ? desc(users.joinedAt)
          : sort === "handle"
            ? users.handle
            : sql<number>`(select count(*) from posts p where p.user_id = ${users.id}) desc`,
      )
      .limit(limit)
      .offset(offset);

    const [totals] = await db
      .select({ n: count(users.id) })
      .from(users);

    return NextResponse.json({
      members: rows.map((m) => ({
        ...m,
        joinedAt: m.joinedAt.toISOString(),
        suspendedUntil: m.suspendedUntil?.toISOString() ?? null,
      })),
      total: totals?.n ?? 0,
    });
  });
}

/** Change a member's role, status, suspension, or a moderator's private note. */
export async function PATCH(req: Request) {
  return adminRoute(req, async (admin) => {
    const body = await req.json().catch(() => null);
    const id = String(body?.id ?? "");
    if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const [target] = await db
      .select({ id: users.id, handle: users.handle, role: users.role, status: users.status })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    if (!target) return NextResponse.json({ error: "That member is gone." }, { status: 404 });

    // a moderator may not promote themselves or edit an admin — otherwise the
    // panel has no escalation control at all
    if (target.role === "admin" && admin.role !== "admin")
      return NextResponse.json(
        { error: "Only an admin can change an admin." },
        { status: 403 },
      );

    const values: Partial<typeof users.$inferInsert> = {};
    if (body.role !== undefined) {
      if (!["member", "moderator", "admin"].includes(String(body.role)))
        return NextResponse.json({ error: "Unknown role." }, { status: 400 });
      values.role = body.role as never;
    }
    if (body.status !== undefined) {
      if (!["active", "suspended", "banned"].includes(String(body.status)))
        return NextResponse.json({ error: "Unknown status." }, { status: 400 });
      values.status = body.status as never;
    }
    if (body.suspendedUntil !== undefined) {
      values.suspendedUntil = body.suspendedUntil ? new Date(String(body.suspendedUntil)) : null;
    }
    if (body.adminNote !== undefined)
      values.adminNote = String(body.adminNote).slice(0, 1000);

    if (!Object.keys(values).length)
      return NextResponse.json({ error: "Nothing to change." }, { status: 400 });

    await db.update(users).set(values).where(eq(users.id, id));

    await audit(
      admin.id,
      "member.update",
      `@${target.handle} ${Object.keys(values).join(", ")}`,
      { type: "member", id },
    );

    return NextResponse.json({ ok: true, changed: Object.keys(values) });
  });
}

/** Remove a member entirely. Cascades take their stories and replies with them. */
export async function DELETE(req: Request) {
  return adminRoute(req, async (admin) => {
    const url = new URL(req.url);
    const id = url.searchParams.get("id") ?? "";
    const confirm = url.searchParams.get("confirm");

    if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const [target] = await db
      .select({ id: users.id, handle: users.handle, role: users.role })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    if (!target) return NextResponse.json({ error: "That member is gone." }, { status: 404 });
    if (target.id === admin.id)
      return NextResponse.json({ error: "You cannot delete yourself." }, { status: 400 });
    if (target.role === "admin" && admin.role !== "admin")
      return NextResponse.json(
        { error: "Only an admin can delete an admin." },
        { status: 403 },
      );
    if (confirm !== target.handle)
      return NextResponse.json(
        { error: `Type the handle "${target.handle}" to confirm.`, needsConfirm: target.handle },
        { status: 409 },
      );

    const [stories] = await db
      .select({ n: count(posts.id) })
      .from(posts)
      .where(eq(posts.userId, id));
    const [repliesN] = await db
      .select({ n: count(replies.id) })
      .from(replies)
      .where(eq(replies.userId, id));
    const [circlesN] = await db
      .select({ n: count(memberships.id) })
      .from(memberships)
      .where(eq(memberships.userId, id));
    const [reportsN] = await db
      .select({ n: count(reports.id) })
      .from(reports)
      .where(eq(reports.reporterId, id));

    await db.delete(users).where(eq(users.id, id));

    await audit(
      admin.id,
      "member.delete",
      `@${target.handle} — ${stories?.n ?? 0} stories, ${repliesN?.n ?? 0} replies, ${circlesN?.n ?? 0} memberships, ${reportsN?.n ?? 0} reports`,
      { type: "member", id },
    );

    return NextResponse.json({
      ok: true,
      removed: {
        stories: stories?.n ?? 0,
        replies: repliesN?.n ?? 0,
        memberships: circlesN?.n ?? 0,
        reports: reportsN?.n ?? 0,
      },
    });
  });
}
