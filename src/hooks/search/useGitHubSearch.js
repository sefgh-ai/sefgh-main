import { useState, useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ActivityLogger } from "@/lib/activity-logger";
import { logError } from "@/lib/error-tracking";
import { saveSearchHistory } from "@/lib/supabase/search-history";
import { mountSearchAction, readLastSearch, rememberSearch } from "@/lib/search/restore";
import { NO_FILTERS, searchParams, submitSearch } from "@/lib/search/search-request";
import { describes, scoutFilters, worthAnotherLook } from "@/lib/search/scout-search";
import { useScoutPicks } from "@/hooks/search/useScoutPicks";

const NOTHING = { search: null, results: [], totalCount: 0, partial: false, searchTime: null, currentPage: 1 };

/**
 * Custom hook for GitHub repository search with history tracking
 *
 * What is typed and chosen (searchQuery, language, ...) is separate from what
 * was submitted: paging, Back and Scout's list go by the submitted search. A
 * newer request ends the one before it, so a late answer never replaces it.
 * Leaving the page ends it too (R-296).
 *
 * @param {string} userId - User ID for saving search history to database
 * @returns {Object} result
 * @returns {string} result.searchQuery - The text in the search box
 * @returns {Function} result.setSearchQuery - Set the text
 * @returns {Array} result.searchResults - Array of GitHub repository results
 * @returns {boolean} result.loading - Loading state indicator
 * @returns {string} result.language - Selected language filter
 * @returns {Function} result.setLanguage - Set language filter
 * @returns {string} result.sort - Current sort option
 * @returns {Function} result.setSort - Set sort option
 * @returns {string} result.stars - Star count filter
 * @returns {Function} result.setStars - Set stars filter
 * @returns {Function} result.handleSearch - Execute search (async)
 * @returns {Function} result.handleClearFilters - Clear all filters
 * @returns {Function} result.handlePageChange - Show another page of the submitted search
 * @returns {boolean} result.partial - GitHub ran out of time, so there may be more matches
 * @returns {Object|null} result.picks - Scout's list for a search that describes a project (SCOUT-001)
 */
