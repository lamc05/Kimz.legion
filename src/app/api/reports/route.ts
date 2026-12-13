import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { posts, replies, reports, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { isUuid } from "@/lib/id";

export const dynamic = "force-dynamic";

const REASONS = [
  "harassment",
  "threat",
  "spam",
  "illegal",
  "sexual content",
  "self-harm",
  "other",
] as const;

/**
 * Google Play's UGC policy requires an in-app mechanism for reporting both
 * content and users, and requires that reports reach the operator without the
 * reporter being exposed to the reported party.
 *
 * A report stores the target's owner so a moderator can act without resolving
 * the target itself, and never reveals who reported whom.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  await ensureSeeded();

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const targetType = String(body.targetType ?? "");
  const targetId = String(body.targetId ?? "");
  const reason = String(body.reason ?? "").trim().slice(0, 64);
  const note = String(body.note ?? "").trim().slice(0, 500);

  if (!["post", "reply", "member"].includes(targetType))
    return NextResponse.json({ error: "Unknown target type." }, { status: 400 });
  if (!isUuid(targetId))
    return NextResponse.json({ error: "That item is gone." }, { status: 404 });
  if (!REASONS.includes(reason as (typeof REASONS)[number]))
    return NextResponse.json({ error: "Choose a reason." }, { status: 400 });

  // resolve the owner so a moderator can act without chasing the target
  let owner: string | null = null;
  if (targetType === "member") {
    const [m] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, targetId))
      .limit(1);
    if (!m) return NextResponse.json({ error: "That member is gone." }, { status: 404 });
    owner = m.id;
    if (owner === user.id)
      return NextResponse.json({ error: "You cannot report yourself." }, { status: 400 });
  } else if (targetType === "post") {
    const [p] = await db
      .select({ userId: posts.userId })
      .from(posts)
      .where(eq(posts.id, targetId))
      .limit(1);
    if (!p) return NextResponse.json({ error: "That story is gone." }, { status: 404 });
    owner = p.userId;
  } else {
    const [r] = await db
      .select({ userId: replies.userId })
      .from(replies)
      .where(eq(replies.id, targetId))
      .limit(1);
    if (!r) return NextResponse.json({ error: "That reply is gone." }, { status: 404 });
    owner = r.userId;
  }

  if (owner === user.id)
    return NextResponse.json({ error: "You cannot report your own work." }, { status: 400 });

  // one open report per reporter per target keeps a determined reporter from
  // flooding the queue with duplicates of the same item
  const existing = await db
    .select({ id: reports.id })
    .from(reports)
    .where(
      and(
        eq(reports.reporterId, user.id),
        eq(reports.targetType, targetType),
        eq(reports.targetId, targetId),
      ),
    )
    .limit(1);

  if (existing.length) {
    return NextResponse.json(
      { ok: true, alreadyReported: true },
      { status: 200 },
    );
  }

  await db.insert(reports).values({
    reporterId: user.id,
    targetType,
    targetId,
    targetOwner: owner,
    reason,
    note,
  });

  return NextResponse.json({ ok: true, alreadyReported: false }, { status: 201 });
}

/** Who a member has reported — lets them see their own reports are logged. */
export async function GET(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const rows = await db
    .select({
      id: reports.id,
      targetType: reports.targetType,
      targetId: reports.targetId,
      reason: reports.reason,
      status: reports.status,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .where(eq(reports.reporterId, user.id))
    .orderBy(reports.createdAt)
    .limit(50);

  return NextResponse.json({
    reports: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
  });
}
