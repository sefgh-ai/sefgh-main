"use client";

import { useEffect, useMemo, useState } from "react";
import { FlameIcon } from "@phosphor-icons/react";
import UsageIsometricChart from "@/components/usage-contributions/UsageIsometricChart";
import { useStoredChoice } from "@/hooks/home/useStoredChoice";
import { fetchWithSession } from "@/lib/supabase/session-fetch";
import { computeUsageStats, formatDate as formatDay, groupByWeeks, normalizeUsageDays, usageDaysFromActivity } from "@/lib/usageStats";
import { formatNumber } from "@/lib/utils/formatters";
import { activityLevel } from "@/lib/profile/profile-view";
import styles from "@/components/home/home.module.css";

// Level 0 is lighter than GitHub's #161b22, which vanished on the card
// surface (#151b23) and hid the shape of the year.
const LEVELS = ["#232a34", "#0e4429", "#006d32", "#26a641", "#39d353"];

// The signed-in user's activity for the last 12 months, from GET /api/activity
// (as UsageContributionsCard reads it; that card goes with the old UI).
function useActivity() {
  const [state, setState] = useState({ status: "loading", days: null });
  useEffect(() => {
    const controller = new AbortController();
    fetchWithSession("/api/activity", { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) setState({ status: "signed-out", days: null });
        else if (!response.ok) setState({ status: "error", days: null });
        else setState({ status: "ready", days: usageDaysFromActivity(await response.json()) });
      })
      .catch((error) => {
        if (error?.name !== "AbortError") setState({ status: "error", days: null });
      });
    return () => controller.abort();
  }, []);
  return state;
}

function Stat({ value, label, accent = false }) {
  return (
    <div className="rounded-[var(--l-radius-sm)] border border-[var(--l-line)] bg-[var(--l-bg-deep)] px-4 py-3.5">
      <b className={`block text-xl font-bold tracking-[-0.03em] sm:text-[26px] ${styles.display} ${accent ? "text-[var(--l-green)]" : ""}`}>{value}</b>
      <span className={`mt-2 block text-xs text-[var(--l-muted)] ${styles.mono}`}>{label}</span>
    </div>
  );
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const days = (n) => plural(n, "day", "days");

/**
 * U1 (PROFILE-001): total, best day, current and longest streak over the
 * year graph, with the 2D / 3D switch (remembered, shared with the old card).
 * The design's year picker is left out: /api/activity returns only the last
 * 12 months.
 */
export default function ProfileActivity() {
  const { status, days: raw } = useActivity();
  const [stored, setStored] = useStoredChoice("sefghUsageView");
  const view = stored === "3d" ? "3d" : "2d";

  const { weeks, stats, maxCount } = useMemo(() => {
    const normalized = normalizeUsageDays(raw || []);
    return {
      weeks: groupByWeeks(normalized),
      stats: computeUsageStats(normalized),
      maxCount: normalized.reduce((max, day) => Math.max(max, day.count), 0),
    };
  }, [raw]);

  if (status !== "ready") {
    const message = {
      loading: "Loading your activity…",
      "signed-out": "Sign in to see your activity.",
      error: "Your activity couldn't be loaded. Please try again later.",
    }[status];
    return (
      <section className={`${styles.card} px-6 py-8 text-sm text-[var(--l-muted)]`} aria-busy={status === "loading"}>
        {message}
      </section>
    );
  }

  return (
    <section className={`${styles.card} p-5 sm:p-6`} aria-labelledby="profile-activity">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h2 id="profile-activity" className={`text-base font-bold sm:text-lg ${styles.display}`}>
          <span className="text-[var(--l-green)]">{formatNumber(stats.totalCount)}</span> {stats.totalCount === 1 ? "search" : "searches"} in the last 12 months
        </h2>
        <div className={`${styles.tabs} ml-auto`} role="tablist" aria-label="Chart view">
          {["2d", "3d"].map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setStored(v)}
              className={`${styles.tab} ${view === v ? styles.tabOn : ""} ${styles.focusRing}`}
            >
              {v.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat value={formatNumber(stats.totalCount)} label={stats.totalCount === 1 ? "search" : "searches"} />
        <Stat value={formatNumber(stats.bestDay.count)} label={stats.bestDay.date ? `best day · ${formatDay(stats.bestDay.date)}` : "best day"} />
        <Stat value={days(stats.currentStreak.length)} label="current streak" accent={stats.currentStreak.length > 0} />
        <Stat value={days(stats.longestStreak.length)} label="longest streak" />
      </div>

      {view === "3d" ? (
        <UsageIsometricChart weeks={weeks} maxCount={maxCount} />
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]" role="img" aria-label={`Activity graph: ${stats.activeDays} active days in the last 12 months`}>
            {weeks.flatMap((week, w) =>
              week.map((day, d) => (
                <span
                  key={`${w}-${d}`}
                  title={day.date ? `${day.count} on ${formatDay(day.date instanceof Date ? day.date : new Date(day.date))}` : undefined}
                  className="block h-[11px] w-[11px] rounded-[2px]"
                  style={{ background: LEVELS[activityLevel(day.count, maxCount)] }}
                />
              ))
            )}
          </div>
        </div>
      )}

      <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--l-muted)] ${styles.mono}`}>
        <span className="flex items-center gap-1.5">
          <FlameIcon className="h-3.5 w-3.5 text-[var(--l-green)]" aria-hidden="true" />
          {plural(stats.activeDays, "active day", "active days")} of {stats.totalDays}
        </span>
        <span className="flex items-center gap-1" aria-hidden="true">
          Less
          {LEVELS.map((c) => (
            <i key={c} className="inline-block h-[11px] w-[11px] rounded-[2px]" style={{ background: c }} />
          ))}
          More
        </span>
      </div>
    </section>
  );
}
