import { desc, eq, count, inArray, and, or, like, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  circles,
  media as mediaTable,
  memberships,
  notifications,
  posts,
  reactions,
  replies,
  saves,
  users,
} from "@/db/schema";

export type ReplyDTO = {
  id: string;
  body: string;
  createdAt: string;
  authorHandle: string;
  isMine: boolean;
};

export type MediaDTO = {
  id: string;
  kind: "image" | "audio" | "video";
  url: string;
  mimeType: string;
  bytes: number;
  alt: string;
};

export type PostDTO = {
  id: string;
  title: string;
  body: string;
  tags: string[];
  warning: boolean;
  warningLabel: string;
  heldCount: number;
  heldByMe: boolean;
  savedByMe: boolean;
  createdAt: string;
  authorHandle: string;
  isMine: boolean;
  circleSlug: string | null;
  circleName: string | null;
  replyCount: number;
  replies: ReplyDTO[];
  media: MediaDTO[];
};

type Row = {
  id: string;
  title: string;
  body: string;
  tags: string[] | null;
  warning: boolean;
  warningLabel: string | null;
  heldCount: number | null;
  createdAt: Date;
  authorHandle: string;
  userId: string;
  circleSlug: string | null;
  circleName: string | null;
};

function toDTO(
  row: Row,
  replyRows: { id: string; body: string; createdAt: Date; authorHandle: string; userId: string }[],
  heldIds: Set<string>,
  viewerId: string | null,
  savedIds: Set<string> = new Set(),
  mediaRows: MediaDTO[] = [],
): PostDTO {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    tags: row.tags ?? [],
    warning: row.warning,
    warningLabel: row.warningLabel ?? "",
    heldCount: row.heldCount ?? 0,
    heldByMe: viewerId ? heldIds.has(row.id) : false,
    savedByMe: viewerId ? savedIds.has(row.id) : false,
    createdAt: row.createdAt.toISOString(),
    authorHandle: row.authorHandle,
    isMine: !!viewerId && viewerId === row.userId,
    circleSlug: row.circleSlug,
    circleName: row.circleName,
    replyCount: replyRows.length,
    media: mediaRows,
    replies: replyRows
      .slice()
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((r) => ({
        id: r.id,
        body: r.body,
        createdAt: r.createdAt.toISOString(),
        authorHandle: r.authorHandle,
        isMine: !!viewerId && viewerId === r.userId,
      })),
  };
}

const postBase = {
  id: posts.id,
  title: posts.title,
  body: posts.body,
  tags: posts.tags,
  warning: posts.warning,
  warningLabel: posts.warningLabel,
  heldCount: posts.heldCount,
  createdAt: posts.createdAt,
  authorHandle: users.handle,
  userId: posts.userId,
  circleSlug: circles.slug,
  circleName: circles.name,
};

export type FeedScope =
  | { kind: "wall" }
  | { kind: "mine" }
  | { kind: "saved" }
  | { kind: "circle"; slug: string }
  | { kind: "author"; handle: string }
  | { kind: "search"; q: string };

export async function getFeed(
  scope: FeedScope,
  opts: { sort?: "latest" | "held"; viewerId: string | null; limit?: number } = {
    viewerId: null,
  },
): Promise<PostDTO[]> {
  const conditions = [];
  if (scope.kind === "mine") {
    if (!opts.viewerId) return [];
    conditions.push(eq(posts.userId, opts.viewerId));
  } else if (scope.kind === "circle") {
    const [c] = await db
      .select({ id: circles.id })
      .from(circles)
      .where(eq(circles.slug, scope.slug))
      .limit(1);
    if (!c) return [];
    conditions.push(eq(posts.circleId, c.id));
  } else if (scope.kind === "saved") {
    if (!opts.viewerId) return [];
    const kept = await db
      .select({ postId: saves.postId })
      .from(saves)
      .where(eq(saves.userId, opts.viewerId));
    const ids = kept.map((k) => k.postId);
    if (!ids.length) return [];
    conditions.push(inArray(posts.id, ids));
  } else if (scope.kind === "author") {
    conditions.push(eq(users.handle, scope.handle));
  } else if (scope.kind === "search") {
    const q = `%${scope.q.trim().toLowerCase()}%`;
    conditions.push(
      or(
        sql`lower(${posts.title}) like ${q}`,
        sql`lower(${posts.body}) like ${q}`,
        sql`lower(${users.handle}) like ${q}`,
        sql`exists (select 1 from unnest(${posts.tags}) t where t like ${q})`,
      ),
    );
  }

  const where = conditions.length ? and(...conditions) : undefined;

  const rows = await db
    .select(postBase)
    .from(posts)
    .innerJoin(users, eq(posts.userId, users.id))
    .leftJoin(circles, eq(posts.circleId, circles.id))
    .where(where)
    .orderBy(
      opts.sort === "held" ? desc(posts.heldCount) : desc(posts.createdAt),
    )
    .limit(opts.limit ?? 60);

  return hydrate(rows, opts.viewerId);
}

