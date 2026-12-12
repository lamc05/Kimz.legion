import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { randomBytes } from "crypto";
import { generateHandle } from "./handle";

/**
 * Allocates a unique handle by attempting the insert directly.
 *
 * The check-then-insert pattern used previously raced: two simultaneous
 * sign-ups both saw the handle as free, and the second insert hit the unique
 * index, surfacing as a 500. Retrying on a unique violation resolves the race
 * without any locking.
 *
 * Every member's password hash is an unknowable random value unless one is
 * supplied, so a Google- or Firebase-only account cannot be signed into by
 * anyone guessing.
 */
export async function allocateUser(input: {
  handle: string;
  email: string;
  passwordHash?: string;
  googleId?: string;
  firebaseUid?: string;
  note?: string;
}): Promise<
  | { ok: true; id: string; handle: string }
  | { ok: false; reason: "email_taken" | "exhausted" | "unknown" }
> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const handle =
      attempt === 0
        ? // a caller-supplied handle is honoured; otherwise generate a readable
          // anonymous one rather than a fragment of an opaque uid
          input.handle || generateHandle()
        : `${input.handle || generateHandle()}_${randomBytes(2).toString("hex")}`;

    try {
      const [row] = await db
        .insert(users)
        .values({
          handle,
          email: input.email,
          passwordHash: input.passwordHash ?? randomBytes(24).toString("base64url"),
          googleId: input.googleId,
          firebaseUid: input.firebaseUid,
          note: input.note ?? "",
        })
        .returning({ id: users.id, handle: users.handle });

      return { ok: true, id: row.id, handle: row.handle };
    } catch (err) {
      // Drizzle wraps driver errors in DrizzleQueryError, so the Postgres
      // fields live on `cause` rather than on the error itself. Reading
      // `err.code` directly was why the retry never fired and a duplicate
      // handle surfaced as a 503.
      const wrapped = err as { code?: string; cause?: { code?: string; constraint?: string } };
      const code = wrapped.cause?.code ?? wrapped.code;
      const constraint = wrapped.cause?.constraint ?? "";

      if (code === "23505" && constraint.includes("handle")) continue; // retry
      if (code === "23505" && constraint.includes("email")) {
        return { ok: false, reason: "email_taken" };
      }
      if (code === "23505") continue;
      return { ok: false, reason: "unknown" };
    }
  }

  return { ok: false, reason: "exhausted" };
}

/** Fetches an account by email, or null. */
export async function findUserByEmail(email: string) {
  const [row] = await db
    .select({ id: users.id, handle: users.handle, googleId: users.googleId, firebaseUid: users.firebaseUid })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return row ?? null;
}
