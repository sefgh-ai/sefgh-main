import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { logError } from "@/lib/error-tracking";
import { firstProjectPage, nextProjectPage } from "@/lib/home/projectPage";
import { projectFilters } from "@/lib/home/projectFilters";

const PAGE_SIZE = 10;

/**
 * Home's projects, a page at a time, with live changes. The topic and the
 * preferences are part of the request, so a page holds only matches (R-297).
 * Changing any of them starts a new list, and an answer for the previous one
 * is dropped.
 * @param {string} selectedTab - Currently selected tab (e.g., "latest", "monthly", "yearly")
 * @param {string} selectedCategory - Selected topic, or "All"
 * @param {Object} userPreferences - {tags: Array, mode: 'OR'|'AND'}
 * @param {boolean} ready - False while the preferences are not known; nothing is asked until then
 * @returns {Object} result
 * @returns {Array} result.allProjects - The projects loaded so far. Until a new list arrives these are the previous one's; live changes are not filtered
 * @returns {boolean} result.loading - The first page is on its way
 * @returns {boolean} result.loadingMore - Another page is on its way
 * @returns {boolean} result.hasMore - Whether there are more projects to load
 * @returns {Function} result.loadMore - Function to load more projects
 */
export function useProjects(selectedTab, selectedCategory, userPreferences, ready = true) {
  const wanted = JSON.stringify({
    tab: selectedTab,
    category: selectedCategory,
    names: userPreferences.tags.map((tag) => tag.name),
    mode: userPreferences.mode,
  });
  // `of` is the choice the list answers.
  const [list, setList] = useState({ of: null, projects: [], offset: 0, hasMore: false });
  const [moreOf, setMoreOf] = useState(null); // the choice another page is loading for
  const current = useRef(null); // the list being shown or loaded

  const loading = list.of !== wanted;
  const loadingMore = moreOf === wanted;
  const hasMore = !loading && list.hasMore;

  // Create Supabase client once
  const [supabase] = useState(() => createClient());

  const fetchPage = useMemo(() => {
    const { tab, ...chosen } = JSON.parse(wanted);
    return async (from) => {
      let query = supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id"); // projects of the same moment keep their place between pages

      // Apply time-based filters
      if (tab === "monthly") {
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
        query = query.gte("created_at", oneMonthAgo.toISOString());
      } else if (tab === "yearly") {
        const oneYearAgo = new Date();
        oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
        query = query.gte("created_at", oneYearAgo.toISOString());
      }
      for (const any of projectFilters(chosen)) query = query.or(any);

      const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return data;
    };
  }, [supabase, wanted]);

  // Load more projects
  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;

    const mine = current.current;
    setMoreOf(wanted);
    try {
      const data = await fetchPage(list.offset);
      if (current.current === mine) setList((now) => nextProjectPage(now, data, PAGE_SIZE));
    } catch (error) {
      if (current.current !== mine) return;
      console.error("Error loading more projects:", error);
      logError("projects_load_more_failed", error, { selectedTab, offset: list.offset });
    } finally {
      if (current.current === mine) setMoreOf(null);
    }
  }, [fetchPage, loadingMore, hasMore, list.offset, wanted, selectedTab]);

  // The first page of each choice
  useEffect(() => {
    if (!ready) return undefined;
    const mine = {};
    current.current = mine;
    fetchPage(0)
      .catch((error) => {
        if (current.current !== mine) return null;
        console.error("Error fetching projects:", error);
        logError("projects_fetch_failed", error, { selectedTab });
        return null;
      })
      .then((data) => {
        if (current.current !== mine) return;
        setMoreOf(null);
        setList({ of: wanted, ...firstProjectPage(data, PAGE_SIZE) });
      });
    return () => {
      current.current = null;
    };
  }, [fetchPage, wanted, selectedTab, ready]);

  // Live changes
  useEffect(() => {
    const change = (update) => setList((now) => ({ ...now, projects: update(now.projects) }));
    const channel = supabase
      .channel("projects-changes")
      .on(
        "postgres_changes",
        {
          event: "*", // Listen to all events (INSERT, UPDATE, DELETE)
          schema: "public",
          table: "projects",
        },
        (payload) => {
          console.log("Real-time project change:", payload);

          if (payload.eventType === "INSERT") {
            // Add new project to the beginning
            change((prev) => [payload.new, ...prev]);
          } else if (payload.eventType === "UPDATE") {
            // Update existing project
            change((prev) =>
              prev.map((project) =>
                project.id === payload.new.id ? payload.new : project
              )
            );
          } else if (payload.eventType === "DELETE") {
            // Remove deleted project
            change((prev) =>
              prev.filter((project) => project.id !== payload.old.id)
            );
          }
        }
      )
      .subscribe();

    // Cleanup subscription on unmount
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  return { allProjects: list.projects, loading, loadingMore, hasMore, loadMore };
}
