/**
 * Anonymous handle generation.
 *
 * The previous scheme produced `f_<first 10 chars of the Firebase uid>` —
 * e.g. `f_vzntdcdwmu`. Technically valid, but it reads as a machine id rather
 * than a member, which is exactly the opposite of what a wall of anonymous
 * people should look like. Someone signing in with Google and landing on that
 * handle would reasonably conclude the sign-up had failed.
 *
 * Handles are built from two word lists chosen to be neutral: no real names,
 * no places, nothing that identifies anyone. They read like the seeded
 * members do — `quiet_engine`, `paper_bag`, `nightport`.
 */

const FIRST = [
  "quiet", "slow", "late", "soft", "far", "still", "plain", "humble",
  "steady", "simple", "open", "calm", "cool", "dim", "pale", "grey",
  "warm", "gentle", "patient", "willing", "brave", "tired", "young",
  "small", "deep", "wide", "old", "next", "other", "some",
];

const SECOND = [
  "engine", "harbour", "lantern", "compass", "anchor", "kettle", "porch",
  "bridge", "window", "garden", "letter", "pocket", "candle", "mirror",
  "ladder", "riddle", "signal", "shelter", "passage", "threshold",
  "lantern", "thistle", "cedar", "pebble", "drifter", "wanderer",
  "keeper", "mender", "listens", "carries", "remembers", "holds",
];

function pick(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * A readable, anonymous handle such as `steady_lantern`.
 *
 * Returns a candidate only — collision resolution lives in allocateUser(),
 * which retries with a numeric suffix when the unique index objects.
 */
export function generateHandle(): string {
  return `${pick(FIRST)}_${pick(SECOND)}`;
}
