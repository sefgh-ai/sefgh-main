// Home's topic and preference filters as the database takes them, so that
// they apply before the page is cut (R-297). The rules are the same as in
// useFilteredProjects, which still checks rows that arrive live.

// Names can be typed by users. A quoted value may hold anything once its
// backslashes and quotes are escaped: first in the array, then in the filter.
const quoted = (text) => `"${text.replace(/[\\"]/g, "\\$&")}"`;
const hasTag = (name) => `tags.cs.${quoted(`{${quoted(name)}}`)}`;
const inCategory = (name) => [`category.eq.${quoted(name)}`, hasTag(name)];
const anywhere = (name) => [...inCategory(name), `language.eq.${quoted(name)}`];

/**
 * Filters for PostgREST's `or`, one string each. A project must pass all of them.
 * @param {{ category: string, names: string[], mode: string }} chosen - mode "OR": any name will do; otherwise all are needed
 */
export function projectFilters({ category, names, mode }) {
  const filters = [];
  if (category !== "All") filters.push(inCategory(category));
  if (mode === "OR" && names.length > 0) filters.push(names.flatMap(anywhere));
  else filters.push(...names.map(anywhere));
  return filters.map((any) => any.join(","));
}
