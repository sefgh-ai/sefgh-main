"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { MobileBottomNav } from "@/components/search/MobileBottomNav";
import { useGitHubSearch } from "@/hooks/search/useGitHubSearch";
import { useStoredChoice } from "@/hooks/home/useStoredChoice";
import { createClient } from "@/lib/supabase/client";
import { formatNumber } from "@/lib/utils/formatters";
import HomeShell from "@/components/home/HomeShell";
import SearchBar from "./SearchBar";
import { LanguageOffer, SearchFilterChips } from "./SearchFilterChips";
import SearchResultsViews, { ViewSwitch } from "./SearchResultsViews";
import ScoutPicks from "./ScoutPicks";
import styles from "@/components/home/home.module.css";

const EXAMPLES = [
  ["Web", "a full-stack Next.js boilerplate with auth"],
  ["AI & ML", "a local LLM runner with a REST API"],
  ["Graphics", "a 3D rendering engine in Rust"],
  ["Data", "a real-time data visualization library"],
  ["Mobile", "a lightweight mobile OS in Swift"],
  ["Games", "a game engine built with C++ and Lua"],
];

const NO_FILTER = JSON.stringify(["", "", "all", "", ""]);

// Platform numbers, from the same platform_stats table the old banner read.
function usePlatformStats() {
  const [supabase] = useState(() => createClient());
  const [stats, setStats] = useState(null);
  useEffect(() => {
    let alive = true;
    supabase
      .from("platform_stats")
      .select("stat_key, stat_value")
      .then(({ data, error }) => {
        if (!alive || error || !data) return;
        setStats(Object.fromEntries(data.map((r) => [r.stat_key, r.stat_value])));
      });
    return () => {
      alive = false;
    };
  }, [supabase]);
  return stats;
}

/**
 * Search (/search), redesigned in SEARCH-001 on the approved "Commit"
 * direction, inside Home's rail. The search itself is unchanged
 * (useGitHubSearch: /api/github/search, filters, pages, history, cache).
 * New: filter chips re-run the current search when changed, results switch
 * between Rows / Cards / Table (remembered). Links preserve results in this tab.
 * A search that describes a project also gets Scout's list, above the exact
 * matches (SCOUT-001, useScoutPicks).
 */
