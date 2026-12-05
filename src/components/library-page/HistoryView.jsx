"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { ChatIcon, ClockCounterClockwiseIcon, MagnifyingGlassIcon, TrashIcon, XIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { useSearchHistory } from "@/hooks/useSearchHistory";
import { formatNumber } from "@/lib/utils/formatters";
import { historyByDay, visibleHistory } from "@/lib/library/library-view";
import HomeShell from "@/components/home/HomeShell";
import { MobileBottomNav } from "@/components/search/MobileBottomNav";
import home from "@/components/home/home.module.css";
import styles from "./library.module.css";

const SOURCES = [
  { value: "all", label: "All", Icon: null },
  { value: "search", label: "Search", Icon: MagnifyingGlassIcon },
  { value: "chat", label: "Chat", Icon: ChatIcon },
];

/**
 * History (/history, STARRED-HISTORY-001) on the owner's pick H1: source
 * chips with counts and a filter, then searches and chats grouped by day,
 * with Search again (or Open chat) and Delete always visible. Data and
 * actions are the old page's (useSearchHistory).
 */
export default function HistoryView({ fontClassName = "" }) {
  const { user } = useAuth();
  const { isAuthenticated, isLoading } = useAuthGuard();
  const router = useRouter();
  const [source, setSource] = useState("all");
  const [query, setQuery] = useState("");
  const { history, loading, counts, deleteItem, clearAll } = useSearchHistory(user?.id);

  const groups = useMemo(() => historyByDay(visibleHistory(history, source, query)), [history, source, query]);

  const remove = async (id) => {
    if (await deleteItem(id)) toast.success("Removed from history");
  };
  const clear = async () => {
    if (!window.confirm("Clear all your search and chat history? This cannot be undone.")) return;
    if (await clearAll()) toast.success("History cleared");
  };
  const again = (item) => {
    router.push(item.source === "search" ? `/search?q=${encodeURIComponent(item.query)}` : "/chat");
  };

  // As before, a signed-out visitor is sent to sign in by the auth guard.
  if (!isLoading && !isAuthenticated) return null;

  return (
    <div className={`dark min-h-screen shrink-0 ${home.root} ${fontClassName}`}>
      <HomeShell user={user} showSearch={false} title="History">
        <main className="mx-auto w-full max-w-[1120px] px-4 pb-28 pt-6 sm:px-8 md:pb-12 lg:px-10 lg:pt-8">
          <header className="flex flex-wrap items-end gap-4">
            <div>
              <h1 className={`text-[28px] font-bold leading-tight tracking-[-0.035em] ${home.display}`}>History</h1>
              <p className="mt-2 text-sm text-[var(--l-muted)]">Your searches and AI chats, newest first.</p>
            </div>
            {history.length > 0 && (
              <button type="button" onClick={clear} className={`${styles.action} ${styles.danger} ml-auto ${home.focusRing}`}>
                <TrashIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Clear all
              </button>
            )}
          </header>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Show">
              {SOURCES.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setSource(value)}
                  aria-pressed={source === value}
                  className={`${styles.chip} ${source === value ? styles.chipOn : ""} ${home.focusRing}`}
                >
                  {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
                  {label}
                  <span className={`${styles.count} ${home.mono}`}>{counts[value === "all" ? "total" : value] ?? 0}</span>
                </button>
              ))}
            </div>
            <label className={`${styles.field} sm:ml-auto sm:w-[300px]`}>
              <MagnifyingGlassIcon className="h-4 w-4 shrink-0 text-[var(--l-muted)]" aria-hidden="true" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter history"
                aria-label="Filter history"
                className={home.mono}
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Clear filter" className={`text-[var(--l-muted)] hover:text-[var(--l-ink)] ${home.focusRing}`}>
                  <XIcon className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </label>
          </div>

          {isLoading || loading ? (
            <div className={`${styles.list} mt-6`} aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className={styles.row}>
                  <div className="h-10 w-full animate-pulse rounded-md bg-[var(--l-bg)]" />
                </div>
              ))}
            </div>
          ) : groups.length === 0 ? (
            <div className={`${home.card} mt-6 px-6 py-14 text-center`}>
              <ClockCounterClockwiseIcon className="mx-auto h-10 w-10 text-[var(--l-muted)]" aria-hidden="true" />
              <h2 className="mt-4 text-lg font-semibold">{history.length === 0 ? "No history yet" : "Nothing matches"}</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[var(--l-muted)]">
                {history.length === 0 ? "Your searches and AI chats will appear here." : "Try another filter or clear the text."}
              </p>
              {history.length === 0 && (
                <Link
                  href="/search"
                  className={`mt-6 inline-flex h-10 items-center rounded-[var(--l-radius-sm)] bg-[var(--l-accent)] px-4 text-sm font-semibold text-white hover:bg-[var(--l-accent-hover)] ${home.focusRing}`}
                >
                  Start searching
                </Link>
              )}
            </div>
          ) : (
            groups.map((g) => (
              <section key={g.label} aria-label={g.label}>
                <h2 className={`${styles.day} ${home.mono}`}>{g.label}</h2>
                <ul className={styles.list}>
                  {g.items.map((item) => {
                    const isSearch = item.source === "search";
                    return (
                      <li key={item.id} className={`${styles.row} sm:items-center`}>
                        <div className="flex min-w-0 flex-1 items-center gap-3.5">
                          <span className={`${styles.source} ${isSearch ? styles.sourceSearch : styles.sourceChat}`} aria-hidden="true">
                            {isSearch ? <MagnifyingGlassIcon className="h-4 w-4" /> : <ChatIcon className="h-4 w-4" />}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-medium">{item.query}</p>
                            <div className={`${styles.meta} ${home.mono} mt-1.5`}>
                              <span>{isSearch ? "Search" : "AI Chat"}</span>
                              {isSearch && item.results_count > 0 && <span>{formatNumber(item.results_count)} results</span>}
                              <span>{formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <button type="button" onClick={() => again(item)} className={`${styles.action} ${home.focusRing}`}>
                            {isSearch ? <MagnifyingGlassIcon className="h-3.5 w-3.5" aria-hidden="true" /> : <ChatIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                            {isSearch ? "Search again" : "Open chat"}
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(item.id)}
                            aria-label={`Delete “${item.query}” from history`}
                            className={`${styles.action} ${styles.danger} ${styles.iconOnly} ${home.focusRing}`}
                          >
                            <TrashIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </main>
      </HomeShell>
      <MobileBottomNav user={user} />
    </div>
  );
}
