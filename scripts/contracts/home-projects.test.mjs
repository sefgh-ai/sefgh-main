// BUG-R297: Home's topic and preferences are applied before the page is cut,
// so a match far down the list is found. The real hooks run; React and the
// database are stand-ins, and the database reads the filters as PostgREST does.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { afterEach, test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
register('./home-projects-loader.mjs', import.meta.url);
const { useProjects } = await import('../../src/hooks/home/useProjects.js');
const { useFilteredProjects } = await import('../../src/hooks/home/useFilteredProjects.js');
const { parsePreferences, useProjectPreferences } = await import('../../src/hooks/home/useProjectPreferences.js');
const { projectFilters } = await import('../../src/lib/home/projectFilters.js');

const original = { error: console.error, log: console.log };
afterEach(() => Object.assign(console, original));
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((done) => setImmediate(done)); };

/** One `or` filter as PostgREST reads it: column.operator."quoted value", ... */
function passes(filter, row) {
  const parts = [...filter.matchAll(/(\w+)\.(eq|cs)\."((?:[^"\\]|\\.)*)"(,|$)/gsu)];
  assert.equal(parts.map((p) => p[0]).join(''), filter, 'every part is understood');
  return parts.some(([, column, operator, value]) => {
    const text = value.replace(/\\(.)/gsu, '$1');
    if (operator === 'eq') return row[column] === text;
    const [, element] = text.match(/^\{"((?:[^"\\]|\\.)*)"\}$/su);
    return (row[column] || []).includes(element.replace(/\\(.)/gsu, '$1'));
  });
}

/** Home's list over `rows`. `hold(asked)` may return a promise the answer waits for, or an error. */
function mount(rows, hold = () => null) {
  const cells = [], asked = [];
  let cursor = 0, effects = [], live;
  let choice = { tab: 'latest', category: 'All', names: [], mode: 'OR' };
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const memo = (make, deps) => { const i = cursor++; if (!same(cells[i]?.deps, deps)) cells[i] = { deps, value: make() }; return cells[i].value; };
  const select = () => {
    const request = { filters: [], order: [], since: null };
    const query = {
      select: () => query,
      order: (column) => { request.order.push(column); return query; },
      gte: (_, at) => { request.since = at; return query; },
      or: (filter) => { request.filters.push(filter); return query; },
      async range(from, to) {
        Object.assign(request, { from, to, choice }); asked.push(request);
        const answer = rows.filter((row) => request.filters.every((f) => passes(f, row))).slice(from, to + 1);
        const error = await hold(request);
        return error ? { data: null, error } : { data: answer, error: null };
      },
    };
    return query;
  };
  const channel = { on: (_, __, hear) => { live = hear; return channel; }, subscribe: () => channel };
  globalThis.__home = {
    errors: [],
    client: { from: select, channel: () => channel, removeChannel() {} },
    hooks: {
      useState(initial) { const i = cursor++; cells[i] ??= { value: typeof initial === 'function' ? initial() : initial }; return [cells[i].value, (v) => { cells[i].value = typeof v === 'function' ? v(cells[i].value) : v; }]; },
      useRef(initial) { return (cells[cursor++] ??= { current: initial }); },
      useCallback: (fn, deps) => memo(() => fn, deps),
      useMemo: memo,
      // `firstPaint` is the server's render, and the browser's first one.
      useSyncExternalStore: (_, read, onServer) => (app.firstPaint ? onServer() : read()),
      useEffect(effect, deps) { const i = cursor++; if (!same(cells[i]?.deps, deps)) { const cell = { deps, end: cells[i]?.end }; cells[i] = cell; effects.push(cell); cell.run = effect; } },
    },
  };
  const Page = (next) => {
    choice = { ...choice, ...next };
    cursor = 0; effects = [];
    const preferences = { tags: choice.names.map((name) => ({ name })), mode: choice.mode };
    const list = useProjects(choice.tab, choice.category, preferences);
    const shown = useFilteredProjects(list.allProjects, choice.category, preferences);
    effects.forEach((cell) => cell.end?.());
    effects.forEach((cell) => { cell.end = cell.run(); });
    return { ...list, ids: shown.map((p) => p.id) };
  };
  /** Home as HomeView puts it together: the preferences come from the browser's storage. */
  const Home = () => {
    cursor = 0; effects = [];
    const { preferences, ready, save } = useProjectPreferences();
    const list = useProjects('latest', 'All', preferences, ready);
    choice = { ...choice, names: preferences.tags.map((t) => t.name), mode: preferences.mode };
    effects.forEach((cell) => cell.end?.());
    effects.forEach((cell) => { cell.end = cell.run(); });
    return { ...list, preferences, save, ids: list.allProjects.map((p) => p.id) };
  };
  const app = { page: Page, home: Home, asked, live: (event) => live(event), firstPaint: false };
  return app;
}
const row = (id, more = {}) => ({ id, category: 'Web', tags: ['React'], language: 'JavaScript', ...more });
const many = (n, from = 1, more) => Array.from({ length: n }, (_, i) => row(from + i, more));

