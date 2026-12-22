"use client";

import { useMemo } from "react";
import { useCategories } from "@/hooks/home/useCategories";
import styles from "./home.module.css";

/**
 * Topics as a column (T3, HOME-001): the user's preference tags when set,
 * otherwise the live categories, each with its usage count. On small screens
 * the same list becomes a horizontal, scrollable row.
 */
export default function HomeTopics({ selected, onSelect, userPreferences, onOpenPreferences }) {
  const { categories: live, loading } = useCategories();

  const topics = useMemo(() => {
    const fromPrefs = userPreferences?.tags?.length > 0 ? userPreferences.tags : null;
    const list = fromPrefs || (live || []).filter((c) => c.name !== "All");
    return [{ name: "All" }, ...list];
  }, [userPreferences, live]);

  const item = (t) => {
    const on = selected === t.name;
    return (
      <button
        key={t.id || t.name}
        type="button"
        onClick={() => onSelect(t.name)}
        aria-pressed={on}
        className={`${styles.navItem} ${styles.topic} ${on ? styles.navActive : ""} ${styles.focusRing} shrink-0 justify-between whitespace-nowrap px-3 text-left lg:w-full`}
      >
        <span className={`truncate ${styles.mono}`}># {t.name}</span>
        {t.usage_count > 0 && <small className={`text-[11px] text-[var(--l-quiet)] ${styles.mono}`}>{t.usage_count}</small>}
      </button>
    );
  };

  return (
    <aside aria-label="Topics" className={`${styles.card} relative min-w-0 p-3`}>
      <p className={`${styles.eyebrow} mb-3 px-3 pt-2`}>{userPreferences?.tags?.length > 0 ? "Your topics" : "Topics"}</p>
      <div className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {loading && !(userPreferences?.tags?.length > 0)
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="ui-skeleton h-[34px] w-28 shrink-0 lg:w-full" />
            ))
          : topics.map(item)}
      </div>
      <button
        type="button"
        onClick={onOpenPreferences}
        className={`ui-link mb-1.5 mt-3 rounded px-3 text-left text-[13px] ${styles.mono}`}
      >
        + edit preferences
      </button>
    </aside>
  );
}
