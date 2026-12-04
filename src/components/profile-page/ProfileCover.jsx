"use client";

import Image from "next/image";
import { CalendarBlankIcon, CameraIcon, CircleNotchIcon, LinkIcon, PencilSimpleIcon, UploadSimpleIcon, XIcon } from "@phosphor-icons/react";
import { AsciiPanel } from "@/components/home/AsciiBackdrop";
import { useAvatarUpload } from "@/hooks/profile/useAvatarUpload";
import { formatDate } from "@/lib/utils/formatters";
import { websiteHref, websiteLabel } from "@/lib/profile/profile-view";
import styles from "@/components/home/home.module.css";

/**
 * P1 (PROFILE-001): the cover band in ASCII, the large avatar with a camera
 * button, name, bio, website, join date and Edit profile, which scrolls to
 * the details form.
 */
export default function ProfileCover({ user, name, bio, website, avatarUrl, initials, onAvatarUploaded, onEdit }) {
  // The file input's ref is kept apart, so render reads only plain state.
  const { inputRef, ...photo } = useAvatarUpload(onAvatarUploaded);
  const shown = photo.preview || avatarUrl;
  const href = websiteHref(website);

  return (
    <section className={`${styles.card} overflow-hidden`} aria-label="Profile">
      <div className="relative h-24 overflow-hidden border-b border-[var(--l-line)] bg-[var(--l-bg-deep)] sm:h-[120px]">
        <AsciiPanel />
      </div>
      <div className="relative flex flex-col gap-5 px-5 pb-6 sm:flex-row sm:items-end sm:px-7">
        <div className="relative -mt-12 shrink-0 self-start sm:-mt-11">
          {shown ? (
            <Image
              src={shown}
              alt=""
              width={104}
              height={104}
              unoptimized={shown.startsWith("data:")}
              className="h-[88px] w-[88px] rounded-full border-4 border-[var(--l-surface)] object-cover sm:h-[104px] sm:w-[104px]"
            />
          ) : (
            <span className="grid h-[88px] w-[88px] place-items-center rounded-full border-4 border-[var(--l-surface)] bg-gradient-to-br from-[#a371f7] to-[#6e40c9] text-3xl font-semibold text-[#0d1117] sm:h-[104px] sm:w-[104px]">
              {initials}
            </span>
          )}
          {!photo.preview && (
            <button
              type="button"
              onClick={photo.choose}
              disabled={photo.uploading}
              aria-label="Change photo"
              className={`absolute bottom-0.5 right-0 grid h-8 w-8 place-items-center rounded-[var(--l-radius-sm)] border border-[var(--l-line)] bg-[var(--l-surface)] text-[var(--l-ink)] hover:border-[var(--l-muted)] ${styles.focusRing}`}
            >
              <CameraIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <input ref={inputRef} type="file" accept={photo.accept} onChange={photo.onChange} className="hidden" disabled={photo.uploading} />
        </div>

        <div className="min-w-0 flex-1 sm:pb-1">
          <h1 className={`truncate text-2xl font-bold tracking-[-0.03em] sm:text-[26px] ${styles.display}`}>{name || "Your profile"}</h1>
          {bio ? <p className="mt-2 text-[15px] leading-relaxed text-[var(--l-muted)]">{bio}</p> : <p className="mt-2 text-sm text-[var(--l-muted)]">Add a short bio so people know what you build.</p>}
          <div className={`mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--l-muted)] ${styles.mono}`}>
            {href && (
              <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={`flex items-center gap-1.5 text-[var(--l-blue)] hover:underline ${styles.focusRing}`}>
                <LinkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {websiteLabel(website)}
              </a>
            )}
            {user?.created_at && (
              <span className="flex items-center gap-1.5">
                <CalendarBlankIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Joined {formatDate(user.created_at, { day: undefined })}
              </span>
            )}
          </div>
        </div>

        {photo.preview ? (
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={photo.cancel} disabled={photo.uploading} className={`inline-flex h-[38px] items-center gap-1.5 rounded-[var(--l-radius-sm)] border border-[var(--l-line)] px-3.5 text-sm hover:border-[var(--l-muted)] ${styles.focusRing}`}>
              <XIcon className="h-4 w-4" aria-hidden="true" /> Cancel
            </button>
            <button type="button" onClick={photo.upload} disabled={photo.uploading} className={`inline-flex h-[38px] items-center gap-1.5 rounded-[var(--l-radius-sm)] bg-[var(--l-accent)] px-3.5 text-sm font-semibold text-white hover:bg-[var(--l-accent-hover)] disabled:opacity-60 ${styles.focusRing}`}>
              {photo.uploading ? <CircleNotchIcon className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UploadSimpleIcon className="h-4 w-4" aria-hidden="true" />}
              {photo.uploading ? "Uploading…" : "Save photo"}
            </button>
          </div>
        ) : (
          <button type="button" onClick={onEdit} className={`inline-flex h-[38px] shrink-0 items-center gap-2 self-start rounded-[var(--l-radius-sm)] border border-[var(--l-line)] px-4 text-sm text-[var(--l-ink)] hover:border-[var(--l-muted)] sm:self-auto ${styles.focusRing}`}>
            <PencilSimpleIcon className="h-4 w-4" aria-hidden="true" /> Edit profile
          </button>
        )}
      </div>
    </section>
  );
}
