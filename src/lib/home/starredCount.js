// Home's starred counter (PERF-002, R-294). It asks GET /api/repo/starred/count,
// which counts the caller's saved repositories in the database and never asks
// GitHub; the full list (/api/repo/starred) checks every row with GitHub.
export const STARRED_COUNT_PATH = "/api/repo/starred/count";

// The count a reply body carries, or null when there is none to show: Home
// shows null as unavailable, never as 0.
export function readStarredCount(body) {
  const count = body?.count;
  return Number.isSafeInteger(count) && count >= 0 ? count : null;
}
