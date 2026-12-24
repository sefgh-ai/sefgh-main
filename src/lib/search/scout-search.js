// When the search page asks Scout beside GitHub's exact search, and how
// Scout's list looks there (SCOUT-001).
import { repoRows } from "@/lib/chat/chat-view";
import { stepLabel } from "@/lib/chat/pending-answer";
import { pushedSince } from "@/lib/search/advanced-filters";
import { formatDate, formatNumber } from "@/lib/utils/formatters";

// GitHub's own syntax (language:go, "these words") says exactly what is
// wanted, so exact search answers it alone.
const SYNTAX = /"|(^|\s)-?[a-z]+:\S/i;

const wordsIn = (query) => query.trim().split(/\s+/).filter(Boolean).length;

/**
 * Whether a search describes a project instead of naming one. Exact search
 * finds only repositories that have every word: from three words on, its
 * first five results held a right one for 22% of the benchmark's searches,
 * and Scout's for 72% (docs/research/scout-2026/report.md).
 */
export function describes(query) {
  return !SYNTAX.test(query) && wordsIn(query) >= 3;
}

/** Whether a short search that found nothing is worth asking Scout about. A single word is a name. */
export function worthAnotherLook(query, found) {
  return found === 0 && !SYNTAX.test(query) && wordsIn(query) === 2;
}

/**
 * The page's filters as Scout takes them, or null while one is on that Scout
 * cannot apply. A list that ignored it would be wrong.
 */
export function scoutFilters({ language = "", stars = "", advancedFilters = {}, at = Date.now() } = {}) {
  const { license = "", dateRange, topics, forks } = advancedFilters;
  if (topics?.length > 0 || forks) return null;
  return { language, license, stars, pushed: pushedSince(dateRange, new Date(at)) };
}

export const NO_PICKS = null;

/**
 * Scout's list after one more event. It starts with the first event, so a
 * site where the route is off never shows a list that then goes away.
 */
export function picksAfter(picks, event) {
  const now = picks || { working: true, label: "", tags: [], repos: [], trail: null };
  switch (event?.type) {
    case "step":
      return { ...now, label: stepLabel(event.step), tags: event.need ? needTags(event.need) : now.tags };
    case "repos":
      return { ...now, repos: asResults(event.repos) };
    case "done":
      return { ...now, working: false, trail: event.trail || null };
    default:
      return now;
  }
}

/**
 * What Scout understood, in a few words each. The page shows them so that a
 * wrong reading can be seen and put right.
 */
export function needTags(need) {
  return [
    need.anchor && `alternative to ${need.anchor}`,
    ...(need.names || []),
    ...(need.terms || []),
    need.languages?.join(" or "),
    need.license && `${need.license} licence`,
    need.not_license && `no ${need.not_license} licence`,
    need.min_stars && `${formatNumber(need.min_stars)}+ stars`,
    need.maintained && "maintained",
    need.pushed_since && `worked on since ${formatDate(need.pushed_since, { month: "short" })}`,
    need.gems && "little known",
    ...(need.avoid || []).map((word) => `not ${word}`),
  ].filter(Boolean);
}

/** Scout's cards in the shape the result rows read, with the reason and warnings Scout adds. */
export function asResults(cards, now = Date.now()) {
  return repoRows(cards, now).map(({ repo, reason, warnings }) => ({
    full_name: repo.full_name,
    name: repo.full_name.split("/")[1],
    description: repo.description,
    language: repo.language || null,
    stargazers_count: repo.stargazers_count,
    forks_count: repo.forks_count,
    pushed_at: repo.pushed_at,
    reason,
    warnings,
  }));
}
