// SCOUT-002: what the search page shows belongs to the search that was
// submitted. Typing, a slow answer, a failure or coming back do not mix two
// searches. The real hook runs; React and the network are stand-ins.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { afterEach, test } from 'node:test';
register('./ai-chat-loader.mjs', import.meta.url);
register('./route-loader.mjs', import.meta.url);
register('./search-hook-loader.mjs', import.meta.url);

const store = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } });
globalThis.window = { scrollTo() {} };
const { useGitHubSearch } = await import('../../src/hooks/search/useGitHubSearch.js');
const { forgetLastSearch, readLastSearch } = await import('../../src/lib/search/restore.js');
const { reopenScout } = await import('../../src/lib/ai/scout-request.js');

const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((done) => setImmediate(done)); };
const originals = { fetch: globalThis.fetch, error: console.error };
afterEach(() => { Object.assign(globalThis, { fetch: originals.fetch }); console.error = originals.error; store.clear(); reopenScout(); });

/** Mounts the hook. `answer(url)` answers exact search; Scout's route is off unless told otherwise. */
function mount(answer, url = '') {
  const cells = [], asked = [];
  let cursor = 0, effects = [];
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  globalThis.__search = {
    url, toasts: [], history: [],
    hooks: {
      useState(initial) { const i = cursor++; cells[i] ??= { value: initial }; return [cells[i].value, (v) => { cells[i].value = typeof v === 'function' ? v(cells[i].value) : v; }]; },
      useRef(initial) { return (cells[cursor++] ??= { current: initial }); },
      useCallback(fn, deps) { const i = cursor++; if (!same(cells[i]?.deps, deps)) cells[i] = { deps, fn }; return cells[i].fn; },
      useEffect(effect, deps) { const i = cursor++; if (!same(cells[i]?.deps, deps)) { const cell = { deps, end: cells[i]?.end }; cells[i] = cell; effects.push(() => { cell.end?.(); cell.end = effect(); }); } },
    },
  };
  globalThis.fetch = async (path, init = {}) => {
    const asking = new URL(path, 'https://site.example');
    if (asking.pathname !== '/api/github/search') return new Response('', { status: 404 });
    asked.push({ query: asking.searchParams, signal: init.signal });
    return Response.json(...[await answer(asking.searchParams)].flat());
  };
  const Page = () => { cursor = 0; effects = []; const page = useGitHubSearch('user-a'); effects.forEach((run) => run()); return page; };
  Page();
  const leave = () => cells.forEach((cell) => { if (!cell.end && !cell.deps) return; cell.end?.(); if ('end' in cell) { cell.end = undefined; cell.deps = undefined; } });
  return { page: Page, asked, leave };
}
const repos = (query) => ({ total_count: 90, incomplete_results: false, items: [{ full_name: `${query.get('q')}/page${query.get('page') || 1}` }] });
const names = (page) => page.searchResults.map((r) => r.full_name);

test('page 2 is page 2 of what was searched, not of what the box holds by now', async () => {
  const app = mount(repos);
  app.page().setSearchQuery('react');
  app.page().setAdvancedFilters({ license: 'mit', dateRange: 'week', topics: [], forks: '' });
  await app.page().handleSearch();
  const first = Object.fromEntries(app.asked[0].query);
  app.page().setSearchQuery('vue, half typed');
  app.page().setAdvancedFilters({ license: '', dateRange: '', topics: [], forks: '' });
  await app.page().handlePageChange(2);
  assert.deepEqual(names(app.page()), ['react/page2']);
  assert.equal(app.page().currentPage, 2);
  assert.deepEqual(Object.fromEntries(app.asked[1].query), { ...first, page: '2', per_page: '30' }, 'the same text, filters and moment');
  assert.equal(app.page().searchQuery, 'vue, half typed', 'the box keeps what is being typed');
});

test('a slow answer does not replace the newer search', async () => {
  const waiting = {};
  const app = mount((query) => new Promise((done) => { waiting[query.get('q')] = () => done(repos(query)); }));
  const slow = app.page().handleSearch(null, 'slow');
  const quick = app.page().handleSearch(null, 'quick');
  await flush();
  waiting.quick();
  await quick;
  assert.equal(app.asked[0].signal.aborted, true, 'the older request is ended');
  waiting.slow();
  await slow;
  const page = app.page();
  assert.deepEqual([names(page), page.loading], [['quick/page1'], false]);
  assert.deepEqual(globalThis.__search.toasts, ['Found 90 repositories'], 'said once');
  assert.deepEqual(globalThis.__search.history.map((h) => h[1]), ['quick']);
});

test('an older search that fails late says nothing and clears nothing', async () => {
  let fail;
  const app = mount((query) => (query.get('q') === 'slow' ? new Promise((_, reject) => { fail = () => reject(new Error('timed out')); }) : repos(query)));
  const slow = app.page().handleSearch(null, 'slow');
  await flush();
  await app.page().handleSearch(null, 'quick');
  console.error = () => {};
  fail();
  await slow;
  assert.deepEqual(names(app.page()), ['quick/page1']);
  assert.deepEqual(globalThis.__search.toasts, ['Found 90 repositories']);
  assert.equal(readLastSearch().search.query, 'quick');
});

