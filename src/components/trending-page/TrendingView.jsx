"use client";

import RepoLink from "@/components/RepoLink";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowsClockwiseIcon,
  CaretDownIcon,
  CaretUpIcon,
  CircleNotchIcon,
  MedalIcon,
  StarIcon,
} from "@phosphor-icons/react";
import { useAuth } from "@/contexts/AuthContext";
import { MobileBottomNav } from "@/components/search/MobileBottomNav";
import { Scout } from "@/components/brand/SefghMark";
import HomeShell from "@/components/home/HomeShell";
import { SCOUT_PURPLE } from "@/components/landing/palette";
import { useStoredChoice } from "@/hooks/home/useStoredChoice";
import { useTrendingData } from "@/hooks/trending/useTrendingData";
import { SPOKEN_LANGUAGES, SORT_OPTIONS, sortRepositories } from "@/lib/utils/trending/trendingHelpers";
import { popularRepositoryPath } from "@/lib/utils/trending/feedback";
import { formatCompactNumber, formatNumber, formatRelativeTime } from "@/lib/utils/formatters";
import { editorsChoice } from "@/data/editorsChoice";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LANG_COLORS } from "@/lib/lang-colors";
import styles from "@/components/home/home.module.css";

const PERIODS = [
  { value: "daily", label: "Today" },
  { value: "weekly", label: "This week" },
  { value: "monthly", label: "This month" },
];
const FALLBACK_LANGUAGES = ["any", "javascript", "python", "java", "typescript", "go", "rust", "c++", "c#", "php", "ruby", "swift", "kotlin"];
const cap = (s) => (s === "any" ? "Any" : s.charAt(0).toUpperCase() + s.slice(1));
// The feed carries GitHub's full-strength colours; show the matte ones.
const langDot = (language) => ({ background: LANG_COLORS[language] || "var(--l-quiet)" });

