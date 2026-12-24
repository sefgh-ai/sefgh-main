import { useCallback, useRef, useState } from "react";
import { ScoutError, searchWithScout } from "@/lib/ai/scout-request";
import { NO_PICKS, picksAfter } from "@/lib/search/scout-search";

/**
 * Scout's list for the current search (SCOUT-001). A new search ends the one
 * before it, so a late list never shows over another search.
 */
export function useScoutPicks() {
  const [picks, setPicks] = useState(NO_PICKS);
  const running = useRef(null);

  /** Shows a finished list, or nothing. */
  const show = useCallback((list) => {
    running.current?.abort();
    running.current = null;
    setPicks(list || NO_PICKS);
  }, []);

  /** Asks Scout. onDone hears the finished list, to remember it. */
  const ask = useCallback(async (query, filters, onDone) => {
    show(NO_PICKS);
    const mine = new AbortController();
    running.current = mine;
    let list = NO_PICKS;
    const update = (next) => {
      list = next;
      if (running.current === mine) setPicks(next);
    };
    try {
      await searchWithScout(query, filters, (event) => update(picksAfter(list, event)), mine.signal);
      if (!list?.repos.length) update(NO_PICKS); // the page already says that nothing was found
      else if (running.current === mine) onDone?.(list);
    } catch (error) {
      // Repositories that did arrive are still right.
      const note = error instanceof ScoutError ? error.message : "Scout could not finish. Try again.";
      update(list ? { ...list, working: false, note } : NO_PICKS);
    }
  }, [show]);

  return { picks, ask, show };
}
