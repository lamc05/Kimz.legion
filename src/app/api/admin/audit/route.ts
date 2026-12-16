import { NextResponse } from "next/server";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, users } from "@/db/schema";
import { adminRoute } from "@/lib/admin";
import { isUuid } from "@/lib/id";

export const dynamic = "force-dynamic";

/**
 * The audit trail.
 *
 * Append-only from this endpoint — there is deliberately no delete. An admin
 * panel where an administrator can erase the record of what they did is not
 * an audit trail, it is a liability.
 */
export async function GET(req: Request) {
  return adminRoute(req, async () => {
    const url = new URL(req.url);
    const action = url.searchParams.get("action")?.trim() ?? "";
    const actor = url.searchParams.get("actor")?.trim() ?? "";
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 500);
    const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);

    const where = [];
    if (action) where.push(eq(auditLog.action, action));
    if (actor && isUuid(actor)) where.push(eq(auditLog.actorId, actor));

    const rows = await db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        targetType: auditLog.targetType,
        targetId: auditLog.targetId,
        detail: auditLog.detail,
        createdAt: auditLog.createdAt,
        actor: users.handle,
      })
      .from(auditLog)
      .leftJoin(users, eq(auditLog.actorId, users.id))
      .where(where.length ? (where[0] as never) : undefined)
      .orderBy(desc(auditLog.createdAt))
      .limit(limit)
      .offset(offset);

    const [totals] = await db.select({ n: count(auditLog.id) }).from(auditLog);

    // distinct actions, so the filter menu shows what actually happens here
    const actions = await db
      .selectDistinct({ action: auditLog.action })
      .from(auditLog)
      .orderBy(auditLog.action);

    return NextResponse.json({
      entries: rows.map((r) => ({
        ...r,
        actor: r.actor ?? "(removed member)",
        createdAt: r.createdAt.toISOString(),
      })),
      total: totals?.n ?? 0,
      actions: actions.map((a) => a.action),
    });
  });
}
