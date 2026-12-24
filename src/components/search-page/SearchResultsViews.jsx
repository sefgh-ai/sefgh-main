"use client";

import { ArrowUpRightIcon, CaretLeftIcon, CaretRightIcon, GitForkIcon, ListIcon, RowsIcon, SquaresFourIcon, StarIcon } from "@phosphor-icons/react";
import { formatCompactNumber, formatRelativeTime } from "@/lib/utils/formatters";
import { GITHUB_SEARCH_RESULT_LIMIT, lastSearchPage } from "@/lib/github/search-pages";
import RepoLink from "@/components/RepoLink";
import RepoTile from "@/components/RepoTile";
import { languageColor } from "@/lib/lang-colors";
import styles from "@/components/home/home.module.css";

const PER_PAGE = 30;

// The last push. GitHub's updated_at also moves when somebody stars the
// repository, so a popular one always looked updated a minute ago.
const lastPush = (r) => (r.pushed_at ? formatRelativeTime(r.pushed_at).toLowerCase() : "—");

export const VIEWS = [
  { value: "rows", label: "Rows", Icon: ListIcon },
  { value: "cards", label: "Cards", Icon: SquaresFourIcon },
  { value: "table", label: "Table", Icon: RowsIcon },
];

export function ViewSwitch({ view, onChange }) {
  return (
    <div className={styles.tabs} role="tablist" aria-label="Result view">
      {VIEWS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={view === value}
          aria-label={label}
          title={label}
          onClick={() => onChange(value)}
          className={`${styles.tab} flex items-center gap-1.5 ${view === value ? styles.tabOn : ""} ${styles.focusRing}`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {view === value && <span className="hidden sm:inline">{label}</span>}
        </button>
      ))}
    </div>
  );
}

function Lang({ repo }) {
  if (!repo.language) return <span>—</span>;
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: languageColor(repo.language) }} aria-hidden="true" />
      {repo.language}
    </span>
  );
}

const meta = `flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-[var(--l-quiet)] ${styles.mono}`;

function ResultLink({ repo, className, children }) {
  return (
    <RepoLink
      href={`/repo/${repo.full_name}`}
      aria-label={`${repo.full_name} (opens in a new tab)`}
      className={className}
    >
      {children}
    </RepoLink>
  );
}

/** Results as rows. A repository Scout picked also says why, and what to look at first. */
export function Rows({ repos }) {
  return (
    <ul>
      {repos.map((r, i) => (
        <li key={r.id || r.full_name} className={i ? "border-t border-[var(--l-line)]" : ""}>
          <ResultLink repo={r} className={`${styles.row} ${styles.rowFocus} group flex w-full gap-4 p-[18px] text-left`}>
            <RepoTile name={r.full_name} label={r.name} size={40} />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className={`truncate text-[15px] font-semibold underline-offset-4 group-hover:underline ${styles.mono}`}>{r.full_name}</span>
              <span className="text-sm text-[var(--l-muted)]">{r.description || "No description"}</span>
              <span className={meta}>
                <Lang repo={r} />
                <span className="flex items-center gap-1"><StarIcon className="h-3.5 w-3.5" aria-hidden="true" />{formatCompactNumber(r.stargazers_count || 0)}</span>
                <span className="flex items-center gap-1"><GitForkIcon className="h-3.5 w-3.5" aria-hidden="true" />{formatCompactNumber(r.forks_count || 0)}</span>
                <span>updated {lastPush(r)}</span>
              </span>
              {r.reason && <span className="text-xs leading-relaxed text-[var(--l-quiet)]">{r.reason}</span>}
              {r.warnings?.length > 0 && (
                <span className="flex flex-wrap gap-1.5">
                  {r.warnings.map((w) => (
                    <span key={w} className="ui-status" data-tone="warn">{w}</span>
                  ))}
                </span>
              )}
              {r.topics?.length > 0 && (
                <span className="mt-1 flex flex-wrap gap-1.5">
                  {r.topics.slice(0, 5).map((t) => (
                    <span key={t} className={`ui-tag ${styles.mono}`}>{t}</span>
                  ))}
                </span>
              )}
            </span>
            <ArrowUpRightIcon className="h-4 w-4 shrink-0 text-[var(--l-quiet)]" aria-hidden="true" />
          </ResultLink>
        </li>
      ))}
    </ul>
  );
}

