"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { formatDate, formatRelativeTime } from "@/lib/utils/formatters";
import { signInMethod } from "@/lib/profile/profile-view";
import styles from "@/components/home/home.module.css";

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-[var(--l-line)] py-3 text-sm first:border-t-0">
      <dt className="text-[var(--l-muted)]">{label}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
    </div>
  );
}

/**
 * A1 (PROFILE-001): account ID with copy, email verified, sign-in method,
 * last sign-in and member since, all from the signed-in user.
 */
export default function ProfileAccount({ user }) {
  const [copied, setCopied] = useState(false);
  const method = signInMethod(user);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(user.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy the account ID");
    }
  };

  return (
    <section className={`${styles.card} px-5 py-2`} aria-labelledby="profile-account">
      <h2 id="profile-account" className={`pb-1.5 pt-3.5 text-base font-bold ${styles.display}`}>
        Account
      </h2>
      <dl>
        <Row label="Account ID">
          <span className={`inline-flex items-center gap-2 text-[13px] ${styles.mono}`}>
            {user?.id?.slice(0, 8)}…
            <button type="button" onClick={copyId} aria-label="Copy account ID" className={`text-[var(--l-muted)] hover:text-[var(--l-ink)] ${styles.focusRing}`}>
              {copied ? <CheckIcon className="h-3.5 w-3.5 text-[var(--l-green)]" aria-hidden="true" /> : <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </span>
        </Row>
        <Row label="Email">
          {user?.email_confirmed_at ? (
            <span className={`inline-flex items-center gap-1.5 rounded-full bg-[rgba(63,185,80,0.12)] px-2.5 py-1 text-xs text-[var(--l-green)] ${styles.mono}`}>
              <CheckIcon className="h-3 w-3" weight="bold" aria-hidden="true" /> Verified
            </span>
          ) : (
            <span className={`text-xs text-[#d29922] ${styles.mono}`}>Not verified</span>
          )}
        </Row>
        {method && <Row label="Signed in with">{method}</Row>}
        {user?.last_sign_in_at && <Row label="Last sign-in">{formatRelativeTime(user.last_sign_in_at)}</Row>}
        {user?.created_at && <Row label="Member since">{formatDate(user.created_at, { month: "short" })}</Row>}
      </dl>
    </section>
  );
}
