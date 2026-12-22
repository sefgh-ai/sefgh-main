"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { Scout } from "@/components/brand/SefghMark";
import { SCOUT_PURPLE } from "@/components/landing/palette";
import styles from "@/components/home/home.module.css";

/**
 * Shown when GitHub could not answer for this repository (R-229, BUG-075),
 * instead of a not-found page. Retry re-runs the server read; the countdown
 * follows Go's Retry-After but never blocks a manual retry.
 */
export default function RepoBusy({ fullName, retryAfter = 60, fontClassName = "" }) {
  const router = useRouter();
  const [left, setLeft] = useState(retryAfter);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (left <= 0) return undefined;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  const retry = () => startTransition(() => router.refresh());

  return (
    <main className={`dark grid min-h-screen place-items-center px-4 ${styles.root} ${fontClassName}`}>
      <div className={`${styles.card} w-full max-w-[520px] p-8 text-center`} role="alert" aria-live="polite">
        <Scout width={96} body={SCOUT_PURPLE} title="" className="mx-auto text-[var(--l-quiet)]" />
        <p className={`mt-5 ${styles.eyebrow}`}>GitHub is busy</p>
        <h1 className={`mt-2 text-2xl font-bold tracking-[-0.03em] ${styles.display}`}>We couldn&apos;t load {fullName} just now</h1>
        <p className="mt-3 text-sm text-[var(--l-muted)]">
          GitHub didn&apos;t answer, often because of a rate limit. The repository is probably fine.
          {left > 0 ? ` Try again in about ${left}s, or now.` : " Try again now."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={retry}
            disabled={pending}
            aria-busy={pending}
            className="ui-btn ui-btn-primary"
          >
            <ArrowClockwiseIcon className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} aria-hidden="true" />
            {pending ? "Retrying…" : "Retry"}
          </button>
          <a
            href={`https://github.com/${fullName}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ui-btn ui-btn-secondary"
          >
            Open on GitHub
          </a>
          <Link href="/search" className="ui-btn ui-btn-quiet">
            Search
          </Link>
        </div>
      </div>
    </main>
  );
}
