import { NextResponse } from "next/server";
import { count, desc, eq, gte, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLog,
  circles,
  memberships,
  media,
  notifications,
  posts,
  replies,
  reports,
  saves,
  sessions,
  users,
} from "@/db/schema";
import { adminRoute } from "@/lib/admin";

export const dynamic = "force-dynamic";

type Table =
  | typeof users
  | typeof posts
  | typeof replies
  | typeof saves
  | typeof notifications;

/** Plain `count(*)`. */
async function n(table: Table): Promise<number> {
  const rows = await db
    .select({ v: sql<number>`count(*)::int` })
    .from(table);
  return rows[0]?.v ?? 0;
}

/** `count(*)` restricted to rows created/joined since a point in time. */
async function since(table: Table, column: Parameters<typeof gte>[0], at: Date): Promise<number> {
  const rows = await db
    .select({ v: sql<number>`count(*)::int` })
    .from(table)
    .where(gte(column, at));
  return rows[0]?.v ?? 0;
}

async function scalar(query: Promise<{ v: number }[]>): Promise<number> {
  const rows = await query;
  return rows[0]?.v ?? 0;
}

/**
 * Every number the overview is built from.
 *
 * One round trip rather than a dozen: the panel is the first thing opened
 * each day and a dashboard that takes three seconds stops being used.
 */
export async function GET(req: Request) {
  return adminRoute(req, async () => {
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 86_400_000);
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
    const monthAgo = new Date(now.getTime() - 30 * 86_400_000);
    const fortnightAgo = new Date(now.getTime() - 14 * 86_400_000);

    const [
      members,
      members24h,
      members7d,
      members30d,
      stories,
      stories24h,
      stories7d,
      replies24h,
      held,
      saved,
      circlesCount,
      membershipsCount,
      notices,
      adminActions,
    ] = await Promise.all([
      n(users),
      since(users, users.joinedAt, dayAgo),
      since(users, users.joinedAt, weekAgo),
      since(users, users.joinedAt, monthAgo),
      n(posts),
      since(posts, posts.createdAt, dayAgo),
      since(posts, posts.createdAt, weekAgo),
      since(replies, replies.createdAt, dayAgo),
      scalar(
        db
          .select({ v: sql<number>`coalesce(sum(${posts.heldCount}),0)::int` })
          .from(posts),
      ),
      n(saves),
      n(circles as unknown as Table),
      n(memberships as unknown as Table),
      n(notifications),
      n(auditLog as unknown as Table),
    ]);

    const [
      openReports,
      actionedReports,
      pendingMedia,
      activeSessions,
    ] = await Promise.all([
      scalar(
        db
          .select({ v: count(reports.id) })
          .from(reports)
          .where(eq(reports.status, "open")),
      ),
      scalar(
        db
          .select({ v: count(reports.id) })
          .from(reports)
          .where(eq(reports.status, "actioned")),
      ),
      scalar(
        db
          .select({ v: sql<number>`count(*)::int` })
          .from(media)
          .where(sql`${media.postId} is null`),
      ),
      scalar(
        db
          .select({ v: sql<number>`count(*)::int` })
          .from(sessions)
          .where(gte(sessions.createdAt, dayAgo)),
      ),
    ]);

    // 14-day activity, for the chart
    const [dailyPosts, dailyReplies] = await Promise.all([
      db
        .select({
          day: sql<string>`to_char(date_trunc('day', ${posts.createdAt}), 'MM-DD')`,
          v: count(posts.id),
        })
        .from(posts)
        .where(gte(posts.createdAt, fortnightAgo))
        .groupBy(sql`date_trunc('day', ${posts.createdAt})`),
      db
        .select({
          day: sql<string>`to_char(date_trunc('day', ${replies.createdAt}), 'MM-DD')`,
          v: count(replies.id),
        })
        .from(replies)
        .where(gte(replies.createdAt, fortnightAgo))
        .groupBy(sql`date_trunc('day', ${replies.createdAt})`),
    ]);

    const byDay = new Map(dailyPosts.map((d) => [d.day, d.v]));
    const chart = [...new Set([...dailyPosts.map((d) => d.day), ...dailyReplies.map((d) => d.day)])]
      .sort()
      .map((day) => ({
        day,
        posts: byDay.get(day) ?? 0,
        replies: dailyReplies.find((d) => d.day === day)?.v ?? 0,
      }));

    // most engaged stories
    const top = await db
      .select({
        id: posts.id,
        title: posts.title,
        handle: users.handle,
        held: posts.heldCount,
        createdAt: posts.createdAt,
        replyCount: sql<number>`(select count(*) from replies r where r.post_id = ${posts.id})::int`,
      })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.id))
      .orderBy(desc(posts.heldCount))
      .limit(8);

    // most engaged members of the last month
    const activeMembers = await db
      .select({
        handle: users.handle,
        storyCount: sql<number>`count(distinct ${posts.id})::int`,
        replyCount: sql<number>`count(distinct ${replies.id})::int`,
      })
      .from(users)
      .leftJoin(posts, eq(posts.userId, users.id))
      .leftJoin(replies, eq(replies.userId, users.id))
      .where(gte(users.joinedAt, monthAgo))
      .groupBy(users.id, users.handle)
      .orderBy(desc(sql`count(distinct ${posts.id})`))
      .limit(8);

    return NextResponse.json({
      totals: {
        members,
        stories,
        replies: await n(replies),
        held,
        saved,
        circles: circlesCount,
        memberships: membershipsCount,
        notices,
        adminActions,
      },
      window: { members24h, members7d, members30d, stories24h, stories7d, replies24h },
      moderation: { open: openReports, actioned: actionedReports, pendingMedia },
      health: { activeSessions24h: activeSessions },
      chart,
      top,
      activeMembers,
      generatedAt: now.toISOString(),
    });
  });
}
