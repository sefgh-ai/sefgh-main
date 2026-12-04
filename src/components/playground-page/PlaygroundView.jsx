"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpenIcon,
  ChartLineIcon,
  GaugeIcon,
  KeyIcon,
  PaperPlaneRightIcon,
  PulseIcon,
} from "@phosphor-icons/react";
import { useAuth } from "@/contexts/AuthContext";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import HomeShell from "@/components/home/HomeShell";
import { MobileBottomNav } from "@/components/search/MobileBottomNav";
import ApiKeysTab from "@/components/playground/ApiKeysTab";
import TestingTab from "@/components/playground/TestingTab";
import UsageTab from "@/components/playground/UsageTab";
import MonitoringTab from "@/components/playground/MonitoringTab";
import LimitsTab from "@/components/playground/LimitsTab";
import V1Playground from "@/components/playground/V1Playground";
import { SECTIONS, V1_SECTIONS, sectionFromHash } from "@/lib/playground/sections";
import home from "@/components/home/home.module.css";
import styles from "./playground.module.css";

const ICONS = { keys: KeyIcon, test: PaperPlaneRightIcon, usage: ChartLineIcon, monitoring: PulseIcon, limits: GaugeIcon };
const PANELS = { keys: ApiKeysTab, test: TestingTab, usage: UsageTab, monitoring: MonitoringTab, limits: LimitsTab };
// The V1 keys flow is a build switch, off by default; it is kept exactly as
// the old page read it.
const V1 = process.env.NEXT_PUBLIC_SEFGH_KEYS_V1 === "1";

/**
 * API Playground (/playground, PLAYGROUND-001) on the owner's picks L1 and
 * T1: the app shell, a section list down the left (a chip strip on small
 * screens) and one section at a time. The sections are the old tabs' own
 * components, so keys, request logs and limits are read and written exactly
 * as before; only their look and the tester's layout changed.
 */
export default function PlaygroundView({ fontClassName = "" }) {
  const { user } = useAuth() || {};
  const { isAuthenticated, isLoading } = useAuthGuard();
  const sections = V1 ? V1_SECTIONS : SECTIONS;
  const [active, setActive] = useState(sections[0].id);

  // The section lives in the URL hash, so a link or a reload opens it.
  useEffect(() => {
    const read = () => setActive(sectionFromHash(window.location.hash, sections));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [sections]);

  const open = useCallback((id) => {
    setActive(id);
    window.history.replaceState(null, "", `#${id}`);
  }, []);

  const section = sections.find((s) => s.id === active) || sections[0];
  const Panel = V1 ? V1Playground : PANELS[section.id];
  const signedIn = Boolean(user && isAuthenticated);

  return (
    <div className={`dark min-h-screen shrink-0 ${home.root} ${styles.bridge} ${fontClassName}`}>
      <HomeShell user={user} showSearch={false} title="Playground">
        {isLoading ? (
          <div className="mx-auto w-full max-w-[1240px] px-4 pt-7 sm:px-8" aria-busy="true">
            <div className={`${home.card} h-56 animate-pulse`} />
          </div>
        ) : !signedIn ? (
          <SignedOut />
        ) : (
          <div className="flex min-h-0 flex-1">
            <nav aria-label="Playground sections" className={`${styles.sectionNav} hidden border-r border-[var(--l-line)] bg-[var(--l-bg)] px-3.5 py-6 lg:block`}>
              <p className={`px-2.5 pb-3 text-[11px] uppercase tracking-[0.06em] text-[var(--l-muted)] ${home.mono}`}>API Playground</p>
              <ul className="flex flex-col gap-0.5">
                {sections.map((s) => {
                  const Icon = ICONS[s.id];
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => open(s.id)}
                        aria-current={s.id === section.id ? "page" : undefined}
                        className={`${styles.sectionLink} ${s.id === section.id ? styles.sectionOn : ""} ${home.focusRing}`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {s.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="my-4 border-t border-[var(--l-line)]" />
              <Link href="/api-reference" className={`${styles.sectionLink} ${home.focusRing}`}>
                <BookOpenIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                API reference
              </Link>
            </nav>

            <main className="min-w-0 flex-1 px-4 pb-28 pt-5 sm:px-8 md:pb-12 lg:px-10 lg:pt-8">
              {/* The wrapper does the hiding: .sectionStrip sets its own display,
                  which would beat `lg:hidden` on the same element. */}
              {sections.length > 1 && (
                <div className="mb-5 lg:hidden">
                <nav aria-label="Playground sections" className={styles.sectionStrip}>
                  {sections.map((s) => {
                    const Icon = ICONS[s.id];
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => open(s.id)}
                        aria-current={s.id === section.id ? "page" : undefined}
                        className={`${styles.chip} ${s.id === section.id ? styles.chipOn : ""} ${home.focusRing}`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {s.label}
                      </button>
                    );
                  })}
                </nav>
                </div>
              )}
              <div className="mx-auto max-w-[1120px]">
                <header className="mb-6">
                  <h1 className={`text-[28px] font-bold leading-tight tracking-[-0.035em] ${home.display}`}>{section.title}</h1>
                  <p className="mt-2 text-sm text-[var(--l-muted)]">{section.blurb}</p>
                </header>
                {/* Keyed so a new section mounts fresh, as the old tabs did. */}
                <Panel key={V1 ? user.id : section.id} userId={user.id} />
              </div>
            </main>
          </div>
        )}
      </HomeShell>
      <MobileBottomNav user={user} />
    </div>
  );
}

function SignedOut() {
  return (
    <div className="mx-auto w-full max-w-[880px] px-4 pb-28 pt-16 text-center sm:px-8">
      <p className={`text-[12px] uppercase tracking-[0.06em] text-[var(--l-green)] ${home.mono}`}>Developers</p>
      <h1 className={`mt-3 text-[34px] font-bold leading-tight tracking-[-0.04em] ${home.display}`}>API Playground</h1>
      <p className="mx-auto mt-3 max-w-xl text-[var(--l-muted)]">
        Sign in to create API keys, try requests against the SEFGH API and see how your integration is doing.
      </p>
      <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link
          href="/login"
          className={`inline-flex h-11 items-center rounded-[var(--l-radius-sm)] bg-[var(--l-accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--l-accent-hover)] ${home.focusRing}`}
        >
          Sign in to continue
        </Link>
        <Link
          href="/pricing"
          className={`inline-flex h-11 items-center rounded-[var(--l-radius-sm)] border border-[var(--l-line)] px-5 text-sm font-semibold ${home.focusRing}`}
        >
          View plans
        </Link>
      </div>
      <ul className="mt-12 grid gap-3 text-left sm:grid-cols-3">
        {[
          [KeyIcon, "Manage API keys", "Create and revoke the keys that sign your requests."],
          [PaperPlaneRightIcon, "Test requests", "Send a request and read the response, with code to copy."],
          [ChartLineIcon, "Watch usage", "Requests, response times, errors and limits in one place."],
        ].map(([Icon, title, text]) => (
          <li key={title} className={`${home.card} p-5`}>
            <Icon className="h-5 w-5 text-[var(--l-green)]" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold">{title}</p>
            <p className="mt-1 text-sm text-[var(--l-muted)]">{text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
