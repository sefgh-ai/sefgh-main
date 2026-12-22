"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BroomIcon } from "@phosphor-icons/react";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { clearSearchHistory } from "@/lib/supabase/search-history";
import { saveConsent, useConsent } from "@/lib/consent";
import { SettingGroup, SettingRow, settingStyles as s } from "@/components/settings-page/SettingRows";

/**
 * Data and privacy (SETTINGS-002, F1 rows). Every control here used to claim
 * something it did not do:
 * - R-245: "Clear search history" said cleared and deleted nothing. It now
 *   clears, through the same call as History's Clear all.
 * - R-249: the "Search history" switch did not stop saving. The owner chose
 *   an honest note next to the working Clear (2026-12-05).
 * - R-250: the "Usage analytics" switch changed nothing. It now is the
 *   visitor's real analytics choice, the one the cookie bar saves.
 * - R-246 and R-247: "Delete account" and "Export your data" did nothing.
 *   Neither has a backend; the owner chose "not available yet" for now, and
 *   docs/plans/settings-backend-gaps.md is the plan to build them.
 */
export default function DataControlsTab() {
  const { user } = useAuth();
  const consent = useConsent();
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const clear = async () => {
    setClearing(true);
    const ok = user?.id ? await clearSearchHistory(user.id) : false;
    setClearing(false);
    setConfirmingClear(false);
    if (ok) toast.success("Search history cleared");
    else toast.error("Could not clear your history", { description: "Nothing was deleted. Please try again." });
  };

  const analyticsKnown = consent !== "server" && consent !== "unavailable";
  const analyticsOn = consent !== "declined";

  return (
    <div>
      <SettingGroup title="What SEFGH keeps">
        <SettingRow
          title="Search history"
          text={
            <>
              SEFGH saves your searches and AI chats to History, so you can run them again. You can clear them at any time.
              {confirmingClear && (
                <div className={s.confirm} role="alert">
                  <p className="text-[var(--l-ink)]">Delete all your search and chat history? This cannot be undone. Starred repositories are not affected.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={clear} disabled={clearing} className="ui-btn ui-btn-sm ui-btn-danger">
                      {clearing ? "Clearing…" : "Clear history"}
                    </button>
                    <button type="button" onClick={() => setConfirmingClear(false)} disabled={clearing} className="ui-btn ui-btn-sm ui-btn-secondary">
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </>
          }
        >
          <Link href="/history" className="ui-btn ui-btn-sm ui-btn-secondary">
            Open History
          </Link>
          {!confirmingClear && (
            <button type="button" onClick={() => setConfirmingClear(true)} className="ui-btn ui-btn-sm ui-btn-secondary">
              <BroomIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </SettingRow>
        <SettingRow
          title="Usage analytics"
          text={
            analyticsKnown
              ? "Google Analytics cookies, so we can see how SEFGH is used. The same choice as Cookie settings."
              : "This browser blocks saved settings, so this choice cannot be kept."
          }
        >
          <Switch
            checked={analyticsOn}
            disabled={!analyticsKnown}
            onCheckedChange={(v) => {
              saveConsent(v ? "accepted" : "declined");
              toast.success(v ? "Analytics on" : "Analytics off");
            }}
            aria-label="Usage analytics"
          />
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="Your data">
        <SettingRow title="Export your data" text="A copy of your searches, starred repositories and settings. Not available in the app yet.">
          <span className="ui-status">Not available yet</span>
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="Delete account" danger>
        <SettingRow
          title="Delete your account"
          text="Permanently deletes your SEFGH account and everything in it. Not available in the app yet; nothing is deleted from here."
        >
          <span className="ui-status">Not available yet</span>
        </SettingRow>
      </SettingGroup>
    </div>
  );
}