export default function SearchView({ fontClassName = "" }) {
  const { user } = useAuth();
  const s = useGitHubSearch(user?.id);
  const stats = usePlatformStats();
  const [storedView, setStoredView] = useStoredChoice("sefgh.searchView");
  const view = storedView === "cards" || storedView === "table" ? storedView : "rows";

  const hasResults = s.searchResults.length > 0;
  // A search has run (or was restored from the cache) once it has a time.
  const searched = hasResults || s.searchTime != null;
  const showsResults = hasResults || Boolean(s.picks);

  // A filter the user changes re-runs the current search, also while it is
  // still running: a chip must not stand over results it did not filter. Only
  // user changes count: filters the hook restores from its cache must not
  // trigger another request.
  const filterKey = JSON.stringify([s.language, s.stars, s.sort, s.advancedFilters.license, s.advancedFilters.dateRange]);
  const filtered = filterKey !== NO_FILTER;
  const userChangedFilter = useRef(false);
  const byUser = (set) => (v) => {
    userChangedFilter.current = true;
    set(v);
  };
  const { handleSearch, searchQuery } = s;
  useEffect(() => {
    if (!userChangedFilter.current) return;
    userChangedFilter.current = false;
    if ((searched || s.loading || s.picks) && searchQuery.trim()) handleSearch(null, searchQuery);
    // Only a filter change should re-run; typing in the bar must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey]);

  const runSearch = (text) => {
    if (!text?.trim()) return;
    handleSearch(null, text);
  };

  return (
    <div className={`dark min-h-screen shrink-0 ${styles.root} ${fontClassName}`}>
      <HomeShell user={user} showSearch={false} title="Search">
        <div className="mx-auto w-full max-w-[1100px] px-4 pb-28 pt-7 sm:px-8 md:pb-12">
          {!showsResults && !s.loading && (
            <div className={`${styles.over} mb-6 w-fit`}>
              <p className={styles.eyebrow}>Search</p>
              <h1 className={`mt-2.5 text-[28px] font-bold tracking-[-0.035em] sm:text-4xl ${styles.display}`}>Find a repository</h1>
            </div>
          )}

          <SearchBar
            query={s.searchQuery}
            setQuery={s.setSearchQuery}
            onSearch={runSearch}
            loading={s.loading}
            hasResults={showsResults}
            autoFocus={!showsResults}
          >
            {/* A filter that is on always shows, also after a search that failed. */}
            {(showsResults || s.loading || searched || filtered) && (
              <SearchFilterChips
                language={s.language}
                setLanguage={byUser(s.setLanguage)}
                stars={s.stars}
                setStars={byUser(s.setStars)}
                sort={s.sort}
                setSort={byUser(s.setSort)}
                advancedFilters={s.advancedFilters}
                setAdvancedFilters={byUser(s.setAdvancedFilters)}
                onClear={() => {
                  userChangedFilter.current = true;
                  s.handleClearFilters();
                }}
              />
            )}
          </SearchBar>

          {s.picks && <ScoutPicks picks={s.picks} />}

          {hasResults || s.loading ? (
            <div className="mt-4">
              <SearchResultsViews
                toolbar={
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-2.5 pl-[18px] pr-2.5">
                    <p className={`text-[13px] text-[var(--l-muted)] ${styles.mono}`} aria-live="polite">
                      {s.loading ? (
                        "Searching…"
                      ) : (
                        <>
                          <b className="font-semibold text-[var(--l-ink)]">{formatNumber(s.totalCount)}</b>{" "}
                          {s.picks ? "with every word you typed" : "repositories"}
                          {s.searchTime ? <span className="hidden sm:inline">{` · ${s.searchTime}s`}</span> : null}
                        </>
                      )}
                    </p>
                    <span className="order-last ml-auto">
                      <ViewSwitch view={view} onChange={setStoredView} />
                    </span>
                    {hasResults && !s.loading && !s.picks && !s.language && <LanguageOffer query={s.searchQuery} onChoose={byUser(s.setLanguage)} />}
                    {s.partial && !s.loading && (
                      <p className="order-last w-full text-[13px] text-[var(--l-muted)]">GitHub ran out of time, so some matches may be missing. Searching again can bring more.</p>
                    )}
                  </div>
                }
                view={view}
                repos={s.searchResults}
                loading={s.loading}
                pagePending={s.loadingMore}
                totalCount={s.totalCount}
                currentPage={s.currentPage}
                onPageChange={s.handlePageChange}
              />
            </div>
          ) : s.picks ? (
            // Only when exact search did answer, and with nothing.
            searched && !s.partial && <p className={`${styles.over} mt-4 w-fit text-[13px] text-[var(--l-muted)]`}>No repository has every word you typed.</p>
          ) : searched ? (
            <div className={`${styles.card} mt-4 px-6 py-16 text-center`}>
              <p className={`text-base font-bold ${styles.display}`}>{s.partial ? "GitHub ran out of time" : "No repositories found"}</p>
              <p className="mt-1.5 text-sm text-[var(--l-muted)]">
                {s.partial ? "It found nothing before it stopped looking. Search again, or use fewer words." : "Try other words, or clear the filters."}
              </p>
            </div>
          ) : (
            <>
              <div className={`${styles.over} mb-8 mt-7 flex w-fit gap-9`}>
                {[
                  ["repos_indexed", "repos indexed"],
                  ["total_searches", "searches run"],
                ].map(([key, label]) => (
                  <div key={key}>
                    <b className={`block text-[22px] font-bold leading-none ${styles.display}`}>
                      {stats && stats[key] != null ? formatNumber(stats[key]) : "—"}
                    </b>
                    <span className={`text-xs text-[var(--l-muted)] ${styles.mono}`}>{label}</span>
                  </div>
                ))}
              </div>
              <div className={`${styles.over} mb-3 w-fit`}>
                <p className={styles.eyebrow}>Try a search</p>
              </div>
              <ul className="grid relative gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {EXAMPLES.map(([topic, q]) => (
                  <li key={q}>
                    <button
                      type="button"
                      onClick={() => {
                        s.setSearchQuery(q);
                        runSearch(q);
                      }}
                      className={`${styles.card} ${styles.row} h-full w-full p-[18px] text-left ${styles.focusRing}`}
                    >
                      <span className={`mb-2.5 block text-xs text-[var(--l-quiet)] ${styles.mono}`}>
                        # {topic}
                      </span>
                      <span className={`text-[15px] leading-snug ${styles.mono}`}>
                        <span className="text-[var(--l-quiet)]">❯</span> {q}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </HomeShell>

      <MobileBottomNav user={user} />
    </div>
  );
}
