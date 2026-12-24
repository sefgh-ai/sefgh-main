import { searchLink } from "@/lib/chat/chat-view";
import { plural } from "@/lib/chat/pending-answer";
import { formatCompactNumber } from "@/lib/utils/formatters";
import home from "@/components/home/home.module.css";

/**
 * How Scout found the repositories (SCOUT-001): every search it ran, with the
 * number of matches, each linked to the same search on GitHub.
 */
export default function FoundBy({ trail }) {
  const searches = Array.isArray(trail?.probes) ? trail.probes : [];
  if (searches.length === 0) return null;
  return (
    <details className="mt-3 text-xs text-[var(--l-quiet)]">
      <summary className={`w-fit cursor-pointer rounded-md py-1 transition-colors duration-150 hover:text-[var(--l-ink)] ${home.focusRing}`}>
        How Scout found these: {plural(searches.length, "search", "searches")}, {plural(trail.considered, "repository", "repositories")} compared
      </summary>
      <ul className={`mt-2 space-y-1 ${home.mono}`}>
        {searches.map((s) => (
          <li key={s.query} className="flex items-baseline gap-3">
            <span className="w-16 shrink-0 text-right tabular-nums">{formatCompactNumber(s.total)}</span>
            <a href={searchLink(s.query)} target="_blank" rel="noopener noreferrer" className={`min-w-0 break-words underline-offset-4 hover:text-[var(--l-ink)] hover:underline ${home.focusRing}`}>
              {s.query}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
