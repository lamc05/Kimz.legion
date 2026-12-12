import { db } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * Deployment health check.
 *
 * Distinguishes the three states you hit when deploying, so a failing check
 * tells you what to fix rather than just returning a bare false:
 *
 *   200 {"ok":true}                     ready
 *   503 {"ok":false,"configured":false} DATABASE_URL is not bound
 *   500 {"ok":false,"configured":true}  set, but the database is unreachable
 *
 * The connection string itself is never echoed back.
 */
export async function GET() {
  const configured = !!process.env.DATABASE_URL;

  if (!configured) {
    return Response.json(
      {
        ok: false,
        configured: false,
        reason:
          "DATABASE_URL is not set. Add it in your hosting provider's environment variables.",
      },
      { status: 503 },
    );
  }

  try {
    const started = Date.now();
    await db.execute(sql`select 1`);
    return Response.json({
      ok: true,
      configured: true,
      latencyMs: Date.now() - started,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        configured: true,
        reason:
          "DATABASE_URL is set but the connection failed. On Vercel use the pooled connection string (Neon -pooler host, Supabase port 6543) and make sure the database allows connections from your app's region.",
        detail: err instanceof Error ? err.message.slice(0, 200) : undefined,
      },
      { status: 500 },
    );
  }
}
