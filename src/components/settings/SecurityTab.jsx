"use client";

import React, { useState } from "react";
import { SignOutIcon } from "@phosphor-icons/react";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { SettingGroup, SettingRow, settingStyles as s } from "@/components/settings-page/SettingRows";

/**
 * Security (SETTINGS-001, F1 rows).
 *
 * R-244: the old "Sign out of this device" and "Sign out everywhere" only
 * showed success toasts and ended nothing, so someone ending a stolen session
 * stayed exposed. They now sign out for real, as the Sessions section does
 * (R-049, R-058): this browser only, or every session of the account.
 * R-007 (owner, 2026-10-28): two-factor stays a "coming soon" control.
 * R-243: the hard-coded "Security status: Good" card is gone; nothing
 * measured it.
 */
export default function SecurityTab() {
  const { signOut } = useAuth();
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [confirmingAll, setConfirmingAll] = useState(false);
  const [busy, setBusy] = useState(null); // "local" | "global" | null

  const handleMfaToggle = (checked) => {
    if (checked) {
      toast.info("Two-factor authentication setup coming soon!");
    } else if (window.confirm("Are you sure you want to disable two-factor authentication?")) {
      setMfaEnabled(false);
      toast.success("Two-factor authentication disabled");
    }
  };

  // signOut sends the browser home once the session has ended.
  const end = async (scope) => {
    setBusy(scope);
    try {
      await signOut({ scope });
    } catch {
      toast.error(scope === "global" ? "Could not sign out everywhere" : "Could not sign out", {
        description: "Nothing was changed. Please try again.",
      });
      setBusy(null);
      setConfirmingAll(false);
    }
  };

  return (
    <div>
      <SettingGroup title="Sign-in protection">
        <SettingRow
          title="Two-factor authentication"
          text="Add a code from an authenticator app when you sign in. Coming soon."
        >
          <Switch checked={mfaEnabled} onCheckedChange={handleMfaToggle} aria-label="Two-factor authentication" />
        </SettingRow>
        <SettingRow
          title="Connected applications"
          text="No third-party applications are connected to your account. Apps you authorize will appear here."
        />
      </SettingGroup>

      <SettingGroup title="Sign out" note="Signing out ends the session for real; you will need to sign in again.">
        <SettingRow title="Sign out of this device" text="Ends this browser's session. You stay signed in on your other devices.">
          <button type="button" onClick={() => end("local")} disabled={busy !== null} className="ui-btn ui-btn-sm ui-btn-secondary">
            <SignOutIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {busy === "local" ? "Signing out…" : "Sign out"}
          </button>
        </SettingRow>
        <SettingRow
          title="Sign out everywhere"
          text={
            <>
              Ends every session of your account, on every device, this one too. Use it if you think someone else is signed in.
              {confirmingAll && (
                <div className={s.confirm} role="alert">
                  <p className="text-[var(--l-ink)]">Sign out of every device, including this one?</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => end("global")} disabled={busy !== null} className="ui-btn ui-btn-sm ui-btn-danger">
                      {busy === "global" ? "Signing out…" : "Sign out everywhere"}
                    </button>
                    <button type="button" onClick={() => setConfirmingAll(false)} disabled={busy !== null} className="ui-btn ui-btn-sm ui-btn-secondary">
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </>
          }
        >
          {!confirmingAll && (
            <button type="button" onClick={() => setConfirmingAll(true)} disabled={busy !== null} className="ui-btn ui-btn-sm ui-btn-secondary">
              <SignOutIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out everywhere
            </button>
          )}
        </SettingRow>
      </SettingGroup>
    </div>
  );
}
