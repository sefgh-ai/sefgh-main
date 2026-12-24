// The choices in the search page's filter menus, as [value, label]. Each one
// is listed in contracts/github-search/controls.json with what GitHub is
// asked for it, so a choice that changes nothing cannot be added.

export const LANGUAGES = [
  ["", "All languages"],
  ...["JavaScript", "TypeScript", "Python", "Java", "Go", "Rust", "C++", "C#", "Ruby", "PHP", "Swift", "Kotlin"].map((name) => [name, name]),
];
export const STARS = [["", "Any"], [">100", "> 100"], [">1000", "> 1,000"], [">10000", "> 10,000"], [">50000", "> 50,000"]];
/** By the last push to the repository, not by the day it was created (R-318). */
export const UPDATED = [["", "Any time"], ["day", "Past 24 hours"], ["week", "Past week"], ["month", "Past month"], ["year", "Past year"]];
export const LICENSES = [["", "Any"], ["mit", "MIT"], ["apache-2.0", "Apache 2.0"], ["gpl-3.0", "GPL 3.0"], ["bsd-3-clause", "BSD 3-Clause"]];
export const SORTS = [["all", "Best match"], ["stars", "Most stars"], ["updated", "Recently updated"]];
