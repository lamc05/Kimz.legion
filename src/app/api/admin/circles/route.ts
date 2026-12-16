import { NextResponse } from "next/server";
import { count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { circles, memberships, posts, users } from "@/db/schema";
import { adminRoute, audit } from "@/lib/admin";
import { isUuid } from "@/lib/id";

export const dynamic = "force-dynamic";

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

/** Circle directory with membership, activity and state. */
export async function GET(req: Request) {
  return adminRoute(req, async () => {
    const rows = await db
      .select({
        id: circles.id,
        slug: circles.slug,
        name: circles.name,
        blurb: circles.blurb,
        rule: circles.rule,
        state: circles.state,
        createdAt: circles.createdAt,
        memberCount: sql<number>`(select count(*) from memberships m where m.circle_id = ${circles.id})::int`,
        postCount: sql<number>`(select count(*) from posts p where p.circle_id = ${circles.id})::int`,
        lastActivity: sql<string | null>`(select max(p.created_at)::text from posts p where p.circle_id = ${circles.id})`,
      })
      .from(circles)
      .orderBy(circles.name);

    return NextResponse.json({
      circles: rows.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
      total: rows.length,
    });
  });
}

/** Create a circle. */
export async function POST(req: Request) {
  return adminRoute(req, async (admin) => {
    const body = await req.json().catch(() => null);
    const name = String(body?.name ?? "").trim().slice(0, 80);
    const blurb = String(body?.blurb ?? "").trim().slice(0, 300);
    const rule = String(body?.rule ?? "").trim().slice(0, 500);

    if (name.length < 3)
      return NextResponse.json({ error: "A circle needs a name of at least 3 characters." }, { status: 400 });
    if (!blurb)
      return NextResponse.json({ error: "Add a line explaining who this circle is for." }, { status: 400 });
    if (!rule)
      return NextResponse.json({ error: "Every circle needs one rule." }, { status: 400 });

    let slug = slugify(name);
    if (slug.length < 3) slug = `circle-${Date.now().toString(36)}`;
    const clash = await db
      .select({ id: circles.id })
      .from(circles)
      .where(eq(circles.slug, slug))
      .limit(1);
    if (clash.length) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;

    const [created] = await db
      .insert(circles)
      .values({ name, slug, blurb, rule })
      .returning({ id: circles.id, slug: circles.slug, name: circles.name });

    await audit(admin.id, "circle.create", `"${name}" (${created.slug})`, {
      type: "circle",
      id: created.id,
    });

    return NextResponse.json({ ok: true, circle: created }, { status: 201 });
  });
}

/** Edit or archive a circle. */
export async function PUT(req: Request) {
  return adminRoute(req, async (admin) => {
    const body = await req.json().catch(() => null);
    const id = String(body?.id ?? "");
    if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const [existing] = await db
      .select({ id: circles.id, name: circles.name, state: circles.state })
      .from(circles)
      .where(eq(circles.id, id))
      .limit(1);
    if (!existing)
      return NextResponse.json({ error: "That circle is gone." }, { status: 404 });

    const values: Partial<typeof circles.$inferInsert> = {};
    if (body.name !== undefined) {
      const name = String(body.name).trim().slice(0, 80);
      if (name.length < 3)
        return NextResponse.json({ error: "A name needs 3 characters." }, { status: 400 });
      values.name = name;
    }
    if (body.blurb !== undefined) values.blurb = String(body.blurb).trim().slice(0, 300);
    if (body.rule !== undefined) values.rule = String(body.rule).trim().slice(0, 500);
    if (body.state !== undefined) {
      if (!["open", "archived"].includes(String(body.state)))
        return NextResponse.json({ error: "Unknown state." }, { status: 400 });
      values.state = body.state as never;
    }

    if (!Object.keys(values).length)
      return NextResponse.json({ error: "Nothing to change." }, { status: 400 });

    await db.update(circles).set(values).where(eq(circles.id, id));
    await audit(admin.id, "circle.update", `"${existing.name}": ${Object.keys(values).join(", ")}`, {
      type: "circle",
      id,
    });

    return NextResponse.json({ ok: true, changed: Object.keys(values) });
  });
}

/** Archive a circle. Content is preserved — archived is not deleted. */
export async function DELETE(req: Request) {
  return adminRoute(req, async (admin) => {
    const url = new URL(req.url);
    const id = url.searchParams.get("id") ?? "";
    if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const [existing] = await db
      .select({
        id: circles.id,
        name: circles.name,
        posts: sql<number>`(select count(*) from posts p where p.circle_id = ${circles.id})::int`,
        members: sql<number>`(select count(*) from memberships m where m.circle_id = ${circles.id})::int`,
      })
      .from(circles)
      .where(eq(circles.id, id))
      .limit(1);
    if (!existing)
      return NextResponse.json({ error: "That circle is gone." }, { status: 404 });

    await db
      .update(circles)
      .set({ state: "archived" })
      .where(eq(circles.id, id));

    await audit(
      admin.id,
      "circle.archive",
      `"${existing.name}" (${existing.posts} posts, ${existing.members} members preserved)`,
      { type: "circle", id },
    );

    return NextResponse.json({
      ok: true,
      archived: true,
      preserved: { posts: existing.posts, members: existing.members },
    });
  });
}

/** Membership listing for a circle — who is actually in the room. */
export async function PATCH(req: Request) {
  return adminRoute(req, async () => {
    const body = await req.json().catch(() => null);
    const id = String(body?.id ?? "");
    if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const rows = await db
      .select({ handle: users.handle, joinedAt: memberships.joinedAt })
      .from(memberships)
      .innerJoin(users, eq(memberships.userId, users.id))
      .where(eq(memberships.circleId, id))
      .orderBy(desc(memberships.joinedAt))
      .limit(500);

    const [total] = await db
      .select({ n: count(memberships.id) })
      .from(memberships)
      .where(eq(memberships.circleId, id));

    return NextResponse.json({
      members: rows.map((m) => ({ ...m, joinedAt: m.joinedAt.toISOString() })),
      total: total?.n ?? 0,
    });
  });
}
