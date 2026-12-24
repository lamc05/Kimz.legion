import { NextResponse } from "next/server";
import { gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { analyticsDaily, media, posts, reactions, replies, users } from "@/db/schema";
import { adminRoute } from "@/lib/admin";

export const dynamic = "force-dynamic";

/**
 * Where the wall's readers come from.
 *
 * Everything here is aggregated at day level with no identifiers, so this
 * report cannot be used to reconstruct an individual visit — it is a
 * circulation figure, not a surveillance tool, and it stays that way.
 */
export async function GET(req: Request) {
  return adminRoute(req, async () => {
    const url = new URL(req.url);
    const days = Math.min(Number(url.searchParams.get("days") ?? 30), 180);
    const since = new Date(Date.now() - days * 86_400_000);

    const [totals] = await db
      .select({
        views: sql<number>`coalesce(sum(${analyticsDaily.views}),0)::bigint`,
        days: sql<number>`count(distinct ${analyticsDaily.day})::int`,
      })
      .from(analyticsDaily)
      .where(gte(analyticsDaily.day, since));

    const byDay = await db
      .select({
        day: analyticsDaily.day,
        views: sql<number>`coalesce(sum(${analyticsDaily.views}),0)::int`,
      })
      .from(analyticsDaily)
      .where(gte(analyticsDaily.day, since))
      .groupBy(analyticsDaily.day)
      .orderBy(analyticsDaily.day);

    const bySource = await db
      .select({
        referrer: analyticsDaily.referrer,
        views: sql<number>`coalesce(sum(${analyticsDaily.views}),0)::int`,
        signups: sql<number>`coalesce(sum(${analyticsDaily.signups}),0)::int`,
      })
      .from(analyticsDaily)
      .where(gte(analyticsDaily.day, since))
      .groupBy(analyticsDaily.referrer)
      .orderBy(sql`coalesce(sum(${analyticsDaily.signups}),0) desc`)
      .limit(20);

    const [totalsWithSignups] = await db
      .select({ signups: sql<number>`coalesce(sum(${analyticsDaily.signups}),0)::int` })
      .from(analyticsDaily)
      .where(gte(analyticsDaily.day, since));

    const byPath = await db
      .select({
        path: analyticsDaily.path,
        views: sql<number>`coalesce(sum(${analyticsDaily.views}),0)::int`,
      })
      .from(analyticsDaily)
      .where(gte(analyticsDaily.day, since))
      .groupBy(analyticsDaily.path)
      .orderBy(sql`coalesce(sum(${analyticsDaily.views}),0) desc`)
      .limit(20);

    const byReferrer = await db
      .select({
        referrer: analyticsDaily.referrer,
        views: sql<number>`coalesce(sum(${analyticsDaily.views}),0)::int`,
      })
      .from(analyticsDaily)
      .where(gte(analyticsDaily.day, since))
      .groupBy(analyticsDaily.referrer)
      .orderBy(sql`coalesce(sum(${analyticsDaily.views}),0) desc`)
      .limit(20);

    // what readers do once they arrive — the number that decides whether
    // traffic is worth getting
    const [today] = await db
      .select({
        views: sql<number>`coalesce(sum(${analyticsDaily.views}),0)::int`,
      })
      .from(analyticsDaily)
      .where(
        gte(analyticsDaily.day, new Date(Date.now() - 86_400_000)),
      );

    const [members, stories, repliesCount, held, openReports] = await Promise.all([
      db.select({ n: sql<number>`count(*)::int` }).from(users).then((r) => r[0]?.n ?? 0),
      db.select({ n: sql<number>`count(*)::int` }).from(posts).then((r) => r[0]?.n ?? 0),
      db.select({ n: sql<number>`count(*)::int` }).from(replies).then((r) => r[0]?.n ?? 0),
      db
        .select({ n: sql<number>`coalesce(sum(${posts.heldCount}),0)::int` })
        .from(posts)
        .then((r) => r[0]?.n ?? 0),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(analyticsDaily)
        .where(gte(analyticsDaily.day, new Date(Date.now() - 86_400_000)))
        .then((r) => r[0]?.n ?? 0),
    ]);

    return NextResponse.json({
      range: days,
      totals: {
        views: Number(totals?.views ?? 0),
        activeDays: totals?.days ?? 0,
        signups: Number(totalsWithSignups?.signups ?? 0),
      },
      bySource: bySource.map((r) => ({
        referrer: r.referrer,
        views: r.views,
        signups: r.signups,
        rate: r.views > 0 ? Number(((r.signups / r.views) * 100).toFixed(1)) : 0,
      })),
      today: Number(today?.views ?? 0),
      byDay: byDay.map((d) => ({
        day: new Date(d.day).toISOString().slice(0, 10),
        views: d.views,
      })),
      byPath: byPath.map((p) => ({ path: p.path, views: p.views })),
      byReferrer: byReferrer.map((r) => ({ referrer: r.referrer, views: r.views })),
      community: {
        members,
        stories,
        replies: repliesCount,
        held,
        openReports: openReports as number,
      },
      generatedAt: new Date().toISOString(),
    });
  });
}