function Cards({ repos }) {
  return (
    <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
      {repos.map((r) => (
        <li key={r.id || r.full_name}>
          <ResultLink repo={r} className={`${styles.card} ${styles.row} group flex h-full w-full flex-col text-left ${styles.focusRing}`}>
            <span className="flex flex-1 flex-col gap-2.5 p-[18px]">
              <span className="flex items-center gap-3">
                <RepoTile name={r.full_name} label={r.name} size={34} />
                <span className={`min-w-0 flex-1 truncate text-sm font-semibold underline-offset-4 group-hover:underline ${styles.mono}`}>{r.full_name}</span>
                <ArrowUpRightIcon className="h-4 w-4 shrink-0 text-[var(--l-quiet)]" aria-hidden="true" />
              </span>
              <span className="line-clamp-2 min-h-[40px] text-sm text-[var(--l-muted)]">{r.description || "No description"}</span>
              <span className={`${meta} mt-auto`}>
                <Lang repo={r} />
                <span className="flex items-center gap-1"><StarIcon className="h-3.5 w-3.5" aria-hidden="true" />{formatCompactNumber(r.stargazers_count || 0)}</span>
                <span className="flex items-center gap-1"><GitForkIcon className="h-3.5 w-3.5" aria-hidden="true" />{formatCompactNumber(r.forks_count || 0)}</span>
              </span>
            </span>
          </ResultLink>
        </li>
      ))}
    </ul>
  );
}

const GRID = "md:grid-cols-[minmax(0,2.6fr)_minmax(0,1fr)_80px_80px_110px]";

function Table({ repos }) {
  return (
    <div role="table" aria-label="Results">
      <div role="row" className={`hidden gap-3.5 border-b border-[var(--l-line)] bg-[var(--l-bg-deep)] px-[18px] py-3 text-[11px] uppercase tracking-[0.06em] text-[var(--l-quiet)] md:grid ${GRID} ${styles.mono}`}>
        <span role="columnheader">Repository</span>
        <span role="columnheader">Language</span>
        <span role="columnheader" className="text-right">Stars</span>
        <span role="columnheader" className="text-right">Forks</span>
        <span role="columnheader" className="text-right">Updated</span>
      </div>
      {repos.map((r, i) => (
        <div
          key={r.id || r.full_name}
          role="row"
          className={`${styles.row} relative grid w-full grid-cols-[1fr_auto_auto] items-center gap-x-3.5 gap-y-1.5 px-[18px] py-3.5 text-left md:gap-y-0 ${GRID} ${i ? "border-t border-[var(--l-line)]" : ""} [&>*:first-child]:col-span-3 md:[&>*:first-child]:col-span-1`}
        >
          <span role="cell" className="min-w-0">
            <ResultLink repo={r} className={`group flex min-w-0 items-center gap-3 outline-none after:absolute after:inset-0 ${styles.cover}`}>
              <RepoTile name={r.full_name} label={r.name} />
              <span className="min-w-0">
                <span className={`block truncate text-sm font-semibold underline-offset-4 group-hover:underline ${styles.mono}`}>{r.full_name}</span>
                <span className="block truncate text-[13px] text-[var(--l-muted)]">{r.description || "No description"}</span>
              </span>
              <ArrowUpRightIcon className="h-3 w-3 shrink-0 text-[var(--l-quiet)]" aria-hidden="true" />
            </ResultLink>
          </span>
          <span role="cell" className={meta}><Lang repo={r} /></span>
          <span role="cell" className={`${meta} md:justify-end`}><StarIcon className="-mr-3 h-3.5 w-3.5 md:hidden" aria-hidden="true" />{formatCompactNumber(r.stargazers_count || 0)}</span>
          <span role="cell" className={`${meta} hidden md:flex md:justify-end`}>{formatCompactNumber(r.forks_count || 0)}</span>
          <span role="cell" className={`${meta} hidden md:flex md:justify-end`}>{lastPush(r)}</span>
        </div>
      ))}
    </div>
  );
}

function pageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  let start = Math.max(2, current - 1);
  let end = Math.min(total - 1, current + 1);
  if (current <= 3) end = Math.min(5, total - 1);
  else if (current >= total - 2) start = Math.max(2, total - 4);
  return [1, ...(start > 2 ? ["…"] : []), ...Array.from({ length: end - start + 1 }, (_, i) => start + i), ...(end < total - 1 ? ["…"] : []), total];
}

function Pagination({ currentPage, totalCount, onPageChange, pending = false }) {
  const total = lastSearchPage(totalCount, PER_PAGE);
  if (total <= 1) return null;
  const btn = `ui-icon-btn w-auto min-w-9 px-2 text-[13px] tabular-nums ${styles.mono}`;
  return (
    <nav aria-label="Pages" aria-busy={pending} className="flex flex-col items-center gap-1 px-2 py-3 empty:hidden">
      <div className="flex items-center gap-1">
        <button type="button" className={`${btn}`} disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)} aria-label="Previous page">
          <CaretLeftIcon className="h-4 w-4" />
        </button>
        {pageNumbers(currentPage, total).map((p, i) =>
          p === "…" ? (
            <span key={`gap-${i}`} className="px-1 text-[var(--l-quiet)]">…</span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === currentPage ? "page" : undefined}
              className={`${btn} ${p === currentPage ? "bg-[var(--l-selected)] font-semibold text-[var(--l-ink)]" : ""}`}
            >
              {p}
            </button>
          )
        )}
        <button type="button" className={`${btn}`} disabled={currentPage >= total} onClick={() => onPageChange(currentPage + 1)} aria-label="Next page">
          <CaretRightIcon className="h-4 w-4" />
        </button>
      </div>
      {/* A page change shows that it is loading; before, a slow page looked
          like a click that did nothing (R-227, not reproduced locally). */}
      <p className={`text-xs text-[var(--l-quiet)] ${styles.mono}`} aria-live="polite">
        {pending ? "Loading page…" : ""}
      </p>
      {totalCount > GITHUB_SEARCH_RESULT_LIMIT && (
        <p className={`text-xs text-[var(--l-quiet)] ${styles.mono}`}>GitHub shows the first 1,000 results</p>
      )}
    </nav>
  );
}

export function RowsLoading({ count }) {
  return (
    <div aria-busy="true" aria-label="Loading results">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`flex gap-4 p-[18px] ${i ? "border-t border-[var(--l-line)]" : ""}`}>
          <div className="ui-skeleton h-10 w-10 rounded-[11px]" />
          <div className="flex-1 space-y-2.5">
            <div className="ui-skeleton h-4 w-1/3" />
            <div className="ui-skeleton h-3 w-2/3" />
            <div className="ui-skeleton h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * R1 rows, R2 cards, R3 table behind one switch, then pagination (as before).
 * `toolbar` (count, view switch) heads the same panel, so nothing but the
 * page title sits directly on the moving background.
 */
export default function SearchResultsViews({ view, repos, loading, pagePending = false, totalCount, currentPage, onPageChange, toolbar }) {
  const panel = `${styles.card} overflow-hidden`;
  const head = <div className="border-b border-[var(--l-line)]">{toolbar}</div>;
  if (loading) {
    return (
      <div className={panel}>
        {head}
        <RowsLoading count={5} />
      </div>
    );
  }
  const paged = lastSearchPage(totalCount, PER_PAGE) > 1;
  const pages = <Pagination currentPage={currentPage} totalCount={totalCount} onPageChange={onPageChange} pending={pagePending} />;
  if (view === "cards") {
    return (
      <>
        <div className={panel}>{toolbar}</div>
        <Cards repos={repos} />
        {paged && <div className={`${panel} mt-3`}>{pages}</div>}
      </>
    );
  }
  const View = view === "table" ? Table : Rows;
  return (
    <div className={panel}>
      {head}
      <View repos={repos} />
      {paged && <div className="border-t border-[var(--l-line)]">{pages}</div>}
    </div>
  );
}