test('a match that exists only at row 11 is shown', async () => {
  const app = mount([...many(10), row(11, { language: 'Rust' })]);
  app.page({ names: ['Rust'] });
  await flush();
  const page = app.page();
  assert.deepEqual([page.ids, page.loading, page.hasMore], [[11], false, false]);
  assert.deepEqual([app.asked.length, app.asked[0].from, app.asked[0].to], [1, 0, 9]);
});

test('a chosen topic reaches past the first page too, and choosing it asks again', async () => {
  const app = mount([...many(10), row(11, { tags: ['CLI'] })]);
  app.page();
  await flush();
  assert.equal(app.page().ids.length, 10);
  assert.equal(app.page({ category: 'CLI' }).loading, true, 'not "nothing matches" before the answer');
  await flush();
  assert.deepEqual(app.page().ids, [11]);
});

test('pages hold only matches, and go on until there are none', async () => {
  const rows = many(50).map((r) => (r.id % 2 ? r : { ...r, category: 'AI' }));
  const app = mount(rows);
  app.page({ names: ['AI'] });
  await flush();
  assert.deepEqual([app.page().ids.length, app.page().hasMore], [10, true]);
  await Promise.all([app.page().loadMore(), app.page().loadMore()]);
  await app.page().loadMore();
  const page = app.page();
  assert.deepEqual(page.ids, rows.filter((r) => r.category === 'AI').map((r) => r.id));
  assert.equal(page.hasMore, false);
  assert.deepEqual(app.asked.map((a) => a.from), [0, 10, 20]);
  assert.deepEqual(app.asked[0].order, ['created_at', 'id'], 'the same moment cannot swap places between pages');
});

test('the database and the page agree on what matches', async () => {
  console.log = () => {};
  const odd = 'a"b\\c,d)(e{f}.%é';
  const rows = [
    row('category', { category: 'Go', tags: null, language: null }), row('tag', { tags: ['Docker', 'Go'] }), row('language', { language: 'Go' }),
    row('both', { category: 'AI', tags: ['Docker'], language: 'Go' }), row('none'), row('empty', { category: null, tags: [], language: null }),
    row('odd tag', { tags: [odd] }), row('odd category', { category: odd }), row('close', { tags: ['Golang'] }), row('case', { category: 'go' }),
  ];
  for (const category of ['All', 'Go', 'AI', odd]) for (const names of [[], ['Go'], ['Go', 'Docker'], [odd], [odd, 'Go']]) for (const mode of ['OR', 'AND']) {
    const app = mount(rows);
    app.page({ category, names, mode });
    await flush();
    const { allProjects, ids } = app.page();
    const said = JSON.stringify({ category, names, mode });
    assert.deepEqual(allProjects.map((p) => p.id), ids, `${said}: the page drops nothing the database sent`);
    const everything = mount([]);
    everything.page({ category, names, mode });
    await flush();
    rows.forEach((r) => everything.live({ eventType: 'INSERT', new: r }));
    assert.deepEqual(everything.page().ids.toReversed(), ids, `${said}: and the database leaves nothing out`);
  }
  assert.deepEqual(projectFilters({ category: 'All', names: [], mode: 'OR' }), []);
});

test('R-326: a topic finds a project by its language, as a preference does', async () => {
  const app = mount([row('in Go', { category: 'AI', tags: ['Docker'], language: 'Go' }), row('tagged', { tags: ['Go'] }), row('other')]);
  app.page({ category: 'Go' });
  await flush();
  assert.deepEqual(app.page().ids, ['in Go', 'tagged']);
  app.page({ category: 'All', names: ['Go'] });
  await flush();
  assert.deepEqual(app.page().ids, ['in Go', 'tagged']);
});

test('a late answer for another choice is dropped', async () => {
  const waiting = {};
  const app = mount([...many(12), ...many(12, 100, { category: 'AI' })], (a) => new Promise((done) => { waiting[`${a.choice.category}/${a.from}`] = done; }));
  app.page();
  await flush();
  waiting['All/0']();
  await flush();
  const more = app.page().loadMore();
  await flush();
  app.page({ category: 'AI' });
  await flush();
  app.page({ category: 'Web' });
  await flush();
  waiting['Web/0']();
  await flush();
  waiting['AI/0'](new Error('late failure'));
  waiting['All/10']();
  await more;
  await flush();
  const page = app.page();
  assert.deepEqual([page.ids, page.loading, page.loadingMore, page.hasMore], [many(10).map((r) => r.id), false, false, true]);
  assert.equal(page.allProjects.length, 10, 'no rows of the older list were added');
  assert.deepEqual(globalThis.__home.errors, []);
});