export function useGitHubSearch(userId) {
  const urlParams = useSearchParams();
  const initialQuery = urlParams.get("q") || "";
  const mounted = useRef(false);

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [language, setLanguage] = useState("");
  const [sort, setSort] = useState("all");
  const [stars, setStars] = useState("");
  const [advancedFilters, setAdvancedFilters] = useState(NO_FILTERS);

  const [searchResults, setSearchResults] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [partial, setPartial] = useState(false);
  const [searchTime, setSearchTime] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const { picks, ask: askScout, show: showPicks } = useScoutPicks();

  const shown = useRef(null); // the search on the screen, as Back brings it back
  const asking = useRef(null); // the request under way

  const begin = useCallback(() => {
    asking.current?.abort();
    const mine = new AbortController();
    asking.current = mine;
    return { signal: mine.signal, superseded: () => asking.current !== mine };
  }, []);

  // Leaving ends what is still running: a late answer would replace what a
  // newer visit remembered, or remember a search after signing out. React's
  // development remount also comes through here, so mounting starts afresh.
  const leave = useCallback(() => {
    asking.current?.abort();
    asking.current = null;
    showPicks(null);
    mounted.current = false;
  }, [showPicks]);
  useEffect(() => leave, [leave]);

  const show = useCallback((next) => {
    shown.current = next.search ? next : null;
    setSearchResults(next.results);
    setTotalCount(next.totalCount);
    setPartial(next.partial);
    setSearchTime(next.searchTime);
    setCurrentPage(next.currentPage);
  }, []);

  const handleSearch = useCallback(
    async (e, queryOverride = null) => {
      e?.preventDefault();

      const query = queryOverride || searchQuery;
      if (!query.trim()) {
        toast.error("Please enter a search query");
        return;
      }

      const search = submitSearch({ query, language, stars, sort, advancedFilters });
      const { signal, superseded } = begin();
      setLoading(true);
      setLoadingMore(false);
      setSearchTime(null); // no answer yet for this search

      // Exact search needs every word to match, so a description finds little
      // or nothing there. Scout looks for what it means, at the same time.
      const filters = scoutFilters(search);
      const described = Boolean(filters) && describes(query);
      let picksDone = null;
      const lookFurther = () =>
        askScout(query, filters, (list) => {
          picksDone = list;
          if (shown.current?.search !== search) return; // exact search is not done, or this one is over
          shown.current = { ...shown.current, picks: list };
          rememberSearch(shown.current);
        });
      if (described) lookFurther();
      else showPicks(null);

      const startTime = performance.now();
      try {
        const data = await fetchPage(search, 1, signal);
        if (superseded()) return;

        const total = data.total_count || 0;
        show({
          search,
          results: data.items || [],
          totalCount: total,
          partial: Boolean(data.incomplete_results),
          searchTime: ((performance.now() - startTime) / 1000).toFixed(2),
          currentPage: 1,
          picks: picksDone,
        });
        rememberSearch(shown.current);
        // "Found 0" would be wrong while Scout is still looking, or when GitHub gave up.
        if (total > 0 || !(described || data.incomplete_results)) toast.success(`Found ${total} repositories`);
        if (filters && !described && worthAnotherLook(query, total)) lookFurther();

        // Log search activity
        ActivityLogger.search(query);

        // Save to search history in database (if user is authenticated)
        if (userId) {
          saveSearchHistory(userId, query.trim(), "search", {
            filters: { language, sort, stars },
            resultsCount: total,
          });
        }
      } catch (error) {
        if (superseded()) return;
        console.error("Search error:", error);
        logError("search_failed", error, {
          searchQuery: query,
          language,
          sort,
          stars,
        });
        toast.error(error.message || "Failed to search repositories");
        // The results of another search must not stand under this one's text.
        show(NOTHING);
      } finally {
        if (!superseded()) setLoading(false);
      }
    },
    [searchQuery, sort, language, stars, advancedFilters, userId, askScout, showPicks, begin, show]
  );

  // On mount, either restore the last search or run the URL query, never
  // both: running both in one commit searched with the default filters under
  // the restored ones (R-230). The first render's handleSearch uses the URL
  // query and default filters, which is what a fresh URL search means.
  useEffect(() => {
    if (mounted.current) return;
    mounted.current = true;

    const last = readLastSearch();
    const action = mountSearchAction(last, initialQuery);
    if (action === "restore") {
      setSearchQuery(last.search.query);
      setLanguage(last.search.language);
      setStars(last.search.stars);
      setSort(last.search.sort);
      setAdvancedFilters(last.search.advancedFilters);
      show(last);
      showPicks(last.picks);
    } else if (action === "search") {
      handleSearch();
    }
  }, [initialQuery, handleSearch, show, showPicks]);

  const handleClearFilters = useCallback(() => {
    setLanguage("");
    setSort("all");
    setStars("");
    setAdvancedFilters(NO_FILTERS);
  }, []);

  // Another page of the search on the screen, whatever the box holds by now.
  const handlePageChange = useCallback(
    async (page) => {
      const now = shown.current;
      if (loading || loadingMore || !now || page === now.currentPage) return;

      const { signal, superseded } = begin();
      setLoadingMore(true);
      try {
        const data = await fetchPage(now.search, page, signal);
        if (superseded()) return;
        show({
          ...shown.current, // Scout's list may have come in meanwhile
          results: data.items || [],
          totalCount: data.total_count || 0,
          partial: Boolean(data.incomplete_results),
          currentPage: page,
        });
        rememberSearch(shown.current);

        // Scroll to top of results
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (error) {
        if (superseded()) return;
        console.error("Page change error:", error);
        toast.error("Failed to load page");
      } finally {
        if (!superseded()) setLoadingMore(false);
      }
    },
    [loading, loadingMore, begin, show]
  );

  return {
    searchQuery,
    setSearchQuery,
    searchResults,
    loading,
    loadingMore,
    language,
    setLanguage,
    sort,
    setSort,
    stars,
    setStars,
    advancedFilters,
    setAdvancedFilters,
    handleSearch,
    handleClearFilters,
    handlePageChange,
    searchTime,
    totalCount,
    partial,
    currentPage,
    picks,
  };
}

async function fetchPage(search, page, signal) {
  const response = await fetch(`/api/github/search?${searchParams(search, page)}`, { signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Search failed");
  return data;
}
