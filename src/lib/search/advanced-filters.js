// The filters the search API sends on to GitHub beside language and stars
// (bug register R-017): license, the last push, topics and forks.

const RANGE_DAYS = { day: 1, week: 7, month: 30, year: 365 };
const HOUR_MS = 60 * 60 * 1000;

/**
 * "Past week" as a condition on the last push: ">=2026-12-17T12:00:00Z", or
 * "" for any time. It goes by the hour, so that "past 24 hours" is not two
 * days late in the evening, and it may include up to an hour more, never less.
 */
export function pushedSince(dateRange, now = new Date()) {
  const days = RANGE_DAYS[dateRange];
  if (!days) return "";
  const since = Math.floor(now.getTime() / HOUR_MS - days * 24) * HOUR_MS;
  return ">=" + new Date(since).toISOString().replace(".000Z", "Z");
}

/** Appends the filters that are on to a search's URLSearchParams. */
export function appendAdvancedFilters(params, filters = {}, now = new Date()) {
  if (filters.license) params.append("license", filters.license);
  const pushed = pushedSince(filters.dateRange, now);
  if (pushed) params.append("pushed", pushed);
  const topics = (filters.topics || []).filter(Boolean);
  if (topics.length > 0) params.append("topic", topics.join(","));
  if (filters.forks) params.append("forks", filters.forks);
  return params;
}
