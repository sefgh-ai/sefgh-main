"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { CheckCircleIcon, CopyIcon, GithubLogoIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { ActivityLogger } from "@/lib/activity-logger";
import { SettingGroup, SettingRow, settingStyles as s } from "@/components/settings-page/SettingRows";

/**
 * Account (SETTINGS-001, F1 rows). The owner chose a quiet Plan row with See
 * plans in place of the old Pro card, whose Upgrade button did nothing (R-241).
 * "Verified" shows only for a confirmed email (R-243).
 */
export default function AccountTab() {
  const { user } = useAuth();
  // Both come straight from the user, so they are worked out on each render
  // rather than copied into state by an effect.
  const userId = user?.id || "";
  const githubUsername =
    user?.user_metadata?.github_username ||
    user?.user_metadata?.user_name ||
    user?.identities?.find((id) => id.provider === "github")?.identity_data?.user_name ||
    "";
  const name = user?.user_metadata?.full_name || "SEFGH user";
  const avatar = user?.user_metadata?.avatar_url || null;
  const verified = Boolean(user?.email_confirmed_at || user?.confirmed_at);

  useEffect(() => {
    if (user) ActivityLogger.settingsView();
  }, [user]);

  const copyUserId = async () => {
    try {
      await navigator.clipboard.writeText(userId);
      toast.success("User ID copied to clipboard");
    } catch {
      toast.error("Could not copy the user ID");
    }
  };

  const initials = () => {
    if (user?.user_metadata?.full_name) {
      return user.user_metadata.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
    }
    return user?.email?.[0]?.toUpperCase() || "S";
  };

  const accountAge = () => {
    if (!user?.created_at) return null;
    const days = Math.floor((new Date() - new Date(user.created_at)) / 86400000);
    if (days < 30) return `${days} ${days === 1 ? "day" : "days"}`;
    const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
    if (days < 365) return plural(Math.floor(days / 30), "month");
    return plural(Math.floor(days / 365), "year");
  };
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <div>
      <div className={`${s.list} flex flex-col gap-4 p-5 sm:flex-row sm:items-center`}>
        {avatar ? (
          <Image src={avatar} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#a371f7] to-[#6e40c9] text-lg font-semibold text-[#0d1117]">
            {initials()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-base font-semibold">{name}</p>
            {verified && (
              <span className={s.badge}>
                <CheckCircleIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Verified
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-[13px] text-[var(--l-muted)]">{user?.email}</p>
          {githubUsername && (
            <p className="mt-1 flex items-center gap-1.5 truncate text-[13px] text-[var(--l-muted)]">
              <GithubLogoIcon className="h-3.5 w-3.5" aria-hidden="true" />@{githubUsername}
            </p>
          )}
        </div>
        <Link href="/profile" className={s.action}>
          Edit profile
        </Link>
      </div>

      <div className="mt-7">
        <SettingGroup title="Details">
          <SettingRow
            title="Member since"
            text={memberSince ? `${memberSince}${accountAge() ? ` · ${accountAge()}` : ""}` : "Not known"}
          />
          <SettingRow title="GitHub account" text={githubUsername ? `Connected as @${githubUsername}` : "Not connected. Sign in with GitHub to connect it."}>
            <span className={`${s.badge} ${githubUsername ? "" : s.badgeMuted}`}>{githubUsername ? "Connected" : "Not connected"}</span>
          </SettingRow>
          <SettingRow title="User ID" text={<span className="break-all font-mono text-[12px]">{userId}</span>}>
            <button type="button" onClick={copyUserId} className={s.action} aria-label="Copy user ID">
              <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Copy
            </button>
          </SettingRow>
          <SettingRow title="Plan" text="Free. SEFGH Pro is not on sale yet.">
            <Link href="/pricing" className={s.action}>
              See plans
            </Link>
          </SettingRow>
        </SettingGroup>
      </div>
    </div>
  );
}
