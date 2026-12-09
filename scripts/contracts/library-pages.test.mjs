// STARRED-HISTORY-001: the redesigned Starred (S1 rows) and History (H1
// timeline) pages, owner picks of 2026-12-05.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
const { starredRows, visibleStarred, visibleHistory, historyByDay, STARRED_SORTS } = await import('../../src/lib/library/library-view.js');

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

const api = [
  { id: 'a', repo_full_name: 'tokio-rs/axum', created_at: '2026-12-03T10:00:00Z', notes: ' web ', repo_data: { description: 'Web framework', stargazers_count: 21400, forks_count: 1100, language: 'Rust', topics: ['http'], updated_at: '2026-12-02T00:00:00Z' } },
  { id: 'b', repo_full_name: 'vercel/next.js', created_at: '2026-11-28T10:00:00Z', repo_data: { description: 'React framework', stargazers_count: 131000, language: 'TypeScript', topics: ['react'], updated_at: '2026-12-04T00:00:00Z' } },
  { id: 'c', repo_full_name: 'SeaQL/sea-orm', created_at: '2026-11-21T10:00:00Z', repo_data: {} },
  { id: 'bad', repo_full_name: 'not-a-repo' },
];

test('starred rows keep real values and leave missing ones null (no made-up dates, R-225)', () => {
  const rows = starredRows(api);
  assert.deepEqual(rows.map((r) => r.fullName), ['tokio-rs/axum', 'vercel/next.js', 'SeaQL/sea-orm']);
  assert.equal(rows[0].notes, 'web');
  assert.equal(rows[1].forks, null);
  assert.deepEqual([rows[2].stars, rows[2].updatedAt, rows[2].language], [null, null, null]);
  assert.deepEqual(starredRows(null), []);
});

test('starred filter and the three sorts', () => {
  const rows = starredRows(api);
  assert.deepEqual(STARRED_SORTS.map((s) => s.value), ['saved', 'stars', 'updated']);
  assert.deepEqual(visibleStarred(rows, '', 'saved').map((r) => r.id), ['a', 'b', 'c']);
  assert.deepEqual(visibleStarred(rows, '', 'stars').map((r) => r.id), ['b', 'a', 'c']);
  assert.deepEqual(visibleStarred(rows, '', 'updated').map((r) => r.id), ['b', 'a', 'c']);
  assert.deepEqual(visibleStarred(rows, 'REACT').map((r) => r.id), ['b']);
  assert.deepEqual(visibleStarred(rows, 'rust').map((r) => r.id), ['a']);
});

const items = [
  { id: 1, source: 'search', query: 'rust web framework', created_at: '2026-12-05T09:00:00' },
  { id: 2, source: 'chat', query: 'compare axum and actix', created_at: '2026-12-05T08:00:00' },
  { id: 3, source: 'search', query: 'terminal ui go', created_at: '2026-12-04T18:00:00' },
  { id: 4, source: 'search', query: 'polars vs pandas', created_at: '2026-12-01T09:00:00' },
  { id: 5, source: 'search', query: 'old one', created_at: '2025-06-02T09:00:00' },
];

test('history filters by source and text', () => {
  assert.deepEqual(visibleHistory(items, 'chat').map((i) => i.id), [2]);
  assert.deepEqual(visibleHistory(items, 'search', 'GO').map((i) => i.id), [3]);
  assert.deepEqual(visibleHistory(items, 'all', '').length, 5);
  assert.deepEqual(visibleHistory(null), []);
});

test('H1 groups by local day: Today, Yesterday, then dates (with the year when not this year)', () => {
  const now = new Date('2026-12-05T12:00:00').getTime();
  const groups = historyByDay(items, now);
  assert.deepEqual(groups.map((g) => g.label), ['Today', 'Yesterday', 'Tuesday 1 December', 'Monday 2 June 2025']);
  assert.deepEqual(groups[0].items.map((i) => i.id), [1, 2]);
});

test('both pages render in the Home shell with the Commit fonts', () => {
  for (const [page, view, title] of [['starred', 'StarredView', 'Starred'], ['history', 'HistoryView', 'History']]) {
    const src = read(`src/app/${page}/page.js`);
    assert.match(src, new RegExp(`<${view} fontClassName=\\{commitFontClassName\\} />`));
    assert.doesNotMatch(src, /"use client"/);
    assert.match(read(`src/components/library-page/${view}.jsx`), new RegExp(`<HomeShell user=\\{user\\} showSearch=\\{false\\} title="${title}">`));
  }
  const island = read('src/components/navigation/DynamicIslandNav.jsx');
  assert.match(island, /pathname === "\/starred" \|\|/);
  assert.match(island, /pathname === "\/history" \|\|/);
});

test('the data calls are the old pages\' own', () => {
  const starred = read('src/components/library-page/StarredView.jsx');
  assert.match(starred, /fetchWithSession\("\/api\/repo\/starred"\)/);
  assert.match(starred, /fetchWithSession\(`\/api\/repo\/collect\?repo=\$\{encodeURIComponent\(fullName\)\}`, \{ method: "DELETE" \}\)/);
  const history = read('src/components/library-page/HistoryView.jsx');
  assert.match(history, /useSearchHistory\(user\?\.id\)/);
  assert.match(history, /window\.confirm\(/);
});

test('row actions are always visible and named (the old pages hid them until hover, unnamed)', () => {
  const starred = read('src/components/library-page/StarredView.jsx');
  const history = read('src/components/library-page/HistoryView.jsx');
  assert.match(starred, /aria-label=\{`Remove \$\{r\.fullName\} from starred`\}/);
  assert.match(history, /aria-label=\{`Delete “\$\{item\.query\}” from history`\}/);
  for (const src of [starred, history]) assert.doesNotMatch(src, /opacity-0|group-hover:opacity/);
});
