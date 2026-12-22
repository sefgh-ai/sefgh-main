"use client";

import React, { useMemo, useState } from "react";
import { CheckCircleIcon, DeviceMobileIcon, DeviceTabletIcon, MonitorIcon, SignOutIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useBrowserValue } from "@/hooks/useBrowser";
import { describeUserAgent } from "@/lib/utils/userAgent";
import { SettingGroup, SettingRow, settingStyles as s } from "@/components/settings-page/SettingRows";

// Only what can really be known (bug register R-049, the owner's choice of
// 2026-10-14). This device is described from what the browser reports;
// Supabase reports how the account signs in and when it last did. A browser
// cannot list the account's other sessions, so none are invented: there is
// one action instead, "sign out everywhere". SETTINGS-001 restyled it as F1
// rows; the logic is unchanged.

const PROVIDER_NAMES = { github: "GitHub", google: "Google", email: "Email and password" };

const DEVICE_ICONS = { phone: DeviceMobileIcon, tablet: DeviceTabletIcon, computer: MonitorIcon };
const DEVICE_NAMES = { phone: "Phone", tablet: "Tablet", computer: "Computer" };

function lastSignIn(timestamp) {
  if (!timestamp) return "Not known";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Not known";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function SessionsTab() {
  const { user, signOut } = useAuth();
  // Empty on the server and while the page hydrates; the browser's own after.
  const userAgent = useBrowserValue(() => navigator.userAgent, "");
  const timeZone = useBrowserValue(() => Intl.DateTimeFormat().resolvedOptions().timeZone ?? "", "");
  const device = useMemo(() => describeUserAgent(userAgent), [userAgent]);
  const DeviceIcon = DEVICE_ICONS[device.kind];

  const [confirming, setConfirming] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const provider = user?.app_metadata?.provider;
  const signInMethod = PROVIDER_NAMES[provider] ?? (provider ? provider : "Not known");

  const signOutEverywhere = async () => {
    setSigningOut(true);
    try {
      // Ends every session of this account, on every device, this one too.
      await signOut({ scope: "global" });
    } catch {
      toast.error("Could not sign out everywhere", { description: "Nothing was changed. Please try again." });
      setSigningOut(false);
      setConfirming(false);
    }
  };

  return (
    <div>
      <SettingGroup title="This device">
        <div className={`${s.row} items-center`}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--l-radius-sm)] bg-[var(--l-selected)] text-[var(--l-muted)]" aria-hidden="true">
            <DeviceIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className={s.rowTitle}>{userAgent ? `${DEVICE_NAMES[device.kind]} · ${device.system}` : "This device"}</p>
            <p className={`${s.rowText} min-h-5`}>{userAgent && device.browser}</p>
          </div>
          <span className="ui-status" data-tone="good">
            <CheckCircleIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Signed in
          </span>
        </div>
        <SettingRow title="Signs in with" text={signInMethod} />
        <SettingRow title="Last sign-in, on any device" text={lastSignIn(user?.last_sign_in_at)} />
        <SettingRow title="Time zone of this device" text={timeZone || "Not known"} />
      </SettingGroup>

      <SettingGroup
        title="Every device"
        note="SEFGH cannot list the other devices where you are signed in. If you think someone else is using your account, sign out everywhere, then change your password."
      >
        <SettingRow
          title="Sign out everywhere"
          text={
            <>
              Ends every session of your account, on every device, this one too.
              {confirming && (
                <div className={s.confirm} role="alert">
                  <p className="text-[var(--l-ink)]">This signs you out on every device, including this one. You will need to sign in again.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={signOutEverywhere} disabled={signingOut} className="ui-btn ui-btn-sm ui-btn-danger">
                      {signingOut ? "Signing out…" : "Sign out everywhere"}
                    </button>
                    <button type="button" onClick={() => setConfirming(false)} disabled={signingOut} className="ui-btn ui-btn-sm ui-btn-secondary">
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </>
          }
        >
          {!confirming && (
            <button type="button" onClick={() => setConfirming(true)} className="ui-btn ui-btn-sm ui-btn-secondary">
              <SignOutIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out everywhere
            </button>
          )}
        </SettingRow>
      </SettingGroup>
    </div>
  );
}
