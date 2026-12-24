"use client";

import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { analyzeQuery } from "@/components/search/QueryUnderstandingPanel";
import { LANGUAGES, LICENSES, SORTS, STARS, UPDATED } from "@/lib/search/filter-options";
import styles from "@/components/home/home.module.css";

function Chip({ label, value, options, onChange, active }) {
  const current = options.find(([v]) => v === value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={`ui-chip ${active ? "ui-chip-on" : ""} ${styles.mono}`}
      >
        {active && <CheckIcon className="h-3.5 w-3.5 text-[var(--l-green)]" aria-hidden="true" />}
        {active ? `${label}: ${current?.[1]}` : label}
        <CaretDownIcon className="h-3 w-3 text-[var(--l-quiet)]" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="dark max-h-72 overflow-y-auto">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map(([v, l]) => (
            <DropdownMenuRadioItem key={v || "any"} value={v}>
              {l}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** F1: the old navbar filters as chips in the search surface; an active one takes a check, a fill and an edge. */
export function SearchFilterChips({ language, setLanguage, stars, setStars, sort, setSort, advancedFilters, setAdvancedFilters, onClear }) {
  const setAdv = (key) => (v) => setAdvancedFilters({ ...advancedFilters, [key]: v });
  const anyActive = Boolean(language || stars || (sort && sort !== "all") || advancedFilters.license || advancedFilters.dateRange);

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Filters" role="group">
      <Chip label="Language" value={language} options={LANGUAGES} onChange={setLanguage} active={Boolean(language)} />
      <Chip label="Stars" value={stars} options={STARS} onChange={setStars} active={Boolean(stars)} />
      <Chip label="Updated" value={advancedFilters.dateRange || ""} options={UPDATED} onChange={setAdv("dateRange")} active={Boolean(advancedFilters.dateRange)} />
      <Chip label="License" value={advancedFilters.license || ""} options={LICENSES} onChange={setAdv("license")} active={Boolean(advancedFilters.license)} />
      <Chip label="Sort" value={sort || "all"} options={SORTS} onChange={setSort} active={Boolean(sort && sort !== "all")} />
      {anyActive && (
        <button type="button" onClick={onClear} className={`ui-link ml-auto rounded px-2 py-1.5 text-xs ${styles.mono}`}>
          Clear all
        </button>
      )}
    </div>
  );
}

/**
 * A search that names a language, "typescript orm", gets that filter offered.
 * Until SCOUT-002 this was a line saying what the page had "understood", which
 * the search never used (R-319).
 */
export function LanguageOffer({ query, onChoose }) {
  const named = analyzeQuery(query)?.language?.toLowerCase();
  const language = LANGUAGES.map(([value]) => value).find((value) => value && value.toLowerCase() === named);
  if (!language) return null;
  return (
    // Below lg it goes under the count and the view switch, not between them.
    <button type="button" onClick={() => onChoose(language)} className={`ui-chip order-last h-8 text-xs lg:order-none ${styles.mono}`}>
      Only {language} repositories
    </button>
  );
}