test('a failure ends the loading and leaves no rows of another choice', async () => {
  console.error = () => {};
  const app = mount(many(20), (a) => (a.choice.tab === 'monthly' || a.from > 0 ? new Error('down') : null));
  app.page();
  await flush();
  await app.page().loadMore();
  let page = app.page();
  assert.deepEqual([page.ids.length, page.loadingMore, page.hasMore], [10, false, true], 'the button can be tried again');
  app.page({ tab: 'monthly' });
  await flush();
  page = app.page();
  assert.deepEqual([page.ids, page.loading, page.hasMore], [[], false, false]);
  assert.deepEqual(globalThis.__home.errors, ['projects_load_more_failed', 'projects_fetch_failed']);
});

test('live changes keep to the choice, and do not show a project twice', async () => {
  console.log = () => {};
  const rows = many(12, 1, { category: 'AI' });
  const app = mount(rows);
  app.page({ names: ['AI'] });
  await flush();
  app.page();
  for (const added of [row('new', { category: 'AI' }), row('other')]) { rows.unshift(added); app.live({ eventType: 'INSERT', new: added }); }
  assert.deepEqual(app.page().ids.slice(0, 2), ['new', 1]);
  await app.page().loadMore(); // row 10 has moved down onto the second page
  const { ids } = app.page();
  assert.deepEqual(ids, ['new', ...many(12).map((r) => r.id)]);
  app.live({ eventType: 'UPDATE', new: row(1) });
  app.live({ eventType: 'DELETE', old: { id: 2 } });
  assert.deepEqual(app.page().ids, ['new', ...many(10, 3).map((r) => r.id)]);
});

/** The browser's storage, as far as Home uses it. */
function storage(t, stored) {
  const kept = new Map(stored === undefined ? [] : [['projectPreferences', stored]]);
  globalThis.window = { localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, dispatchEvent() {}, addEventListener() {}, removeEventListener() {} };
  t.after(() => { delete globalThis.window; });
  return kept;
}

test('R-327: the first paint is the server\'s, and asks for nothing yet', async (t) => {
  storage(t, '{"tags":[{"name":"Rust"}],"mode":"AND"}');
  const app = mount([...many(10), row(11, { language: 'Rust' })]);
  app.firstPaint = true;
  const first = app.home();
  assert.deepEqual([first.preferences, first.loading, first.hasMore], [{ tags: [], mode: 'OR' }, true, false]);
  await flush();
  assert.equal(app.asked.length, 0, 'the unfiltered list is never asked for');
  app.firstPaint = false;
  assert.deepEqual(app.home().preferences, { tags: [{ name: 'Rust' }], mode: 'AND' });
  await flush();
  assert.deepEqual([app.home().ids, app.asked.length], [[11], 1]);
});

test('R-327: without preferences the list is asked for once, after the first paint', async (t) => {
  const kept = storage(t);
  const app = mount(many(3));
  app.firstPaint = true;
  app.home();
  await flush();
  app.firstPaint = false;
  app.home();
  await flush();
  assert.deepEqual([app.home().ids, app.asked.length], [[1, 2, 3], 1]);
  app.home().save({ tags: [{ name: 'None' }], mode: 'OR' });
  assert.equal(kept.get('projectPreferences'), '{"tags":[{"name":"None"}],"mode":"OR"}', 'as PreferencesDialog keeps them');
  app.home();
  await flush();
  assert.deepEqual([app.home().ids, app.asked.length], [[], 2]);
});

test('broken stored preferences are none', () => {
  const none = { tags: [], mode: 'OR' };
  for (const text of [null, '', 'not read yet', '{', 'null', '[]', '7', '{}', '{"tags":"Rust"}', '{"tags":[null,{"name":7},{}]}']) assert.deepEqual(parsePreferences(text), none, String(text));
  assert.deepEqual(parsePreferences('{"tags":[{"name":"Go","icon":"x"}]}'), { tags: [{ name: 'Go', icon: 'x' }], mode: 'OR' });
});

test('Home gives the list its topic and preferences', () => {
  const view = readFileSync(new URL('../../src/components/home/HomeView.jsx', import.meta.url), 'utf8');
  assert.match(view, /useProjects\(selectedTab, selectedCategory, userPreferences, ready\)/);
  assert.match(view, /const selectedCategory = listed \? chosenCategory : "All";/);
  assert.doesNotMatch(view, /localStorage/);
  assert.match(view, /loading=\{loading && projects\.length === 0\}/);
});
