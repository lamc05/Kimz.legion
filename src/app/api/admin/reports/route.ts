import { NextResponse } from "next/server";
import { count, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { posts, replies, reports, users } from "@/db/schema";
import { adminRoute, audit } from "@/lib/admin";
import { isUuid } from "@/lib/id";

export const dynamic = "force-dynamic";

const STATUSES = ["open", "actioned", "dismissed"] as const;

/** Moderation queue. Filterable, paginated, with the context needed to act. */
export async function GET(req: Request) {
  return adminRoute(req, async () => {
    const url = new URL(req.url);
    const status = (url.searchParams.get("status") ?? "open") as (typeof STATUSES)[number];
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 50), 200);
    const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);

    const rows = await db
      .select({
        id: reports.id,
        targetType: reports.targetType,
        targetId: reports.targetId,
        reason: reports.reason,
        note: reports.note,
        status: reports.status,
        createdAt: reports.createdAt,
        reporter: users.handle,
        targetHandle: users.handle,
        targetTitle: posts.title,
        targetBody: posts.body,
        replyBody: replies.body,
      })
      .from(reports)
      .innerJoin(users, eq(reports.reporterId, users.id))
      .leftJoin(posts, eq(reports.targetId, posts.id))
      .leftJoin(replies, eq(reports.targetId, replies.id))
      .where(eq(reports.status, status))
      .orderBy(desc(reports.createdAt))
      .limit(limit)
      .offset(offset);

    const [totals] = await db
      .select({
        open: count(reports.id),
        total: count(reports.id),
      })
      .from(reports)
      .where(eq(reports.status, "open"));

    return NextResponse.json({
      reports: rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        targetPreview: (r.targetTitle ?? r.replyBody ?? "").slice(0, 400),
      })),
      open: totals?.open ?? 0,
      status,
    });
  });
}

/**
 * Resolve or dismiss a report. Both paths write to the audit log, because
 * "we removed it" without a record is indistinguishable from "it vanished".
 */
export async function PATCH(req: Request) {
  return adminRoute(req, async (admin) => {
    const body = await req.json().catch(() => null);
    const id = String(body?.id ?? "");
    const action = String(body?.action ?? "");

    if (!isUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
    if (!["actioned", "dismissed", "open"].includes(action))
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });

    const [existing] = await db
      .select({ id: reports.id, targetType: reports.targetType, targetId: reports.targetId, status: reports.status })
      .from(reports)
      .where(eq(reports.id, id))
      .limit(1);
    if (!existing)
      return NextResponse.json({ error: "That report is gone." }, { status: 404 });

    await db.update(reports).set({ status: action }).where(eq(reports.id, id));

    // acting on a report also suspends the reported account, which is the
    // outcome a member reporting harassment actually needs
    let suspended = false;
    if (action === "actioned") {
      const [owner] = await db
        .select({ id: users.id, status: users.status })
        .from(users)
        .where(eq(users.id, existing.targetId))
        .limit(1);
      // targetId for a member report is the member id; for posts it is the post id
      const targetOwnerId =
        existing.targetType === "member" ? existing.targetId : owner?.id;
      if (targetOwnerId) {
        await db
          .update(users)
          .set({ status: "suspended" })
          .where(eq(users.id, targetOwnerId));
        suspended = true;
      }
    }

    await audit(
      admin.id,
      `report.${action}`,
      `${existing.targetType} ${existing.targetId} → ${action}${suspended ? " (account suspended)" : ""}`,
      { type: "report", id },
    );

    return NextResponse.json({ ok: true, status: action, suspended });
  });
}

/** Bulk resolution — the queue is the one place where one-at-a-time is painful. */
export async function DELETE(req: Request) {
  return adminRoute(req, async (admin) => {
    const url = new URL(req.url);
    const ids = url.searchParams.get("ids")?.split(",").filter(Boolean) ?? [];
    const action = url.searchParams.get("action") ?? "dismissed";

    if (!ids.length || ids.length > 100)
      return NextResponse.json({ error: "Send 1–100 ids." }, { status: 400 });
    if (!["actioned", "dismissed"].includes(action))
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    if (!ids.every(isUuid))
      return NextResponse.json({ error: "One of those ids is malformed." }, { status: 400 });

    const targets = await db
      .update(reports)
      .set({ status: action })
      .where(inArray(reports.id, ids))
      .returning({ id: reports.id });

    await audit(
      admin.id,
      `report.bulk_${action}`,
      `${ids.length} report(s) → ${action}`,
    );

    return NextResponse.json({ ok: true, requested: ids.length, updated: targets.length });
  });
}
