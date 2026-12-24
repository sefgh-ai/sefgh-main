// SCOUT-002: every choice in the search page's filter menus changes what
// GitHub is asked. The page is checked here against `request` in
// contracts/github-search/controls.json, the server against `upstream` in
// TestControls (backend/internal/githubsearch). "Most stars" once passed both
// sides' own tests and did nothing, because no test followed it across (R-015).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const { query, now, controls } = JSON.parse(read('contracts/github-search/controls.json'));
const { LANGUAGES, LICENSES, SORTS, STARS, UPDATED } = await import('../../src/lib/search/filter-options.js');
const { searchParams, submitSearch } = await import('../../src/lib/search/search-request.js');

const MENUS = {
  Language: [LANGUAGES, (language) => ({ language })],
  Stars: [STARS, (stars) => ({ stars })],
  Updated: [UPDATED, (dateRange) => ({ advancedFilters: { dateRange } })],
  License: [LICENSES, (license) => ({ advancedFilters: { license } })],
  Sort: [SORTS, (sort) => ({ sort })],
};

test('the page offers the listed choices and sends the listed requests', () => {
  const sent = Object.entries(MENUS).flatMap(([menu, [options, chosen]]) =>
    options.map(([value, label]) => ({ menu, label, request: searchParams(submitSearch({ query, ...chosen(value) }, new Date(now))).toString() })));
  assert.deepEqual(sent, controls.map(({ menu, label, request }) => ({ menu, label, request })));
});

test('no two choices of a menu are the same thing under two names', () => {
  for (const menu of Object.keys(MENUS)) {
    const asked = controls.filter((c) => c.menu === menu).map((c) => c.upstream);
    assert.equal(new Set(asked).size, asked.length, menu);
  }
});

test('the menus on the page are these ones', () => {
  const chips = read('src/components/search-page/SearchFilterChips.jsx');
  const shown = [...chips.matchAll(/<Chip label="([^"]+)"[^>]*options=\{(\w+)\}/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(shown, [['Language', 'LANGUAGES'], ['Stars', 'STARS'], ['Updated', 'UPDATED'], ['License', 'LICENSES'], ['Sort', 'SORTS']]);
  // A filter chosen while a search is still running counts too.
  assert.match(read('src/components/search-page/SearchView.jsx'), /if \(\(searched \|\| s\.loading \|\| s\.picks\) && searchQuery\.trim\(\)\) handleSearch\(null, searchQuery\);/);
  // A filter that is on is never hidden, also after a search that failed.
  assert.match(read('src/components/search-page/SearchView.jsx'), /\(showsResults \|\| s\.loading \|\| searched \|\| filtered\) && \(/);
  assert.match(read('src/components/search-page/SearchView.jsx'), /const NO_FILTER = JSON\.stringify\(\["", "", "all", "", ""\]\);/);
  // R-315: the mode menu that changed nothing is gone.
  assert.doesNotMatch(read('src/components/search-page/SearchBar.jsx'), /label: "(?:Analyst|Strategist)"|setMode|MODES/);
  // The rows show the date the filter and the order go by.
  assert.doesNotMatch(read('src/components/search-page/SearchResultsViews.jsx'), /r\.updated_at/);
});

test('a language named in the search is offered as the real filter (R-319)', () => {
  const chips = read('src/components/search-page/SearchFilterChips.jsx');
  const view = read('src/components/search-page/SearchView.jsx');
  assert.match(chips, /const language = LANGUAGES\.map\(\(\[value\]\) => value\)\.find\(/, 'one of the menu, or none');
  assert.match(chips, /onClick=\{\(\) => onChoose\(language\)\}/);
  assert.match(view, /!s\.language && <LanguageOffer query=\{s\.searchQuery\} onChoose=\{byUser\(s\.setLanguage\)\} \/>/);
  // The line that claimed to have understood a search, and was not used by it.
  assert.doesNotMatch(chips + view, /Understood ?as/i);
});
