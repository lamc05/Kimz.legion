import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

/**
 * Administrative access.
 *
 * The panel can delete stories, suspend members and change circles, so the
 * gate is a real role check against the database rather than a client flag —
 * a forged value in the browser has no effect on what the server returns.
 */
export type AdminUser = { id: string; handle: string; role: string };

export async function requireAdmin(
  req: Request,
): Promise<{ admin: AdminUser } | { response: NextResponse }> {
  const user = await getCurrentUser(req);
  if (!user) {
    return {
      response: NextResponse.json({ error: "Not signed in." }, { status: 401 }),
    };
  }

  // The account that matches ADMIN_EMAIL is an administrator regardless of
  // its stored role. This is how you claim the panel: set the variable to the
  // address you signed up with. No password is hardcoded anywhere, and no
  // account is privileged by a name baked into the repository.
  const claimed = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (claimed && user.email.toLowerCase() === claimed) {
    return { admin: { id: user.id, handle: user.handle, role: "admin" } };
  }

  // role is read fresh from the database, not from the session, so a role
  // change takes effect immediately and a suspended admin loses access
  const [row] = await db
    .select({ id: users.id, handle: users.handle, role: users.role, status: users.status })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  if (!row) {
    return { response: NextResponse.json({ error: "Not found." }, { status: 404 }) };
  }
  if (row.status === "banned") {
    return { response: NextResponse.json({ error: "This account is banned." }, { status: 403 }) };
  }
  if (row.role !== "admin" && row.role !== "moderator") {
    return {
      response: NextResponse.json(
        { error: "You do not have access to this area." },
        { status: 403 },
      ),
    };
  }

  return { admin: { id: row.id, handle: row.handle, role: row.role } };
}

/** Records an administrative action. Never throws into the request path. */
export async function audit(
  actorId: string | null,
  action: string,
  detail: string,
  target?: { type: string; id: string },
): Promise<void> {
  try {
    await db.insert(auditLog).values({
      actorId,
      action,
      targetType: target?.type ?? null,
      targetId: target?.id ?? null,
      detail: detail.slice(0, 500),
    });
  } catch {
    // an audit write must never turn a successful action into a failure
  }
}

/** Convenience wrapper: runs the handler only for admins. */
export async function adminRoute<T>(
  req: Request,
  fn: (admin: AdminUser) => Promise<T>,
): Promise<T | NextResponse> {
  const gate = await requireAdmin(req);
  if ("response" in gate) return gate.response;
  try {
    return await fn(gate.admin);
  } catch (err) {
    return NextResponse.json(
      {
        error: "Something went wrong.",
        detail: err instanceof Error ? err.message.slice(0, 200) : undefined,
      },
      { status: 500 },
    );
  }
}
