import { NextResponse } from "next/server";
import { firebaseConfigured, publicFirebaseConfig } from "@/lib/firebase";
import { googleConfigured } from "@/lib/google";

export const dynamic = "force-dynamic";

/**
 * Which sign-in methods this deployment actually has credentials for, so the
 * button can disappear instead of 503-ing when someone has not set them up.
 * Only public Firebase config is returned — never a secret.
 */
export async function GET() {
  return NextResponse.json({
    firebase: firebaseConfigured(),
    google: googleConfigured(),
    config: firebaseConfigured() ? publicFirebaseConfig() : null,
  });
}