export async function hydrate(rows: Row[], viewerId: string | null): Promise<PostDTO[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

  const replyRows = await db
    .select({
      id: replies.id,
      body: replies.body,
      createdAt: replies.createdAt,
      authorHandle: users.handle,
      userId: replies.userId,
      postId: replies.postId,
    })
    .from(replies)
    .innerJoin(users, eq(replies.userId, users.id))
    .where(inArray(replies.postId, ids))
    .orderBy(replies.createdAt);

  const mediaRows = await db
    .select({
      id: mediaTable.id,
      postId: mediaTable.postId,
      kind: mediaTable.kind,
      url: mediaTable.url,
      mimeType: mediaTable.mimeType,
      bytes: mediaTable.bytes,
      alt: mediaTable.alt,
    })
    .from(mediaTable)
    .where(inArray(mediaTable.postId, ids));

  const mediaByPost = new Map<string, MediaDTO[]>();
  for (const m of mediaRows) {
    if (!m.postId) continue;
    const list = mediaByPost.get(m.postId) ?? [];
    list.push({
      id: m.id,
      kind: m.kind,
      url: m.url,
      mimeType: m.mimeType,
      bytes: m.bytes,
      alt: m.alt,
    });
    mediaByPost.set(m.postId, list);
  }

  let held = new Set<string>();
  let saved = new Set<string>();
  if (viewerId) {
    const heldRows = await db
      .select({ postId: reactions.postId })
      .from(reactions)
      .where(inArray(reactions.postId, ids));
    held = new Set(heldRows.map((h) => h.postId));

    const savedRows = await db
      .select({ postId: saves.postId })
      .from(saves)
      .where(and(eq(saves.userId, viewerId), inArray(saves.postId, ids)));
    saved = new Set(savedRows.map((s) => s.postId));
  }

  const byPost = new Map<string, typeof replyRows>();
  for (const r of replyRows) {
    const arr = byPost.get(r.postId) ?? [];
    arr.push(r);
    byPost.set(r.postId, arr);
  }

  return rows.map((row) =>
    toDTO(row, byPost.get(row.id) ?? [], held, viewerId, saved, mediaByPost.get(row.id) ?? []),
  );
}

export async function getPostById(id: string, viewerId: string | null): Promise<PostDTO | null> {
  const rows = await db
    .select(postBase)
    .from(posts)
    .innerJoin(users, eq(posts.userId, users.id))
    .leftJoin(circles, eq(posts.circleId, circles.id))
    .where(eq(posts.id, id))
    .limit(1);
  if (!rows[0]) return null;
  const [dto] = await hydrate(rows as Row[], viewerId);
  return dto ?? null;
}

export type CircleDTO = {
  id: string;
  slug: string;
  name: string;
  blurb: string;
  rule: string;
  memberCount: number;
  postCount: number;
  joined: boolean;
  lastActivity: string | null;
};

export async function getCircles(viewerId: string | null): Promise<CircleDTO[]> {
  const rows = await db
    .select({
      id: circles.id,
      slug: circles.slug,
      name: circles.name,
      blurb: circles.blurb,
      rule: circles.rule,
      memberCount: count(memberships.id),
    })
    .from(circles)
    .leftJoin(memberships, eq(memberships.circleId, circles.id))
    .groupBy(circles.id)
    .orderBy(circles.name);

  const postCounts = await db
    .select({ circleId: posts.circleId, n: count(posts.id), last: sql<Date>`max(${posts.createdAt})` })
    .from(posts)
    .groupBy(posts.circleId);

  const joined = new Set<string>();
  if (viewerId) {
    const m = await db.select({ circleId: memberships.circleId }).from(memberships).where(eq(memberships.userId, viewerId));
    m.forEach((x) => joined.add(x.circleId));
  }

  const countMap = new Map(postCounts.map((p) => [p.circleId, p]));

  return rows.map((r) => {
    const pc = countMap.get(r.id);
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      blurb: r.blurb,
      rule: r.rule,
      memberCount: r.memberCount,
      postCount: pc?.n ?? 0,
      lastActivity: pc?.last ? new Date(pc.last).toISOString() : null,
      joined: joined.has(r.id),
    };
  });
}

export async function getMembershipCircleIds(userId: string): Promise<Set<string>> {
  const rows = await db.select({ id: circles.id }).from(circles)
    .innerJoin(memberships, eq(memberships.circleId, circles.id))
    .where(eq(memberships.userId, userId));
  return new Set(rows.map((r) => r.id));
}

/* ── the roll: anonymous members ─────────────────────────────────────────── */

export type MemberDTO = {
  handle: string;
  carries: string[];
  note: string;
  joinedAt: string;
  stories: number;
  replies: number;
  heldReceived: number;
  isYou: boolean;
};

export const ROLL_PAGE_SIZE = 48;

/**
 * The roll, one page at a time.
 *
 * Deliberately bounded: the previous version selected every user plus two
 * full-table GROUP BY scans of posts and replies, then built a million
 * objects in Node. At 1M members that exhausts memory long before it times
 * out. Paging keeps each request at one page of users, and the per-user
 * counts are restricted to that page's ids instead of the whole table.
 */
