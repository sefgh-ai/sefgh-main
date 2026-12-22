"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  BookOpenIcon,
  CalendarIcon,
  ChatIcon,
  CircleIcon,
  ClockIcon,
  CodeIcon,
  EyeIcon,
  GitBranchIcon,
  GitForkIcon,
  ScalesIcon,
  SealCheckIcon,
  StarIcon,
  VideoIcon,
} from "@phosphor-icons/react";
import { useAuth } from "@/contexts/AuthContext";
import { formatCompactNumber, formatDate, formatRelativeTime } from "@/lib/utils/formatters";
import { MobileBottomNav } from "@/components/search/MobileBottomNav";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { readmeUrlTransform } from "@/lib/github/readme-links";
import { Scout } from "@/components/brand/SefghMark";
import HomeShell from "@/components/home/HomeShell";
import ContributionRain from "@/components/landing/ContributionRain";
import { SCOUT_PURPLE } from "@/components/landing/palette";
import { RepoVoteSection } from "@/components/repo-details/RepoVoteSection";
import { RepoRatingSection } from "@/components/repo-details/RepoRatingSection";
import { RepoCommentsSection } from "@/components/repo-details/RepoCommentsSection";
import { RepoCollectButton } from "@/components/repo-details/RepoCollectButton";
import { RepoVideoTab } from "@/components/repo-details/RepoVideoTab";
import { RepoQRCode } from "@/components/repo-details/RepoQRCode";
import { RepoDrawer } from "@/components/repo-details/RepoDrawer";
import { languageColor } from "@/lib/lang-colors";
import styles from "@/components/home/home.module.css";

