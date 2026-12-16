import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { AdminNav } from "@/components/AdminNav";

export const dynamic = "force-dynamic";

/**
 * Admin shell.
 *
 * The role is read from the database on every request rather than taken from
 * the session, so demoting or suspending an account takes effect immediately
 * instead of at their next sign-in. The API enforces the same check — this
 * guard only keeps non-admins from rendering the chrome.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/enter?next=%2Fadmin");

  const [row] = await db
    .select({ role: users.role, status: users.status, handle: users.handle })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  if (!row) redirect("/enter?next=%2Fadmin");

  const claimed = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const isClaimer = !!claimed && user.email.toLowerCase() === claimed;

  if (row.status === "banned") redirect("/wall");
  if (!isClaimer && row.role !== "admin" && row.role !== "moderator") redirect("/wall");

  return (
    <div>
      <AdminNav role={isClaimer ? "admin" : row.role} handle={row.handle} />
      <div className="pt-2">{children}</div>
    </div>
  );
}
