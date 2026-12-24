// The last search, kept in this browser for half an hour, so that coming
// back from a repository shows it again: the text, every filter, the page and
// Scout's list. Decided once per mount (bug register R-230).

const KEY = "sefgh_search_cache";
const EXPIRY_MS = 30 * 60 * 1000;

/** The remembered search, or null when there is none, it is old, or storage is off. */
export function readLastSearch(now = Date.now()) {
  if (typeof window === "undefined") return null;
  try {
    const last = JSON.parse(localStorage.getItem(KEY));
    // Entries from before SCOUT-002 did not say which filters they were made with.
    if (!last?.search?.query || now - last.timestamp > EXPIRY_MS) return null;
    return last;
  } catch {
    return null;
  }
}

/** Remembers { search, results, totalCount, partial, searchTime, currentPage, picks }. */
export function rememberSearch(shown, now = Date.now()) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...shown, timestamp: now }));
  } catch {
    // Storage may be full or off; going back then searches again.
  }
}

/** Signing out: the next person at this browser must not see it. */
export function forgetLastSearch() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}

/**
 * "restore" when the remembered search answers the URL query (or there is
 * none), with exact results or with Scout's list,
 * "search" when the URL has a query it does not answer, else "none".
 */
export function mountSearchAction(last, initialQuery) {
  const query = initialQuery || "";
  const some = (list) => Array.isArray(list) && list.length > 0;
  const usable = some(last?.results) || some(last?.picks?.repos);
  if (usable && (!query || query === last.search.query)) return "restore";
  return query ? "search" : "none";
}
