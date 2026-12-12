import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { authorizeUrl, googleConfigured } from "@/lib/google";
import { canonicalOrigin } from "@/lib/origin";

export const dynamic = "force-dynamic";

/**
 * Step 1 of Sign in with Google.
 *
 * Stores a short-lived random `state` cookie (the CSRF token Google echoes
 * back) and sends the browser to Google's consent screen. The origin is
 * derived from the incoming request so the redirect URI matches exactly what
 * Google has registered — a mismatch here is the most common OAuth failure.
 */
export async function GET(req: Request) {
  if (!googleConfigured()) {
    return NextResponse.json(
      {
        error:
          "Google sign-in is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, then redeploy.",
      },
      { status: 503 },
    );
  }

  const origin = await canonicalOrigin();
  const state = randomBytes(24).toString("hex");

  const store = await cookies();
  store.set("kl_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
    secure: origin.startsWith("https://"),
  });

  return NextResponse.redirect(authorizeUrl(origin, state), 302);
}
