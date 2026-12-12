const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * True for a canonical UUID.
 *
 * Postgres throws a malformed-text syntax error on anything else, which
 * surfaces as an unhandled 500. Checking first turns a bad id into a clean
 * 404 instead of a stack trace in the logs.
 */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}
