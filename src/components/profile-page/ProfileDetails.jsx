"use client";

import { forwardRef } from "react";
import { CircleNotchIcon } from "@phosphor-icons/react";
import styles from "@/components/home/home.module.css";

const field = `h-10 w-full rounded-[var(--l-radius-sm)] border border-[var(--l-line)] bg-[var(--l-bg-deep)] px-3 text-sm text-[var(--l-ink)] outline-none placeholder:text-[var(--l-muted)] focus:border-[var(--l-blue)] focus:shadow-[0_0_0_3px_rgba(31,111,235,0.3)]`;

function Row({ id, label, hint, children }) {
  return (
    <div className="grid gap-2 border-t border-[var(--l-line)] py-5 md:grid-cols-[220px_1fr] md:gap-8">
      <div>
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        <p className={`mt-1 text-xs leading-snug text-[var(--l-muted)] ${styles.mono}`}>{hint}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/**
 * E2 (PROFILE-001): a settings-style form, label and hint on the left, field
 * on the right. The save bar appears only when a field differs from what is
 * saved; Discard puts the saved values back.
 */
const ProfileDetails = forwardRef(function ProfileDetails({ form, onChange, changed, saving, onSave, onDiscard }, ref) {
  const submit = (event) => {
    event.preventDefault();
    if (changed && !saving) onSave();
  };

  return (
    <form ref={ref} onSubmit={submit} className={`${styles.card} scroll-mt-24 overflow-hidden`} aria-labelledby="profile-details">
      <div className="px-5 pt-5 sm:px-7">
        <h2 id="profile-details" className={`text-base font-bold sm:text-lg ${styles.display}`}>
          Profile details
        </h2>
        <p className="mb-4 mt-1 text-sm text-[var(--l-muted)]">Shown on your profile and next to your comments.</p>

        <Row id="profile-name" label="Full name" hint="Your name as others see it">
          <input id="profile-name" className={field} value={form.fullName} onChange={(e) => onChange("fullName", e.target.value)} autoComplete="name" maxLength={100} />
        </Row>
        <Row id="profile-bio" label="Bio" hint="Up to 500 characters">
          <textarea
            id="profile-bio"
            className={`${field} h-24 resize-y py-2.5 leading-relaxed`}
            value={form.bio}
            onChange={(e) => onChange("bio", e.target.value)}
            maxLength={500}
            placeholder="What do you build?"
          />
          <p className={`mt-1.5 text-right text-xs text-[var(--l-muted)] ${styles.mono}`} aria-live="polite">
            {form.bio.length} / 500
          </p>
        </Row>
        <Row id="profile-website" label="Website" hint="A link to your site or GitHub">
          <input id="profile-website" type="url" inputMode="url" className={field} value={form.website} onChange={(e) => onChange("website", e.target.value)} placeholder="https://example.com" autoComplete="url" />
        </Row>
        <Row id="profile-email" label="Email" hint="Used to sign in. It can't be changed here.">
          <input id="profile-email" className={`${field} cursor-not-allowed bg-[var(--l-surface)] text-[var(--l-muted)]`} value={form.email} readOnly aria-readonly="true" />
        </Row>
      </div>

      {changed && (
        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--l-line)] bg-[var(--l-bg-deep)] px-5 py-3.5 sm:px-7" role="status">
          <span className={`text-xs text-[#d29922] ${styles.mono}`}>● Unsaved changes</span>
          <button type="button" onClick={onDiscard} disabled={saving} className={`ml-auto inline-flex h-9 items-center rounded-[var(--l-radius-sm)] border border-[var(--l-line)] px-3.5 text-[13px] hover:border-[var(--l-muted)] ${styles.focusRing}`}>
            Discard
          </button>
          <button type="submit" disabled={saving} className={`inline-flex h-9 items-center gap-1.5 rounded-[var(--l-radius-sm)] bg-[var(--l-accent)] px-3.5 text-[13px] font-semibold text-white hover:bg-[var(--l-accent-hover)] disabled:opacity-60 ${styles.focusRing}`}>
            {saving && <CircleNotchIcon className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      )}
    </form>
  );
});

export default ProfileDetails;