// The README, from the same endpoint the code explorer reads (/api/github/repo).
// A failed read is `failed`, not "no README" (R-233); `retry` reads again.
function useReadme(owner, repo) {
  const [state, setState] = useState({ loading: true, readme: null, failed: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch(`/api/github/repo/${owner}/${repo}`)
      .then((r) => {
        if (!r.ok) throw new Error(`README read ${r.status}`);
        return r.json();
      })
      .then((d) => alive && setState({ loading: false, readme: d?.readme || null, failed: false }))
      .catch(() => alive && setState({ loading: false, readme: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [owner, repo, attempt]);
  const retry = () => {
    setState({ loading: true, readme: null, failed: false });
    setAttempt((n) => n + 1);
  };
  return { ...state, retry };
}

const TABS = [
  { value: "readme", label: "README", Icon: BookOpenIcon },
  { value: "video", label: "Video", Icon: VideoIcon },
  { value: "comments", label: "Comments", Icon: ChatIcon },
];

/**
 * Repository page (/repo/owner/name), redesigned in REPO-001: H3's compact
 * header over faint contribution rain, two columns (README / Video / Comments
 * on the left; About with Scout on it and the community rating on the right)
 * and a floating action bar (A3). Data is unchanged: the page's GitHub data
 * and SEFGH data (votes, ratings, comments, saves) from the server, and the
 * existing vote, rating, comment, collect, video, QR and code-drawer parts.
 */
export default function RepoView({ repoData, sefghData, owner, repoName, fontClassName = "" }) {
  const { user } = useAuth();
  const [tab, setTab] = useState("readme");
  const [canvasOpen, setCanvasOpen] = useState(false);
  const { loading: readmeLoading, readme, failed: readmeFailed, retry: retryReadme } = useReadme(owner, repoName);
  const full = `${owner}/${repoName}`;
  const commentCount = Array.isArray(sefghData.comments) ? sefghData.comments.length : 0;

  const discussUrl = repoData.has_discussions ? `${repoData.html_url}/discussions` : `${repoData.html_url}/issues`;

  const meta = `flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-[var(--l-muted)] ${styles.mono}`;

  return (
    <div className={`dark min-h-screen shrink-0 ${styles.root} ${fontClassName}`}>
      <HomeShell user={user} showSearch={false} title="Repository" repository={full}>
        {/* Header (H3): the top bar's own surface, carried down to the tabs. The
            rain (from H2) is faint enough that text needs no scrim over it. */}
        <section className="relative overflow-hidden border-b border-[var(--l-line)] bg-[var(--l-bg)] px-4 pt-5 sm:px-8 lg:px-10">
          <ContributionRain className="pointer-events-none absolute inset-0 h-full w-full opacity-10" />
          <div className="relative max-w-[1180px]">
            <Link
              href="/search"
              className={`mb-4 inline-flex items-center gap-1.5 rounded py-1 text-xs text-[var(--l-quiet)] transition-colors duration-150 hover:text-[var(--l-ink)] ${styles.mono} ${styles.focusRing}`}
            >
              <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden="true" /> Search
            </Link>
            <div className="flex items-center gap-3.5">
              {repoData.owner?.avatar_url ? (
                <Image
                  src={repoData.owner.avatar_url}
                  alt=""
                  width={44}
                  height={44}
                  className="h-11 w-11 shrink-0 rounded-[11px] border border-[var(--l-line)]"
                />
              ) : (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[11px] border border-[var(--l-line)] bg-[var(--l-surface)] text-base font-bold text-[var(--l-muted)]">
                  {owner[0]?.toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <h1 className={`truncate text-xl font-bold leading-tight sm:text-[26px] ${styles.display}`}>
                  <span className="font-normal text-[var(--l-muted)]">{owner} /</span> {repoName}
                </h1>
                <p className="mt-1.5 max-w-[720px] text-sm text-[var(--l-muted)]">
                  {repoData.description || "No description available"}
                </p>
              </div>
            </div>
            <div className={`mt-3.5 ${meta}`}>
              {repoData.language && (
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: languageColor(repoData.language) }} aria-hidden="true" />
                  {repoData.language}
                </span>
              )}
              <span className="flex items-center gap-1.5"><StarIcon className="h-3.5 w-3.5" aria-hidden="true" />{formatCompactNumber(repoData.stargazers_count || 0)} stars</span>
              <span className="flex items-center gap-1.5"><GitForkIcon className="h-3.5 w-3.5" aria-hidden="true" />{formatCompactNumber(repoData.forks_count || 0)} forks</span>
              <span className="flex items-center gap-1.5"><EyeIcon className="h-3.5 w-3.5" aria-hidden="true" />{formatCompactNumber(repoData.watchers_count || 0)} watching</span>
              {repoData.updated_at && <span>updated {formatRelativeTime(repoData.updated_at).toLowerCase()}</span>}
            </div>
            <div className={`mt-4 flex gap-6 text-sm ${styles.mono}`} role="tablist" aria-label="Repository sections">
              {TABS.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => setTab(value)}
                  className={`flex items-center gap-2 border-b-2 pb-3 pt-3.5 transition-colors duration-150 ${styles.focusRing} ${
                    tab === value
                      ? "border-[var(--l-green)] text-[var(--l-ink)]"
                      : "border-transparent text-[var(--l-quiet)] hover:border-[var(--l-edge)] hover:text-[var(--l-ink)]"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                  {value === "comments" && commentCount > 0 && (
                    <small className="rounded-full bg-[var(--l-selected)] px-2 py-0.5 text-[11px] leading-none text-[var(--l-muted)]">{commentCount}</small>
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Two columns (L2) */}
        <div className="grid max-w-[1260px] items-start gap-6 px-4 pb-44 pt-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-10">
          <div className="min-w-0" role="tabpanel">
            {tab === "readme" && (
              <article className={`${styles.card} p-5 sm:p-7`}>
                {readmeLoading ? (
                  <div className="space-y-3" aria-busy="true">
                    <div className="h-6 w-1/3 ui-skeleton" />
                    <div className="h-3.5 w-full ui-skeleton" />
                    <div className="h-3.5 w-5/6 ui-skeleton" />
                    <div className="h-24 w-full ui-skeleton" />
                  </div>
                ) : readme ? (
                  <MarkdownRenderer content={readme} urlTransform={readmeUrlTransform(full)} />
                ) : readmeFailed ? (
                  <p className="py-10 text-center text-sm text-[var(--l-muted)]" role="alert">
                    Couldn&apos;t load the README just now.{" "}
                    <button type="button" onClick={retryReadme} className={`ui-link ${styles.focusRing}`}>
                      Try again
                    </button>{" "}
                    or{" "}
                    <a href={repoData.html_url} target="_blank" rel="noopener noreferrer" className="ui-link">
                      open it on GitHub
                    </a>
                    .
                  </p>
                ) : (
                  <p className="py-10 text-center text-sm text-[var(--l-muted)]">
                    No README found.{" "}
                    <a href={repoData.html_url} target="_blank" rel="noopener noreferrer" className="ui-link">
                      Open on GitHub
                    </a>
                  </p>
                )}
              </article>
            )}
            {tab === "video" && (
              <div className={`${styles.card} p-5 sm:p-6`}>
                <RepoVideoTab repoFullName={full} />
              </div>
            )}
            {tab === "comments" && (
              <div className={`${styles.card} p-5 sm:p-6`}>
                <RepoCommentsSection repoFullName={full} initialComments={sefghData.comments} />
              </div>
            )}
          </div>

          <aside className="flex flex-col gap-4" aria-label="About this repository">
            <div className="relative">
              <Scout
                width={88}
                body={SCOUT_PURPLE}
                title=""
                className="pointer-events-none absolute -top-[40px] right-3 z-10 -scale-x-100 text-[var(--l-quiet)]"
              />
              <div className={`${styles.card} flex flex-col gap-3.5 p-5`}>
                <p className={styles.eyebrow}>About</p>
                <p className="text-sm text-[var(--l-muted)]">{repoData.description || "No description available"}</p>
                {repoData.topics?.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5" aria-label="Topics">
                    {repoData.topics.map((t) => (
                      <li key={t} className={`ui-tag ${styles.mono}`}>{t}</li>
                    ))}
                  </ul>
                )}
                <ul className={`flex flex-col gap-2.5 text-[13px] text-[var(--l-muted)] ${styles.mono}`}>
                  <li className="flex items-center gap-2"><ScalesIcon className="h-3.5 w-3.5" aria-hidden="true" />{repoData.license?.name || "No license"}</li>
                  {repoData.default_branch && <li className="flex items-center gap-2"><GitBranchIcon className="h-3.5 w-3.5" aria-hidden="true" />{repoData.default_branch} branch</li>}
                  {repoData.created_at && <li className="flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />created {formatDate(repoData.created_at, { month: "short" })}</li>}
                  {repoData.updated_at && <li className="flex items-center gap-2"><ClockIcon className="h-3.5 w-3.5" aria-hidden="true" />updated {formatDate(repoData.updated_at, { month: "short" })}</li>}
                  <li className="flex items-center gap-2"><CircleIcon className="h-3.5 w-3.5" aria-hidden="true" />{formatCompactNumber(repoData.open_issues_count || 0)} open issues</li>
                </ul>
              </div>
            </div>
            <div className={`${styles.card} p-5`}>
              <RepoRatingSection repoFullName={full} initialRatings={sefghData.ratings} userRating={sefghData.userRating} compact />
            </div>
          </aside>
        </div>
      </HomeShell>

      {/* Floating action bar (A3): stays while the page scrolls */}
      <div
        role="toolbar"
        aria-label="Repository actions"
        className="fixed bottom-[84px] left-1/2 z-30 flex max-w-[calc(100vw-16px)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-[18px] border border-[var(--l-line)] bg-[var(--l-surface)] p-1.5 shadow-float [scrollbar-width:none] sm:gap-1.5 md:bottom-6 md:ml-9"
      >
        <button
          type="button"
          onClick={() => setCanvasOpen(true)}
          className="ui-btn ui-btn-primary shrink-0 px-3.5 sm:px-[18px]"
        >
          <CodeIcon className="h-4 w-4" aria-hidden="true" />
          {/* One word on a phone, so the whole bar fits without scrolling. */}
          <span><span className="sr-only sm:not-sr-only">Open </span><span className="capitalize sm:normal-case">code</span></span>
        </button>
        <span className="flex shrink-0 items-center border-r border-[var(--l-line)] pr-1 sm:pr-1.5">
          <RepoVoteSection repoFullName={full} initialVotes={sefghData.votes} userVote={sefghData.userVote} />
        </span>
        <RepoCollectButton repoFullName={full} initialSaved={sefghData.userSaved} initialCount={sefghData.saveCount} compact className="ui-icon-btn aria-pressed:text-[var(--l-green)]" />
        <a href={repoData.html_url} target="_blank" rel="noopener noreferrer" aria-label="Open on GitHub" title="Open on GitHub" className="ui-icon-btn">
          <ArrowSquareOutIcon className="h-4 w-4" aria-hidden="true" />
        </a>
        <a href={discussUrl} target="_blank" rel="noopener noreferrer" aria-label="Discuss on GitHub" title="Discuss on GitHub" className="ui-icon-btn">
          <ChatIcon className="h-4 w-4" aria-hidden="true" />
        </a>
        <RepoQRCode repoFullName={full} />
        <button type="button" disabled aria-label="Claim project (coming soon)" title="Claim project (coming soon)" className="ui-icon-btn hidden sm:grid">
          <SealCheckIcon className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <MobileBottomNav user={user} />
      <RepoDrawer
        open={canvasOpen}
        onOpenChange={setCanvasOpen}
        repository={{ full_name: full, name: repoName, owner: { login: owner }, ...repoData }}
      />
    </div>
  );
}
