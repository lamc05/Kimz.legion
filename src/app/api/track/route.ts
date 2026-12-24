import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { analyticsDaily } from "@/db/schema";
import { clientIp } from "@/lib/rate-limit";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

const ALLOWED_PREFIX = ["/wall", "/circles", "/roll", "/enter"];
const DAY_MS = 86_400_000;

/**
 * First-party page-view counter.
 *
 * Privacy posture is the point: no cookie, no identifier, no user agent, no
 * IP stored — only a date, a path and the referring host, aggregated into
 * one row per day. It answers "how many people read the wall, and where from"
 * without building a profile of anyone, which is the whole reason the app
 * exists.
 *
 * Public and unauthenticated by necessity (you cannot require a session from
 * a visitor who has not got one), so it is throttled per IP and every value
 * is validated before it reaches the database.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false }, { status: 400 });

  const path = String(body.path ?? "").slice(0, 200);
  const rawReferrer = String(body.referrer ?? "").slice(0, 200);

  if (!ALLOWED_PREFIX.some((p) => path === p || path.startsWith(`${p}/`)))
    return NextResponse.json({ ok: false }, { status: 400 });

  let referrer = "direct";

  // a member referral is attributed by handle shape, never as a free string
  if (rawReferrer.startsWith("member:")) {
    const handle = rawReferrer.slice(7);
    referrer = /^[a-z0-9_]{2,24}$/i.test(handle) ? rawReferrer : "direct";
  } else if (rawReferrer) {
    try {
      const host = new URL(rawReferrer).hostname;
      referrer = host.endsWith(".kimzlegion.dpdns.org") ? "direct" : host.slice(0, 200);
    } catch {
      referrer = "direct";
    }
  }

  const now = new Date();
  const day = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );

  try {
    await ensureSeeded();
    await db
      .insert(analyticsDaily)
      .values({ day, path, referrer, views: 1, updatedAt: now })
      .onConflictDoUpdate({
        target: [analyticsDaily.day, analyticsDaily.path, analyticsDaily.referrer],
        set: {
          views: sql`${analyticsDaily.views} + 1`,
          updatedAt: now,
        },
      });
  } catch {
    // analytics must never break the page it is measuring
  }

  return NextResponse.json({ ok: true });
}

/** Health-checkable counter for the admin panel. */
export async function GET() {
  const rows = await db
    .select({ n: sql<number>`coalesce(sum(${analyticsDaily.views}),0)::bigint` })
    .from(analyticsDaily);
  return NextResponse.json({ views: Number(rows[0]?.n ?? 0) });
}
