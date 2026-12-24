// A search as it was submitted. Paging and going back use this, not what the
// box and the menus hold by then: page 2 of "react" stays "react" while
// something else is being typed.
import { appendAdvancedFilters } from "@/lib/search/advanced-filters";

export const NO_FILTERS = { license: "", dateRange: "", topics: [], forks: "" };

/** The text and every filter, with the moment "past week" counts back from. */
export function submitSearch({ query, language = "", stars = "", sort = "all", advancedFilters = {} }, now = new Date()) {
  return { query, language, stars, sort, advancedFilters: { ...NO_FILTERS, ...advancedFilters }, at: now.toISOString() };
}

/** The request for one page of it (GET /api/github/search). */
export function searchParams(search, page = 1) {
  const params = new URLSearchParams({ q: search.query, sort: search.sort });
  if (page > 1) {
    params.append("page", String(page));
    params.append("per_page", "30");
  }
  if (search.language) params.append("language", search.language);
  if (search.stars) params.append("stars", search.stars);
  return appendAdvancedFilters(params, search.advancedFilters, new Date(search.at));
}
