import { useCallback, useMemo } from "react";
import { useStoredChoice } from "@/hooks/home/useStoredChoice";

// PreferencesDialog reads and writes the same key.
const KEY = "projectPreferences";
const NOT_READ = "not read yet";

/** The stored text as { tags, mode }; without tags when it is missing or broken. */
export function parsePreferences(stored) {
  try {
    const { tags, mode } = JSON.parse(stored);
    if (Array.isArray(tags)) return { tags: tags.filter((tag) => typeof tag?.name === "string"), mode: mode === "AND" ? "AND" : "OR" };
  } catch {
    // Nothing stored, or not by us.
  }
  return { tags: [], mode: "OR" };
}

/**
 * Home's topic preferences, kept in this browser. The server cannot know
 * them, so the first paint has none and `ready` is false (R-327); wait for it
 * before asking for anything that depends on them.
 * @returns {{ preferences: { tags: Array, mode: 'OR'|'AND' }, ready: boolean, save: Function }}
 */
export function useProjectPreferences() {
  const [stored, setStored] = useStoredChoice(KEY, NOT_READ);
  const preferences = useMemo(() => parsePreferences(stored), [stored]);
  const save = useCallback((next) => setStored(JSON.stringify(next)), [setStored]);
  return { preferences, ready: stored !== NOT_READ, save };
}
