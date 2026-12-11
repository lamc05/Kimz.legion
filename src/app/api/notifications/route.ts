import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getNotifications, getUnreadCount } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const [items, unread] = await Promise.all([
    getNotifications(user.id),
    getUnreadCount(user.id),
  ]);
  return NextResponse.json({ items, unread });
}

/** Body: `{ id }` marks one read, `{ all: true }` marks everything read. */
export async function POST(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const body = await req.json().catch(() => ({}));

  if (body.all) {
    await db
      .update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.userId, user.id), eq(notifications.read, false)));
    return NextResponse.json({ ok: true, unread: 0 });
  }

  const id = String(body.id ?? "");
  if (!id) return NextResponse.json({ error: "Missing notice." }, { status: 400 });

  await db
    .update(notifications)
    .set({ read: true })
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));

  return NextResponse.json({ ok: true, unread: await getUnreadCount(user.id) });
}
