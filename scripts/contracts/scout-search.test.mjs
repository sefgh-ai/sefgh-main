// SCOUT-001 on the search page: when Scout is asked beside exact search, what
// it is sent, and what the page shows of the recorded streams.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { beforeEach, test } from 'node:test';
register('./ai-chat-loader.mjs', import.meta.url);
register('./route-loader.mjs', import.meta.url);

const contract = JSON.parse(readFileSync(new URL('../../contracts/scout/cases.json', import.meta.url), 'utf8'));
const { searchWithScout, reopenScout, ScoutError } = await import('../../src/lib/ai/scout-request.js');
const { asResults, describes, needTags, NO_PICKS, picksAfter, scoutFilters, worthAnotherLook } = await import('../../src/lib/search/scout-search.js');
const { mountSearchAction } = await import('../../src/lib/search/restore.js');

const byId = (id) => contract.cases.find((c) => c.id === id);

function reply({ status, content_type: type, retry_after: retry, events, body }) {
  return new Response(events ? events.map((e) => JSON.stringify(e)).join('\n') + '\n' : JSON.stringify(body), { status, headers: { 'content-type': type, ...(retry && { 'retry-after': retry }) } });
}

async function withFetch(answer, run) {
  const original = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url, init) => { asked.push({ url, init }); return answer(url); };
  try { return { result: await run(), asked }; } finally { globalThis.fetch = original; }
}

beforeEach(() => reopenScout());

test('descriptions go to Scout, names and exact syntax do not', () => {
  // The search page's own examples, and the landing page's language links.
  for (const text of ['a local LLM runner with a REST API', 'a 3D rendering engine in Rust', 'popular Rust projects', 'rust file manager', '  self-hosted   photo backup ']) assert.ok(describes(text), text);
  for (const text of ['react', 'tailwind css', 'facebook/react', '', '   ', 'cli tools language:go', 'user:vercel stars:>10 next', '"photo backup" server app', 'photo app -language:php']) assert.ok(!describes(text), text);
  assert.ok(worthAnotherLook('photo backupper', 0));
  assert.ok(!worthAnotherLook('photo backup', 12));
  assert.ok(!worthAnotherLook('sefghh', 0), 'one word is a name');
  assert.ok(!worthAnotherLook('language:go kanbann', 0));
});

test('a filter Scout cannot apply leaves the search to exact search', () => {
  assert.deepEqual(scoutFilters({ language: 'Go', stars: '>100', advancedFilters: { license: 'mit', dateRange: 'week', topics: [], forks: '' }, at: contract.now }), { language: 'Go', stars: '>100', license: 'mit', pushed: '>=2026-12-17T12:00:00Z' });
  assert.deepEqual(scoutFilters(), { language: '', stars: '', license: '', pushed: '' });
  for (const advancedFilters of [{ topics: ['cli'] }, { forks: '>10' }]) assert.equal(scoutFilters({ advancedFilters }), null);
});

test('the request has the text and the filters, and the page shows the recorded list', async () => {
  const c = byId('search-with-filters');
  let picks = NO_PICKS;
  const seen = [];
  const { asked } = await withFetch(() => reply(c.expect), () => searchWithScout('self-hosted photo gallery', { language: 'go', license: 'mit', stars: '>100' }, (e) => { picks = picksAfter(picks, e); seen.push([picks.working, picks.repos.length]); }));
  const sent = new URL(asked[0].url, 'https://site.example');
  assert.equal(sent.pathname, '/api/search/scout');
  assert.deepEqual(Object.fromEntries(sent.searchParams), Object.fromEntries(new URLSearchParams(c.search)));
  assert.deepEqual(seen.at(0), [true, 0]);
  assert.deepEqual(seen.at(-1), [false, 2]);
  assert.deepEqual(picks.repos.map((r) => r.full_name), ['prism/photo-prism', 'small/snapvault']);
  assert.ok(picks.trail.probes.length > 0);
  assert.deepEqual(picks.tags, ['photo', 'gallery', 'Go', 'MIT licence', '101+ stars']);
  assert.deepEqual(needTags({ anchor: 'Postman', avoid: ['electron'], languages: ['C++', 'Lua'], not_license: 'copyleft', maintained: true }), ['alternative to Postman', 'C++ or Lua', 'no copyleft licence', 'maintained', 'not electron']);

  const cards = byId('search-a-description').expect.events.find((e) => e.type === 'repos').repos;
  const shown = asResults(cards, Date.parse(contract.now));
  const [lumen, picsync] = ['photo-app/lumen', 'nolicence/picsync'].map((name) => shown.find((r) => r.full_name === name));
  assert.deepEqual([lumen.name, lumen.stargazers_count, lumen.pushed_at, lumen.warnings], ['lumen', 81000, cards[0].pushed_at, []]);
  assert.match(lumen.reason, /^Shows photo/);
  assert.deepEqual(picsync.warnings, ['No recognised licence']);
});

test('the Updated filter goes to Scout too, and the page says so (SCOUT-002)', async () => {
  const c = byId('search-worked-on-lately');
  let picks = NO_PICKS;
  const filters = scoutFilters({ advancedFilters: { dateRange: 'week' }, at: contract.now });
  const { asked } = await withFetch(() => reply(c.expect), () => searchWithScout('self-hosted photo gallery', filters, (e) => { picks = picksAfter(picks, e); }));
  assert.deepEqual(Object.fromEntries(new URL(asked[0].url, 'https://site.example').searchParams), Object.fromEntries(new URLSearchParams(c.search)));
  assert.ok(picks.repos.length > 0 && picks.repos.every((r) => r.pushed_at >= '2026-12-17T12:00:00Z'));
  assert.ok(picks.tags.includes('worked on since 17 Dec 2026'), picks.tags.join(' | '));
});

test('without the route, or while it is busy, exact search stands alone and is not slowed down', async () => {
  const html = () => new Response('<html>', { status: 404, headers: { 'content-type': 'text/html' } });
  for (const [answer, minutes] of [[html, 10], [() => reply(byId('search-not-set-up').expect), 10], [() => reply(byId('search-allowance-used').expect), 5], [() => reply(byId('search-leaves-points-for-chat').expect), 10]]) {
    reopenScout();
    const start = Date.now();
    const at = (m) => searchWithScout('a photo app', {}, () => assert.fail('nothing to show'), undefined, () => start + m * 60_000);
    const { result, asked } = await withFetch(answer, async () => [await at(0), await at(minutes - 1), await at(minutes + 1)]);
    assert.deepEqual(result, [null, null, null]);
    assert.equal(asked.length, 2);
  }
  reopenScout();
  await assert.rejects(withFetch(() => reply(byId('search-github-busy').expect), () => searchWithScout('a photo app')), (e) => e instanceof ScoutError && /limiting searches/.test(e.message));
});

test("going back shows Scout's list again instead of searching again", () => {
  const picks = { repos: [{ full_name: 'a/b' }] };
  const search = { query: 'a photo app' };
  assert.equal(mountSearchAction({ search, results: [], picks }, 'a photo app'), 'restore');
  assert.equal(mountSearchAction({ search, results: [], picks }, 'another one here'), 'search');
  assert.equal(mountSearchAction({ search, results: [], picks: null }, 'a photo app'), 'search');
});
