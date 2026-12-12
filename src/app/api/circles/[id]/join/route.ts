import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { circles, memberships } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/id";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "No such circle." }, { status: 404 });

  const [circle] = await db.select({ id: circles.id }).from(circles).where(eq(circles.id, id)).limit(1);
  if (!circle) return NextResponse.json({ error: "No such circle." }, { status: 404 });

  const existing = await db
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.circleId, id), eq(memberships.userId, user.id)))
    .limit(1);

  let joined: boolean;
  if (existing.length) {
    await db.delete(memberships).where(eq(memberships.id, existing[0].id));
    joined = false;
  } else {
    await db.insert(memberships).values({ circleId: id, userId: user.id });
    joined = true;
  }

  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(memberships)
    .where(eq(memberships.circleId, id));

  return NextResponse.json({ joined, memberCount: n });
}