export async function getMembers(
  viewerId: string | null,
  opts: { limit?: number; offset?: number } = {},
): Promise<MemberDTO[]> {
  const limit = Math.min(Math.max(opts.limit ?? ROLL_PAGE_SIZE, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);

  const people = await db
    .select({
      id: users.id,
      handle: users.handle,
      carries: users.carries,
      note: users.note,
      joinedAt: users.joinedAt,
    })
    .from(users)
    .orderBy(users.joinedAt)
    .limit(limit)
    .offset(offset);

  if (people.length === 0) return [];
  const ids = people.map((p) => p.id);

  const storyRows = await db
    .select({
      userId: posts.userId,
      n: count(posts.id),
      held: sql<number>`coalesce(sum(${posts.heldCount}),0)::int`,
    })
    .from(posts)
    .where(inArray(posts.userId, ids))
    .groupBy(posts.userId);

  const replyRows = await db
    .select({ userId: replies.userId, n: count(replies.id) })
    .from(replies)
    .where(inArray(replies.userId, ids))
    .groupBy(replies.userId);

  const storyMap = new Map(storyRows.map((s) => [s.userId, s]));
  const replyMap = new Map(replyRows.map((r) => [r.userId, r.n]));

  return people.map((p) => {
    const st = storyMap.get(p.id);
    return {
      handle: p.handle,
      carries: p.carries ?? [],
      note: p.note,
      joinedAt: p.joinedAt.toISOString(),
      stories: st?.n ?? 0,
      replies: replyMap.get(p.id) ?? 0,
      heldReceived: st?.held ?? 0,
      isYou: !!viewerId && viewerId === p.id,
    };
  });
}

/** Total member count — a single cheap aggregate, used for pagination. */
export async function countMembers(): Promise<number> {
  const [row] = await db.select({ n: count(users.id) }).from(users);
  return row?.n ?? 0;
}

/**
 * The neighbouring members by join date, used for the prev/next pager.
 *
 * Two indexed single-row lookups instead of loading every member and
 * scanning them in JavaScript — the old approach was O(N) on every profile
 * view, which at a million members means a million rows moved per page load.
 */
export async function getNeighbourHandles(
  joinedAt: Date,
  handle: string,
): Promise<{ prev: string | null; next: string | null }> {
  const [before] = await db
    .select({ handle: users.handle })
    .from(users)
    .where(sql`(${users.joinedAt}, ${users.handle}) < (${joinedAt}, ${handle})`)
    .orderBy(sql`(${users.joinedAt}, ${users.handle}) desc`)
    .limit(1);

  const [after] = await db
    .select({ handle: users.handle })
    .from(users)
    .where(sql`(${users.joinedAt}, ${users.handle}) > (${joinedAt}, ${handle})`)
    .orderBy(sql`(${users.joinedAt}, ${users.handle}) asc`)
    .limit(1);

  return { prev: before?.handle ?? null, next: after?.handle ?? null };
}

export async function getMember(handle: string, viewerId: string | null) {
  const [row] = await db
    .select({
      id: users.id,
      handle: users.handle,
      carries: users.carries,
      note: users.note,
      joinedAt: users.joinedAt,
    })
    .from(users)
    .where(eq(users.handle, handle))
    .limit(1);
  if (!row) return null;

  const stories = await db
    .select({ n: count(posts.id), held: sql<number>`coalesce(sum(${posts.heldCount}),0)::int` })
    .from(posts)
    .where(eq(posts.userId, row.id));
  const replyCount = await db
    .select({ n: count(replies.id) })
    .from(replies)
    .where(eq(replies.userId, row.id));

  return {
    id: row.id,
    handle: row.handle,
    carries: row.carries ?? [],
    note: row.note,
    joinedAt: row.joinedAt.toISOString(),
    stories: stories[0]?.n ?? 0,
    heldReceived: stories[0]?.held ?? 0,
    replies: replyCount[0]?.n ?? 0,
    isYou: !!viewerId && viewerId === row.id,
  };
}

/* ── notices ─────────────────────────────────────────────────────────────── */

export type NoticeDTO = {
  id: string;
  kind: string;
  read: boolean;
  createdAt: string;
  actorHandle: string;
  postTitle: string;
  postId: string;
};

export async function getNotifications(userId: string): Promise<NoticeDTO[]> {
  const rows = await db
    .select({
      id: notifications.id,
      kind: notifications.kind,
      read: notifications.read,
      createdAt: notifications.createdAt,
      actorHandle: users.handle,
      postTitle: posts.title,
      postId: posts.id,
    })
    .from(notifications)
    .innerJoin(users, eq(notifications.actorId, users.id))
    .innerJoin(posts, eq(notifications.postId, posts.id))
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(20);

  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    read: r.read,
    createdAt: r.createdAt.toISOString(),
    actorHandle: r.actorHandle,
    postTitle: r.postTitle || "an untitled story",
    postId: r.postId,
  }));
}

export async function getUnreadCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: count(notifications.id) })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.read, false)));
  return row?.n ?? 0;
}
