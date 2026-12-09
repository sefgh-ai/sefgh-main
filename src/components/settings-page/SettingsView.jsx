"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  BellIcon,
  ChatIcon,
  DatabaseIcon,
  MonitorIcon,
  PaletteIcon,
  ShieldIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { useAuth } from "@/contexts/AuthContext";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import HomeShell from "@/components/home/HomeShell";
import { MobileBottomNav } from "@/components/search/MobileBottomNav";
import AccountTab from "@/components/settings/AccountTab";
import NotificationsTab from "@/components/settings/NotificationsTab";
import SecurityTab from "@/components/settings/SecurityTab";
import SessionsTab from "@/components/settings/SessionsTab";
import PersonalizeTab from "@/components/settings/PersonalizeTab";
import DataControlsTab from "@/components/settings/DataControlsTab";
import FeedbackTab from "@/components/settings/FeedbackTab";
import { SETTINGS_SECTIONS, sectionFromParam } from "@/lib/settings/sections";
import home from "@/components/home/home.module.css";
// The console list and the shadcn colour bridge are the Playground's
// (PLAYGROUND-001), so the two consoles look and behave alike.
import consoleStyles from "@/components/playground-page/playground.module.css";

const ICONS = {
  account: UserIcon,
  notifications: BellIcon,
  security: ShieldIcon,
  sessions: MonitorIcon,
  personalize: PaletteIcon,
  data: DatabaseIcon,
  feedback: ChatIcon,
};
const PANELS = {
  account: AccountTab,
  notifications: NotificationsTab,
  security: SecurityTab,
  sessions: SessionsTab,
  personalize: PersonalizeTab,
  data: DataControlsTab,
  feedback: FeedbackTab,
};

/**
 * Settings (/settings, SETTINGS-001) on the owner's picks G1 and F1: the app
 * shell, a section list down the left (chips on small screens) and one
 * section at a time, kept in the URL as ?tab= so old links still open the
 * right section. The sections keep their own data code.
 */
export default function SettingsView({ fontClassName = "" }) {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const { isAuthenticated, isLoading } = useAuthGuard();
  const active = sectionFromParam(params.get("tab"));
  const section = SETTINGS_SECTIONS.find((s) => s.id === active);
  const Panel = PANELS[active];

  const open = (id) => router.push(`/settings?tab=${id}`, { scroll: false });

  // As before, a signed-out visitor is sent to sign in by the auth guard.
  if (!isLoading && !isAuthenticated) return null;

  return (
    <div className={`dark min-h-screen shrink-0 ${home.root} ${consoleStyles.bridge} ${fontClassName}`}>
      <HomeShell user={user} showSearch={false} title="Settings">
        {isLoading ? (
          <div className="mx-auto w-full max-w-[1240px] px-4 pt-7 sm:px-8" aria-busy="true">
            <div className={`${home.card} h-56 animate-pulse`} />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1">
            <nav
              aria-label="Settings sections"
              className={`${consoleStyles.sectionNav} hidden border-r border-[var(--l-line)] bg-[var(--l-bg)] px-3.5 py-6 lg:block`}
            >
              <p className={`px-2.5 pb-3 text-[11px] uppercase tracking-[0.06em] text-[var(--l-muted)] ${home.mono}`}>Settings</p>
              <ul className="flex flex-col gap-0.5">
                {SETTINGS_SECTIONS.map((s) => {
                  const Icon = ICONS[s.id];
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => open(s.id)}
                        aria-current={s.id === active ? "page" : undefined}
                        className={`${consoleStyles.sectionLink} ${s.id === active ? consoleStyles.sectionOn : ""} ${home.focusRing}`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {s.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <main className="min-w-0 flex-1 px-4 pb-28 pt-5 sm:px-8 md:pb-12 lg:px-10 lg:pt-8">
              {/* The wrapper does the hiding: .sectionStrip sets its own display. */}
              <div className="mb-5 lg:hidden">
                <nav aria-label="Settings sections" className={consoleStyles.sectionStrip}>
                  {SETTINGS_SECTIONS.map((s) => {
                    const Icon = ICONS[s.id];
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => open(s.id)}
                        aria-current={s.id === active ? "page" : undefined}
                        className={`${consoleStyles.chip} ${s.id === active ? consoleStyles.chipOn : ""} ${home.focusRing}`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {s.label}
                      </button>
                    );
                  })}
                </nav>
              </div>
              <div className="max-w-[860px]">
                <header className="mb-6">
                  <h1 className={`text-[28px] font-bold leading-tight tracking-[-0.035em] ${home.display}`}>{section.label}</h1>
                  <p className="mt-2 text-sm text-[var(--l-muted)]">{section.blurb}</p>
                </header>
                <Panel key={active} />
              </div>
            </main>
          </div>
        )}
      </HomeShell>
      <MobileBottomNav user={user} />
    </div>
  );
}
