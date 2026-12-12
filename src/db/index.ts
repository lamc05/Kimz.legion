import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * Lazily-initialised database client.
 *
 * The module must NOT throw at import time. Vercel (and any platform that
 * prerenders or collects page data) imports every route module during the
 * build, when no runtime env may be bound yet — a throwing top-level client
 * makes the whole deployment fail with
 * `Failed to collect page data for <route>` even for routes that never touch
 * the database.
 *
 * Instead we create the pool on first *use*, and only then require the URL. A
 * missing URL at that point is a real runtime error worth throwing.
 */
const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsDrizzle?: ReturnType<typeof drizzle>;
};

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add it in your Vercel project's environment variables (or .env locally).",
    );
  }
  return url;
}

function getPool(): Pool {
  if (!globalForDb.__arenaNextJsPostgresqlPool) {
    globalForDb.__arenaNextJsPostgresqlPool = new Pool({
      connectionString: databaseUrl(),
      // keep idle clients bounded so serverless instances release memory
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return globalForDb.__arenaNextJsPostgresqlPool;
}

export function getDb(): ReturnType<typeof drizzle> {
  if (!globalForDb.__arenaNextJsDrizzle) {
    globalForDb.__arenaNextJsDrizzle = drizzle(getPool());
  }
  return globalForDb.__arenaNextJsDrizzle;
}

/**
 * Proxy so `import { db } from "@/db"` keeps working everywhere while the real
 * client is only constructed on the first query. Any operation on `db` other
 * than a query would reach `getDb()` too, which is the correct behaviour.
 */
export const db = new Proxy({} as ReturnType<typeof drizzle>, {
  get(_target, prop, receiver) {
    const real = getDb() as unknown as Record<string | symbol, unknown>;
    const value = real[prop];
    return typeof value === "function" ? value.bind(real) : value ?? Reflect.get(real, prop, receiver);
  },
});

export { getPoolShared as pool } from "./pool";
