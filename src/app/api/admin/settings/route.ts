import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { adminRoute, audit } from "@/lib/admin";

export const dynamic = "force-dynamic";

/**
 * Feature switches the operator can flip without a redeploy.
 *
 * Deliberately a small, closed set — an admin panel with an arbitrary
 * key/value editor is a foot-gun. Each key has an explicit shape below, and
 * anything unknown is rejected rather than stored.
 */
const FLAGS = {
  registration_open: "true",
  media_uploads: "true",
  google_signin: "true",
  safe_mode_default: "false",
  require_content_note: "false",
  scribe_enabled: "true",
} as const;

const ALLOWED = new Set(Object.keys(FLAGS));

export async function GET(req: Request) {
  return adminRoute(req, async () => {
    const rows = await db.select().from(settings);
    const stored = new Map(rows.map((r) => [r.key, r.value]));

    return NextResponse.json({
      flags: Object.fromEntries(
        Object.entries(FLAGS).map(([k, fallback]) => [
          k,
          stored.has(k) ? stored.get(k) === "true" : fallback === "true",
        ]),
      ),
      updatedAt:
        rows.length > 0
          ? new Date(Math.max(...rows.map((r) => r.updatedAt.getTime()))).toISOString()
          : null,
      source: rows.length > 0 ? "stored" : "defaults",
    });
  });
}

export async function PATCH(req: Request) {
  return adminRoute(req, async (admin) => {
    const body = await req.json().catch(() => null);
    const flags = body?.flags;
    if (!flags || typeof flags !== "object")
      return NextResponse.json({ error: "No flags sent." }, { status: 400 });

    const entries = Object.entries(flags as Record<string, unknown>).filter(([k]) =>
      ALLOWED.has(k),
    );
    if (!entries.length)
      return NextResponse.json({ error: "No recognised flags." }, { status: 400 });

    const changed: string[] = [];
    for (const [key, value] of entries) {
      const next = value ? "true" : "false";
      await db
        .insert(settings)
        .values({ key, value: next })
        .onConflictDoUpdate({
          target: settings.key,
          set: { value: next, updatedAt: new Date() },
        });
      changed.push(`${key}=${next}`);
    }

    await audit(admin.id, "settings.update", changed.join(", "), {
      type: "settings",
      id: "flags",
    });

    return NextResponse.json({ ok: true, changed });
  });
}