test('leaving the page ends its search, which then remembers and says nothing', async () => {
  let release;
  const left = mount((query) => new Promise((done) => { release = () => done(repos(query)); }));
  const slow = left.page().handleSearch(null, 'slow');
  await flush();
  left.leave();
  assert.equal(left.asked[0].signal.aborted, true);

  const back = mount(repos);
  await back.page().handleSearch(null, 'quick');
  release();
  await slow;
  assert.equal(readLastSearch().search.query, 'quick', 'Back brings the newer search');
  assert.deepEqual(globalThis.__search.toasts, ['Found 90 repositories'], 'said once');
  assert.deepEqual(globalThis.__search.history.map((h) => h[1]), ['quick']);
});

test("leaving the page ends Scout's list too", async () => {
  const app = mount(repos);
  const exact = globalThis.fetch;
  let scout;
  globalThis.fetch = (path, init) => {
    if (!path.startsWith('/api/search/scout')) return exact(path, init);
    scout = init.signal;
    return new Promise((_, reject) => { scout.addEventListener('abort', () => reject(scout.reason)); });
  };
  await app.page().handleSearch(null, 'a local photo gallery');
  assert.equal(scout.aborted, false, 'still looking');
  app.leave();
  assert.equal(scout.aborted, true);
  await flush();
  assert.equal(readLastSearch().picks, null);
});

test("a search from the address survives React's development remount", async () => {
  const app = mount(repos, 'q=react');
  app.leave();
  app.page(); // the same component again, its refs kept
  await flush();
  assert.deepEqual([names(app.page()), app.page().loading], [['react/page1'], false]);
});

test('a page still loading gives way to a new search', async () => {
  let release;
  const app = mount((query) => (query.get('page') === '2' ? new Promise((done) => { release = () => done(repos(query)); }) : repos(query)));
  await app.page().handleSearch(null, 'react');
  const second = app.page().handlePageChange(2);
  await flush();
  await app.page().handleSearch(null, 'vue');
  release();
  await second;
  const page = app.page();
  assert.deepEqual([names(page), page.currentPage, page.loadingMore], [['vue/page1'], 1, false]);
});

test('a page button does not end a search that is still running', async () => {
  let release;
  const app = mount((query) => (query.get('q') === 'vue' ? new Promise((done) => { release = () => done(repos(query)); }) : repos(query)));
  await app.page().handleSearch(null, 'react');
  const newer = app.page().handleSearch(null, 'vue');
  await app.page().handlePageChange(2);
  release();
  await newer;
  const page = app.page();
  assert.deepEqual([names(page), page.loading, app.asked.length], [['vue/page1'], false, 2]);
});

test('coming back shows the same page with the filters it was made with, and asks nothing', async () => {
  const before = mount(repos);
  before.page().setSearchQuery('react');
  before.page().setLanguage('Go');
  before.page().setAdvancedFilters({ license: 'mit', dateRange: 'week', topics: [], forks: '' });
  await before.page().handleSearch();
  await before.page().handlePageChange(3);

  const after = mount(() => assert.fail('nothing to ask'));
  const page = after.page();
  assert.deepEqual([page.searchQuery, page.language, page.advancedFilters.license, page.advancedFilters.dateRange, page.currentPage], ['react', 'Go', 'mit', 'week', 3]);
  assert.deepEqual(names(page), ['react/page3']);
  // The same text in the address is the same search; another one is not.
  assert.equal(mount(repos, 'q=react').asked.length, 0);
  assert.equal(mount(repos, 'q=vue').asked[0].query.get('license'), null);
});

test('a failed search leaves no results of another one standing', async () => {
  const app = mount((query) => (query.get('q') === 'broken' ? [{ error: 'Failed to search repositories' }, { status: 500 }] : repos(query)));
  await app.page().handleSearch(null, 'react');
  console.error = () => {};
  await app.page().handleSearch(null, 'broken');
  const page = app.page();
  assert.deepEqual([names(page), page.totalCount, page.searchTime, page.loading], [[], 0, null, false]);
  assert.equal(globalThis.__search.toasts.at(-1), '! Failed to search repositories');
});

test('a count GitHub did not finish is marked as such', async () => {
  const app = mount((query) => ({ ...repos(query), incomplete_results: true }));
  await app.page().handleSearch(null, 'react');
  assert.equal(app.page().partial, true);
  assert.equal(mount(repos).page().partial, true, 'also after coming back');
  // Nothing found before GitHub gave up is not "Found 0 repositories".
  const none = mount((query) => [{ total_count: 0, incomplete_results: query.get('q') === 'gave up', items: [] }]);
  await none.page().handleSearch(null, 'gave up');
  assert.deepEqual(globalThis.__search.toasts, []);
  await none.page().handleSearch(null, 'finished');
  assert.deepEqual(globalThis.__search.toasts, ['Found 0 repositories']);
  const view = readFileSync(new URL('../../src/components/search-page/SearchView.jsx', import.meta.url), 'utf8');
  assert.match(view, /s\.partial && !s\.loading && \(/);
});

test('the remembered search ends with the session, and with half an hour', async () => {
  const app = mount(repos);
  await app.page().handleSearch(null, 'react');
  assert.equal(readLastSearch().search.query, 'react');
  assert.equal(readLastSearch(Date.now() + 31 * 60_000), null);
  forgetLastSearch();
  assert.equal(readLastSearch(), null);
  const auth = readFileSync(new URL('../../src/contexts/AuthContext.js', import.meta.url), 'utf8');
  assert.match(auth, /if \(event === "SIGNED_OUT"\) forgetLastSearch\(\);/);
  // An entry from before SCOUT-002 does not say which filters it was made with.
  store.set('sefgh_search_cache', JSON.stringify({ query: 'react', results: [{}], timestamp: Date.now() }));
  assert.equal(readLastSearch(), null);
});