// The programming-language list, as the old page loaded it.
function useProgrammingLanguages() {
  const [list, setList] = useState(FALLBACK_LANGUAGES);
  useEffect(() => {
    let alive = true;
    fetch("/api/github/languages")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && Array.isArray(d) && setList(["any", ...d]))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return list;
}

function Segmented({ options, value, onChange, label }) {
  return (
    <div className={styles.tabs} role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`${styles.tab} ${value === o.value ? styles.tabOn : ""} ${styles.focusRing}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Chip({ label, value, options, onChange }) {
  const current = options.find((o) => o.value === value);
  const active = value !== options[0]?.value;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={`ui-chip ${active ? "ui-chip-on" : ""} ${styles.mono}`}
      >
        {label}: {current?.label}
        <CaretDownIcon className="h-3 w-3" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="dark max-h-72 overflow-y-auto text-foreground">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value}>
              {o.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** E2, collapsible to E3: the spotlight pick with Scout, or a slim strip. */
function EditorsChoice({ items }) {
  const [stored, setStored] = useStoredChoice("sefgh.trendingEditors");
  const open = stored !== "closed";
  if (!items?.length) return null;
  const [first, ...rest] = items;
  const toggle = (
    <button
      type="button"
      onClick={() => setStored(open ? "closed" : "open")}
      aria-expanded={open}
      aria-label={open ? "Collapse Editors' Choice" : "Expand Editors' Choice"}
      title={open ? "Collapse" : "Expand"}
      className="ui-icon-btn h-8 w-8 bg-[var(--l-surface)] hover:bg-[var(--l-hover)]"
    >
      {open ? <CaretUpIcon className="h-4 w-4" /> : <CaretDownIcon className="h-4 w-4" />}
    </button>
  );
  const href = (r) => `/repo/${r.author}/${r.name}`;
  const meta = (r) => (
    <span className={`flex shrink-0 items-center gap-3 text-xs tabular-nums text-[var(--l-muted)] ${styles.mono}`}>
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full" style={langDot(r.language)} aria-hidden="true" />
        {r.language}
      </span>
      <span className="flex items-center gap-1"><StarIcon className="h-3 w-3" aria-hidden="true" />{formatCompactNumber(r.stars)}</span>
    </span>
  );

  return (
    <section aria-labelledby="editors-choice" className="mb-3.5">
      <div className={`flex items-center gap-3 ${open ? "mb-2.5" : ""}`}>
        <h2 id="editors-choice" className={`flex shrink-0 items-center gap-2 ${styles.eyebrow} ${styles.over}`}>
          <MedalIcon className="h-3.5 w-3.5" aria-hidden="true" /> Editors&apos; Choice
        </h2>
        {open ? (
          <span className="ml-auto">{toggle}</span>
        ) : (
          <>
            <ul className="relative flex min-w-0 flex-1 gap-2.5 overflow-x-auto [scrollbar-width:none]">
              {items.map((r) => (
                <li key={r.id} className="shrink-0">
                  <RepoLink href={href(r)} className={`ui-chip text-[var(--l-ink)] ${styles.mono}`}>
                    <span className="h-2 w-2 rounded-full" style={langDot(r.language)} aria-hidden="true" />
                    {r.author}/{r.name}
                  </RepoLink>
                </li>
              ))}
            </ul>
            {toggle}
          </>
        )}
      </div>
      {open && (
        <div className="relative grid gap-3 md:grid-cols-[1.6fr_1fr]">
          <div className={`${styles.card} relative overflow-hidden px-5 py-4`}>
            <div className="relative pr-0 sm:pr-24">
              <div className="flex flex-wrap items-baseline gap-3">
                <RepoLink href={href(first)} className={`text-lg font-bold underline-offset-4 hover:underline ${styles.display} ${styles.focusRing}`}>
                  {first.author}/{first.name}
                </RepoLink>
                {meta(first)}
              </div>
              {first.highlight && (
                <p className="my-2.5 border-l-2 border-[var(--l-line)] pl-2.5 text-[13px] text-[var(--l-muted)]">“{first.highlight}”</p>
              )}
              <RepoLink
                href={href(first)}
                className="ui-btn ui-btn-sm ui-btn-primary mt-1"
              >
                View repository
              </RepoLink>
            </div>
            <Scout width={64} body={SCOUT_PURPLE} title="" className="pointer-events-none absolute bottom-3.5 right-5 hidden text-[var(--l-quiet)] sm:block" />
          </div>
          <ul className="flex flex-col gap-3">
            {rest.slice(0, 2).map((r) => (
              <li key={r.id} className="flex-1">
                <RepoLink href={href(r)} className={`${styles.card} ${styles.row} flex h-full items-center gap-2.5 px-4 py-3 ${styles.focusRing}`}>
                  <span className={`min-w-0 flex-1 truncate text-[13px] font-semibold ${styles.mono}`}>{r.author}/{r.name}</span>
                  {meta(r)}
                </RepoLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const GRID = "md:grid-cols-[32px_minmax(0,2.4fr)_minmax(0,1fr)_72px_72px_minmax(0,1.3fr)]";

/** R2: the leaderboard, with a bar for stars gained per day. */
function Leaderboard({ repos }) {
  const max = Math.max(1, ...repos.map((r) => r.starsPerDay || 0));
  return (
    <div className={`${styles.card} overflow-hidden`} role="table" aria-label="Trending repositories">
      <div role="row" className={`hidden gap-3.5 border-b border-[var(--l-line)] bg-[var(--l-bg-deep)] px-[18px] py-3 text-[11px] uppercase tracking-[0.06em] text-[var(--l-quiet)] md:grid ${GRID} ${styles.mono}`}>
        <span role="columnheader">#</span>
        <span role="columnheader">Repository</span>
        <span role="columnheader">Language</span>
        <span role="columnheader" className="text-right">Stars</span>
        <span role="columnheader" className="text-right">Forks</span>
        <span role="columnheader" className="text-right">Stars / day</span>
      </div>
      {repos.map((r, i) => (
        <RepoLink
          key={r.id ?? `${r.author}/${r.name}`}
          href={`/repo/${r.author}/${r.name}`}
          role="row"
          className={`${styles.row} grid grid-cols-[32px_1fr_auto] items-center gap-x-3.5 gap-y-1.5 px-[18px] py-3.5 md:gap-y-0 ${GRID} ${i ? "border-t border-[var(--l-line)]" : ""} ${styles.rowFocus}`}
        >
          <span className={`text-[15px] font-bold tabular-nums ${styles.display} ${i < 3 ? "text-[var(--l-ink)]" : "text-[var(--l-quiet)]"}`}>{i + 1}</span>
          <span className="min-w-0">
            <span className={`block truncate text-sm font-semibold ${styles.mono}`}>{r.author}/{r.name}</span>
            <span className="mt-0.5 block truncate text-[13px] text-[var(--l-muted)]">{r.description}</span>
          </span>
          <span className={`flex items-center gap-1.5 text-xs text-[var(--l-muted)] ${styles.mono}`}>
            <span className="h-2.5 w-2.5 rounded-full" style={langDot(r.language)} aria-hidden="true" />
            <span className="hidden sm:inline">{r.language}</span>
          </span>
          <span className={`hidden text-right text-xs tabular-nums text-[var(--l-muted)] md:block ${styles.mono}`}>{formatCompactNumber(r.stars)}</span>
          <span className={`hidden text-right text-xs tabular-nums text-[var(--l-muted)] md:block ${styles.mono}`}>{formatCompactNumber(r.forks)}</span>
          <span className="col-span-3 flex items-center gap-2.5 md:col-span-1">
            <span className={`${styles.meter} h-1 flex-1`}>
              <i style={{ width: `${Math.round(((r.starsPerDay || 0) / max) * 100)}%` }} />
            </span>
            <span className={`min-w-12 whitespace-nowrap text-right text-xs font-medium tabular-nums ${styles.mono}`}>
              {r.starsPerDay == null ? "—" : `+${formatNumber(Math.round(r.starsPerDay))}`}
            </span>
          </span>
        </RepoLink>
      ))}
    </div>
  );
}

/** D2: ranked developer rows. Name and Follow open the GitHub profile (R-222). */
function DeveloperRows({ devs }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {devs.map((d, i) => {
        const repoPath = popularRepositoryPath(d);
        const profile = d.username ? `https://github.com/${d.username}` : null;
        return (
          <li key={d.id ?? d.username ?? i} className={`${styles.card} flex items-center gap-4 px-5 py-4`}>
            <span className={`w-7 shrink-0 text-right text-lg font-bold tabular-nums ${styles.display} ${i < 3 ? "text-[var(--l-ink)]" : "text-[var(--l-quiet)]"}`}>{d.rank || i + 1}</span>
            {/^https?:\/\//.test(d.avatar) ? (
              // eslint-disable-next-line @next/next/no-img-element -- GitHub avatars from any host; next/image would need every host configured.
              <img src={d.avatar} alt="" width={42} height={42} className="h-[42px] w-[42px] shrink-0 rounded-full border border-[var(--l-line)]" />
            ) : (
              <span className="ui-avatar h-[42px] w-[42px] text-sm">
                {d.name?.[0] || "?"}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2">
                {profile ? (
                  <a href={profile} target="_blank" rel="noopener noreferrer" className={`font-bold underline-offset-4 hover:underline ${styles.display} ${styles.focusRing}`}>
                    {d.name}
                  </a>
                ) : (
                  <span className={`font-bold ${styles.display}`}>{d.name}</span>
                )}
                {d.username && <span className={`text-xs text-[var(--l-muted)] ${styles.mono}`}>@{d.username}</span>}
              </div>
              <p className={`mt-1.5 truncate text-xs text-[var(--l-muted)] ${styles.mono}`}>
                Popular repo ·{" "}
                {repoPath ? (
                  <RepoLink href={repoPath} className={`text-[var(--l-ink)] underline-offset-4 hover:underline ${styles.focusRing}`}>{d.username}/{d.popularRepo.name}</RepoLink>
                ) : (
                  <span>{d.popularRepo?.name}</span>
                )}
              </p>
            </div>
            {profile && (
              <a
                href={profile}
                target="_blank"
                rel="noopener noreferrer"
                className="ui-btn ui-btn-sm ui-btn-secondary hidden shrink-0 sm:inline-flex"
              >
                Follow
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** T2: the last 30 days' new repositories, grouped by their topic. */
function TopicHighlights({ repos }) {
  const groups = useMemo(() => {
    const by = new Map();
    for (const r of repos) {
      const t = r.topic || "Other";
      if (!by.has(t)) by.set(t, []);
      by.get(t).push(r);
    }
    return [...by.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 4);
  }, [repos]);
  if (!groups.length) return null;
  return (
    <section aria-labelledby="topic-highlights" className="mt-9">
      <div className={`mb-4 w-fit ${styles.over}`}>
        <p className={styles.eyebrow}>New this month</p>
        <h2 id="topic-highlights" className={`mb-1.5 mt-2 text-xl font-bold ${styles.display}`}>Topic highlights</h2>
        <p className={`text-xs text-[var(--l-muted)] ${styles.mono}`}>Repositories created in the last 30 days, across all languages.</p>
      </div>
      <div className="relative grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {groups.map(([topic, list]) => (
          <div key={topic} className={`${styles.card} p-4`}>
            <p className={`mb-2 text-xs text-[var(--l-quiet)] ${styles.mono}`}># {topic}</p>
            <ul>
              {list.slice(0, 3).map((r, i) => (
                <li key={r.id ?? `${r.author}/${r.name}`} className={i ? "border-t border-[var(--l-line)]" : ""}>
                  <RepoLink href={`/repo/${r.author}/${r.name}`} className={`group block rounded py-2 ${styles.focusRing}`}>
                    <span className={`block truncate text-[13px] font-medium underline-offset-4 group-hover:underline ${styles.mono}`}>{r.author}/{r.name}</span>
                    <span className={`mt-1 flex items-center gap-1 text-xs tabular-nums text-[var(--l-muted)] ${styles.mono}`}>
                      <StarIcon className="h-3 w-3" aria-hidden="true" />{formatCompactNumber(r.stars)}
                    </span>
                  </RepoLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Trending (/trending), redesigned in TRENDING-001 inside the app rail. The
 * data is unchanged: useTrendingData (trending repositories or developers per
 * language, spoken language and period; topic highlights; refresh), the live
 * language list, the old sort options, and the curated editorsChoice file.
 */
export default function TrendingView({ fontClassName = "" }) {
  const { user } = useAuth();
  const [tab, setTab] = useState("repositories");
  const [spoken, setSpoken] = useState("english");
  const [language, setLanguage] = useState("any");
  // Each tab keeps its own period. Hardly any developer has 100 followers a day
  // or a week after joining GitHub, so that tab opens on the month (R-331).
  const [periods, setPeriods] = useState({ repositories: "daily", developers: "monthly" });
  const period = periods[tab];
  const [sortBy, setSortBy] = useState("stars");
  const languages = useProgrammingLanguages();

  const { loading, repositories, developers, isRefreshing, lastRefresh, loadError, handleRefreshTrending, topicRepos } =
    useTrendingData(tab, language, spoken, period);
  const repos = useMemo(() => sortRepositories(repositories, sortBy), [repositories, sortBy]);

  return (
    <div className={`dark min-h-screen shrink-0 ${styles.root} ${fontClassName}`}>
      <HomeShell user={user} showSearch={false} title="Trending">
        {/* The soft pool behind copy on the shader must not widen the page. */}
        <div className="w-full max-w-[1240px] overflow-x-clip px-4 pb-28 pt-6 sm:px-8 md:pb-12 lg:px-10">
          <EditorsChoice items={editorsChoice} />

          <div className="mb-3.5 flex flex-wrap items-center gap-2.5" role="group" aria-label="Filters">
            <Segmented
              label="Show"
              value={tab}
              onChange={setTab}
              options={[
                { value: "repositories", label: "Repositories" },
                { value: "developers", label: "Developers" },
              ]}
            />
            <Segmented label="Period" value={period} onChange={(next) => setPeriods((prev) => ({ ...prev, [tab]: next }))} options={PERIODS} />
            {tab === "repositories" && (
              <>
                <Chip label="Language" value={language} onChange={setLanguage} options={languages.map((l) => ({ value: l, label: cap(l) }))} />
                <Chip label="Spoken" value={spoken} onChange={setSpoken} options={SPOKEN_LANGUAGES.map((l) => ({ value: l, label: cap(l) }))} />
                <Chip label="Sort" value={sortBy} onChange={setSortBy} options={SORT_OPTIONS} />
              </>
            )}
            {/* When the list was fetched and the way to fetch it again are one control. */}
            <button
              type="button"
              onClick={handleRefreshTrending}
              disabled={isRefreshing}
              aria-label={lastRefresh ? `Refresh trending, updated ${formatRelativeTime(lastRefresh).toLowerCase()}` : "Refresh trending"}
              title="Refresh"
              aria-busy={isRefreshing}
              className={`ui-chip relative ml-auto h-[34px] px-2.5 text-xs disabled:text-[var(--l-muted)] ${styles.mono}`}
            >
              {isRefreshing ? <CircleNotchIcon className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowsClockwiseIcon className="h-4 w-4" aria-hidden="true" />}
              {lastRefresh && <span className="hidden sm:inline">{formatRelativeTime(lastRefresh).toLowerCase()}</span>}
            </button>
          </div>

          {!loading && loadError && (
            <p role="status" className={`${styles.card} mb-3 p-5 text-sm text-[var(--l-muted)]`}>{loadError}</p>
          )}
          {loading ? (
            <div className={`${styles.card} space-y-0 overflow-hidden`} aria-busy="true" aria-label="Loading trending">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className={`flex items-center gap-4 px-5 py-4 ${i ? "border-t border-[var(--l-line)]" : ""}`}>
                  <div className="ui-skeleton h-5 w-6" />
                  <div className="flex-1 space-y-2">
                    <div className="ui-skeleton h-3.5 w-1/3" />
                    <div className="ui-skeleton h-3 w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : tab === "repositories" && repos.length > 0 ? (
            <Leaderboard repos={repos} />
          ) : tab === "developers" && developers.length > 0 ? (
            <DeveloperRows devs={developers} />
          ) : (
            !loadError && (
              <p role="status" className={`${styles.card} p-8 text-center text-sm text-[var(--l-muted)]`}>
                Nothing trending here right now. Try another period or language, or refresh.
              </p>
            )
          )}

          {tab === "repositories" && <TopicHighlights repos={topicRepos} />}
        </div>
      </HomeShell>
      <MobileBottomNav user={user} />
    </div>
  );
}
