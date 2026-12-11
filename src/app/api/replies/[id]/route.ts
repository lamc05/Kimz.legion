import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { replies } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(req: Request, { params }: Ctx) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await params;

  const [row] = await db
    .delete(replies)
    .where(and(eq(replies.id, id), eq(replies.userId, user.id)))
    .returning({ id: replies.id, postId: replies.postId });

  if (!row) return NextResponse.json({ error: "Not your reply." }, { status: 403 });
  return NextResponse.json({ ok: true, postId: row.postId });
}
