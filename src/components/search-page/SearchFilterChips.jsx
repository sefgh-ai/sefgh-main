"use client";

import { CaretDownIcon, CheckIcon, SparkleIcon } from "@phosphor-icons/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { analyzeQuery } from "@/components/search/QueryUnderstandingPanel";
import styles from "@/components/home/home.module.css";

// The same options the old navbar offered (SearchNavbar.jsx).
const LANGUAGES = ["", "JavaScript", "TypeScript", "Python", "Java", "Go", "Rust", "C++", "C#", "Ruby", "PHP", "Swift", "Kotlin"];
const STARS = [["", "Any"], [">100", "> 100"], [">1000", "> 1,000"], [">10000", "> 10,000"], [">50000", "> 50,000"]];
const DATES = [["", "Any time"], ["day", "Past 24 hours"], ["week", "Past week"], ["month", "Past month"], ["year", "Past year"]];
const LICENSES = [["", "Any"], ["mit", "MIT"], ["apache-2.0", "Apache 2.0"], ["gpl-3.0", "GPL 3.0"], ["bsd-3-clause", "BSD 3-Clause"]];
const SORTS = [["all", "All"], ["best-match", "Best match"], ["stars", "Most stars"], ["updated", "Recently updated"]];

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
      <Chip label="Language" value={language} options={LANGUAGES.map((l) => [l, l || "All languages"])} onChange={setLanguage} active={Boolean(language)} />
      <Chip label="Stars" value={stars} options={STARS} onChange={setStars} active={Boolean(stars)} />
      <Chip label="Updated" value={advancedFilters.dateRange || ""} options={DATES} onChange={setAdv("dateRange")} active={Boolean(advancedFilters.dateRange)} />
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

/** Q1: one quiet line with what the existing query analysis found. */
export function UnderstoodAs({ query }) {
  const a = analyzeQuery(query);
  if (!a) return null;
  const chip = (text) => <span className="ui-tag">{text}</span>;
  return (
    <p className={`flex flex-wrap items-center gap-2 text-xs text-[var(--l-quiet)] ${styles.mono}`}>
      <SparkleIcon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Understood as</span>
      {a.language && chip(`language: ${a.language}`)}
      {a.useCase && chip(`type: ${a.useCase}`)}
      {a.pattern && chip(`pattern: ${a.pattern}`)}
    </p>
  );
}
