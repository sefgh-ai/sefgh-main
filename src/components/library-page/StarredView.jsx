"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import RepoLink from "@/components/RepoLink";
import RepoTile from "@/components/RepoTile";
import { formatDistanceToNow } from "date-fns";
import { ArrowSquareOutIcon, GitForkIcon, MagnifyingGlassIcon, StarIcon, TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { fetchWithSession } from "@/lib/supabase/session-fetch";
import { formatCompactNumber } from "@/lib/utils/formatters";
import { languageColor } from "@/lib/lang-colors";
import { STARRED_SORTS, starredRows, visibleStarred } from "@/lib/library/library-view";
import HomeShell from "@/components/home/HomeShell";
import { MobileBottomNav } from "@/components/search/MobileBottomNav";
import home from "@/components/home/home.module.css";
import styles from "./library.module.css";

const ago = (v) => {
  const t = v ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? formatDistanceToNow(t, { addSuffix: true }) : null;
};

/**
 * Starred (/starred, STARRED-HISTORY-001) on the owner's pick S1: a filter
 * and a sort above one saved repository per row, with Open and Remove always
 * visible. Loading and removing are the old page's calls (/api/repo/starred
 * and DELETE /api/repo/collect, with the Supabase bearer).
 */
export default function StarredView({ fontClassName = "" }) {
  const { user, loading: authLoading } = useAuth();
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("saved");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetchWithSession("/api/repo/starred");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to fetch starred repos");
      setRepos(data.repos || []);
    } catch (error) {
      console.error("Error fetching starred repos:", error);
      toast.error("Failed to load starred repositories");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) load();
    else if (!authLoading && !user) setLoading(false);
  }, [user, authLoading, load]);

  const remove = async (fullName) => {
    setRemoving(fullName);
    try {
      const response = await fetchWithSession(`/api/repo/collect?repo=${encodeURIComponent(fullName)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Failed to remove");
      setRepos((prev) => prev.filter((r) => r.repo_full_name !== fullName));
      toast.success("Removed from starred");
    } catch (error) {
      console.error("Error removing repo:", error);
      toast.error("Failed to remove repository");
    } finally {
      setRemoving(null);
    }
  };

  const rows = useMemo(() => starredRows(repos), [repos]);
  const shown = useMemo(() => visibleStarred(rows, query, sort), [rows, query, sort]);

  return (
    <div className={`dark min-h-screen shrink-0 ${home.root} ${fontClassName}`}>
      <HomeShell user={user} showSearch={false} title="Starred">
        <main className="mx-auto w-full max-w-[1120px] overflow-x-clip px-4 pb-28 pt-6 sm:px-8 md:pb-12 lg:px-10 lg:pt-8">
          <header className="flex flex-col gap-4 lg:flex-row lg:items-end">
            <div className={home.over}>
              <h1 className={`text-[28px] font-bold leading-tight tracking-[-0.035em] ${home.display}`}>Starred</h1>
              <p className="mt-2 text-sm text-[var(--l-muted)]" aria-live="polite">
                {(!user && !loading) || (!loading && rows.length === 0)
                  ? "Repositories you save show up here."
                  : loading
                    ? "Loading your saved repositories…"
                    : `${rows.length} ${rows.length === 1 ? "repository" : "repositories"} you saved.`}
              </p>
            </div>
            {user && rows.length > 0 && (
              <div className="flex flex-col gap-2 sm:flex-row lg:ml-auto">
                <label className={`ui-field ${styles.field} sm:w-[260px]`}>
                  <MagnifyingGlassIcon className="h-4 w-4 shrink-0 text-[var(--l-quiet)]" aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter starred"
                    aria-label="Filter starred repositories"
                    className={home.mono}
                  />
                </label>
                <label className={`ui-field ${styles.field} sm:w-[190px]`}>
                  <span className="sr-only">Sort by</span>
                  <select value={sort} onChange={(e) => setSort(e.target.value)} className={home.mono}>
                    {STARRED_SORTS.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </header>

          <div className="mt-6">
            {loading ? (
              <div className={styles.list} aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className={styles.row}>
                    <div className="ui-skeleton h-[72px] w-full" />
                  </div>
                ))}
              </div>
            ) : !user ? (
              <Empty
                title="Sign in to see your starred repositories"
                text="Create an account to save repositories and come back to them later."
                href="/login"
                cta="Sign in"
              />
            ) : rows.length === 0 ? (
              <Empty
                title="No starred repositories yet"
                text="Star a repository from Search, Trending or a repository page and it shows up here."
                href="/search"
                cta="Explore repositories"
              />
            ) : shown.length === 0 ? (
              <p className={`${home.card} px-6 py-10 text-center text-sm text-[var(--l-muted)]`}>No starred repositories match “{query}”.</p>
            ) : (
              <ul className={styles.list}>
                {shown.map((r) => {
                  const updated = ago(r.updatedAt);
                  return (
                    <li key={r.id} className={styles.row}>
                      <div className="flex min-w-0 flex-1 gap-3.5">
                        <RepoTile name={r.fullName} size={34} />
                        <div className="min-w-0 flex-1">
                          <RepoLink href={`/repo/${r.fullName}`} className={`rounded break-words text-[15px] font-semibold text-[var(--l-ink)] underline-offset-4 hover:underline ${home.mono} ${home.focusRing}`}>
                            {r.fullName}
                          </RepoLink>
                          {r.description && <p className="mt-1.5 text-sm text-[var(--l-muted)]">{r.description}</p>}
                          {r.notes && <p className="mt-1.5 text-sm italic text-[var(--l-ink)]">“{r.notes}”</p>}
                          <div className={`${styles.meta} ${home.mono} mt-2.5`}>
                            {r.language && (
                              <span>
                                <i className="h-2.5 w-2.5 rounded-full" style={{ background: languageColor(r.language) }} aria-hidden="true" />
                                {r.language}
                              </span>
                            )}
                            {r.stars !== null && (
                              <span title={`${r.stars} stars`}>
                                <StarIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                {formatCompactNumber(r.stars)}
                                <span className="sr-only"> stars</span>
                              </span>
                            )}
                            {r.forks !== null && (
                              <span title={`${r.forks} forks`}>
                                <GitForkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                {formatCompactNumber(r.forks)}
                                <span className="sr-only"> forks</span>
                              </span>
                            )}
                            {updated && <span>Updated {updated}</span>}
                            {r.topics.slice(0, 4).map((t) => (
                              <span key={t} className={`ui-tag ${styles.tag}`}>{t}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <RepoLink href={`/repo/${r.fullName}`} className={`${styles.action} ${home.focusRing}`}>
                          <ArrowSquareOutIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          Open
                        </RepoLink>
                        <button
                          type="button"
                          onClick={() => remove(r.fullName)}
                          disabled={removing === r.fullName}
                          aria-label={`Remove ${r.fullName} from starred`}
                          className={`${styles.action} ${styles.danger} ${home.focusRing}`}
                        >
                          <TrashIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          {removing === r.fullName ? "Removing…" : "Remove"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </main>
      </HomeShell>
      <MobileBottomNav user={user} />
    </div>
  );
}

function Empty({ title, text, href, cta }) {
  return (
    <div className={`${home.card} px-6 py-14 text-center`}>
      <StarIcon className="mx-auto h-9 w-9 text-[var(--l-quiet)]" aria-hidden="true" />
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--l-muted)]">{text}</p>
      <Link
        href={href}
        className="ui-btn ui-btn-primary mt-6"
      >
        {cta}
      </Link>
    </div>
  );
}
