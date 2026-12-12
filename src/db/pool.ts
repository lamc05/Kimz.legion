import { Pool } from "pg";

/**
 * Exported pool accessor, used by the health check. Created on first use —
 * see ./index.ts for why this must not happen at import time.
 */
const globalForPool = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export function getPoolShared(): Pool {
  if (!globalForPool.__arenaNextJsPostgresqlPool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set.");
    globalForPool.__arenaNextJsPostgresqlPool = new Pool({
      connectionString: url,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return globalForPool.__arenaNextJsPostgresqlPool;
}

export const pool = new Proxy({} as Pool, {
  get(_t, prop) {
    const real = getPoolShared() as unknown as Record<string | symbol, unknown>;
    const value = real[prop];
    return typeof value === "function" ? value.bind(real) : value;
  },
});
