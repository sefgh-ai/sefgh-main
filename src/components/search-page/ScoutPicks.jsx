"use client";

import { Scout } from "@/components/brand/SefghMark";
import FoundBy from "@/components/FoundBy";
import { SCOUT_PURPLE } from "@/components/landing/palette";
import { plural } from "@/lib/chat/pending-answer";
import { Rows, RowsLoading } from "./SearchResultsViews";
import styles from "@/components/home/home.module.css";

/**
 * Scout's list for a search that describes a project (SCOUT-001), above the
 * exact matches. It shows the steps as they happen, then the repositories
 * with the reason for each and the searches that found them.
 */
export default function ScoutPicks({ picks }) {
  const { working, label, tags = [], repos, trail, note } = picks;
  const line = "border-[var(--l-line)] px-[18px]";
  return (
    <section className={`${styles.card} mt-4 overflow-hidden`} aria-labelledby="scout-picks">
      <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-b py-2.5 ${line}`}>
        <Scout width={28} body={SCOUT_PURPLE} title="" />
        <h2 id="scout-picks" className="text-sm font-semibold">
          {trail?.weak ? "Nothing fits well. These come closest" : "Closest to what you described"}
        </h2>
        <p role="status" className={`text-xs text-[var(--l-quiet)] sm:ml-auto ${styles.mono}`}>
          {working ? `${label}…` : repos.length > 0 ? plural(repos.length, "repository", "repositories") : ""}
        </p>
        {tags.length > 0 && (
          <p className={`flex w-full flex-wrap items-center gap-1.5 text-xs text-[var(--l-quiet)] ${styles.mono}`}>
            Looking for
            {tags.map((tag) => (
              <span key={tag} className="ui-tag">{tag}</span>
            ))}
          </p>
        )}
      </div>
      {repos.length > 0 ? <Rows repos={repos} /> : working && <RowsLoading count={3} />}
      {note && <p className="px-[18px] py-4 text-sm text-[var(--l-muted)]">{note}</p>}
      {trail?.probes && (
        <div className={`border-t pb-2.5 ${line}`}>
          <FoundBy trail={trail} />
        </div>
      )}
    </section>
  );
}
