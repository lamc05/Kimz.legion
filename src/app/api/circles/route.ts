import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getCircles } from "@/lib/queries";

export const dynamic = "force-dynamic";

/**
 * Public list of circles with the viewer's membership flags.
 * `?mine=1` narrows it to the circles the member has joined.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser(req);
  const mineOnly = new URL(req.url).searchParams.get("mine") === "1";
  const circles = await getCircles(user?.id ?? null);
  return NextResponse.json({
    circles: mineOnly ? circles.filter((c) => c.joined) : circles,
  });
}
