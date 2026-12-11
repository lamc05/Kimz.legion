import type { Config } from "drizzle-kit";

/**
 * Drizzle Kit configuration.
 *
 * The connection string comes from the environment so no credential is ever
 * committed. `.env` is loaded explicitly because drizzle-kit does not read it
 * for you.
 */
import "dotenv/config";

const url = process.env.DATABASE_URL;

if (!url) {
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env and fill it in.",
  );
}

export default {
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url },
} satisfies Config;
