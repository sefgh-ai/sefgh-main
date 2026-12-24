// SCOUT-001, the browser side: the page reads the same streams the Go route
// is held to (contracts/scout), shows them as they arrive, and saves what it
// showed. Where the route is not switched on, plain chat answers.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { beforeEach, test } from 'node:test';
register('./ai-chat-loader.mjs', import.meta.url);
register('./route-loader.mjs', import.meta.url);

const contract = JSON.parse(readFileSync(new URL('../../contracts/scout/cases.json', import.meta.url), 'utf8'));
const { askScout, reopenScout, ScoutError } = await import('../../src/lib/ai/scout-request.js');
const { FIRST_STEP, pendingAfter, stepLabel } = await import('../../src/lib/chat/pending-answer.js');
const { parseRepoSuggestions } = await import('../../src/lib/parse-repos.js');
const { agoInWords, repoRows, searchLink } = await import('../../src/lib/chat/chat-view.js');

const byId = (id) => contract.cases.find((c) => c.id === id);
const ask = [{ role: 'user', content: 'photo backup' }];

/** The recorded reply as the network might deliver it, `size` bytes at a time. */
function reply(expect, size = 4096) {
  const text = expect.events ? expect.events.map((e) => JSON.stringify(e)).join('\n') + '\n' : JSON.stringify(expect.body);
  const bytes = new TextEncoder().encode(text);
  const body = new ReadableStream({
    start(out) {
      for (let at = 0; at < bytes.length; at += size) out.enqueue(bytes.slice(at, at + size));
      out.close();
    },
  });
  return new Response(body, { status: expect.status, headers: { 'content-type': expect.content_type } });
}

async function withFetch(answer, run) {
  const original = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url, init) => { asked.push({ url, init }); return answer(url); };
  try { return { result: await run(), asked }; } finally { globalThis.fetch = original; }
}

beforeEach(() => reopenScout());

test('every recorded answer is read the same however it is cut up, and is saved as it was shown', async () => {
  const answered = contract.cases.filter((c) => c.messages && c.expect.events?.at(-1).type === 'done');
  assert.ok(answered.length >= 10);
  for (const c of answered) {
    const last = c.expect.events.at(-1);
    for (const size of [1, 7, 4096]) {
      let pending = FIRST_STEP;
      const { result, asked } = await withFetch(() => reply(c.expect, size), () => askScout(c.messages, (e) => { pending = pendingAfter(pending, e); }));
      assert.equal(result.content, last.content, c.id);
      assert.equal(asked[0].url, '/api/ai/scout');
      assert.deepEqual(JSON.parse(asked[0].init.body), { messages: c.messages });
      // What was on the screen a moment ago is what the conversation keeps.
      const { repos, cleanedContent } = await parseRepoSuggestions(result.content);
      assert.deepEqual(repos, pending.repos, c.id);
      assert.equal(cleanedContent.trim(), pending.text.trim(), c.id);
    }
  }
});

test('an answer asks GitHub for nothing it already holds (R-314)', async () => {
  const { content } = byId('find-with-model').expect.events.at(-1);
  assert.match(content, /"html_url":"https:\/\/github\.com\//);
  const { asked } = await withFetch(() => Response.json({}), () => parseRepoSuggestions(content));
  assert.deepEqual(asked, []);
  // A link the text adds is still looked up, once.
  const more = await withFetch(() => Response.json({ full_name: 'a/b' }), () => parseRepoSuggestions(`See https://github.com/a/b.\n\n${content}`));
  assert.deepEqual(more.asked.map((a) => a.url), ['/api/github/repo?owner=a&name=b']);
});

test('where the route is not switched on, plain chat answers and Scout is left alone for a while', async () => {
  for (const status of [404, 503]) {
    reopenScout();
    const at = Date.now();
    const closed = await withFetch(() => new Response('<html>', { status, headers: { 'content-type': 'text/html' } }), async () => [
      await askScout(ask, () => {}, () => at),
      await askScout(ask, () => {}, () => at + 60_000),
      await askScout(ask, () => {}, () => at + 11 * 60_000),
    ]);
    assert.deepEqual(closed.result, [null, null, null]);
    assert.equal(closed.asked.length, 2, `${status}: asked at once and after ten minutes, not in between`);
  }
  reopenScout();
  const passing = await withFetch(() => new Response('', { status: 504 }), async () => [await askScout(ask), await askScout(ask)]);
  assert.equal(passing.asked.length, 2, 'one bad gateway does not close the route');
});

test("Scout's own sentence reaches the reader", async () => {
  for (const [id, sentence] of [['allowance-used', 'Too many requests, please try again shortly'], ['signed-out', 'Sign in to use chat'], ['github-busy', 'GitHub is limiting searches right now. Try again in a minute.']]) {
    await assert.rejects(withFetch(() => reply(byId(id).expect), () => askScout(ask)), (e) => e instanceof ScoutError && e.message === sentence, id);
  }
  const cut = { ...byId('find-without-model').expect };
  cut.events = cut.events.slice(0, -1);
  await assert.rejects(withFetch(() => reply(cut), () => askScout(ask)), /cut off/);
});

test('progress is counted, not guessed', () => {
  assert.equal(stepLabel({ stage: 'search', searches: 10, repos: 217 }), 'Comparing 217 repositories from 10 searches');
  assert.equal(stepLabel({ stage: 'learn', searches: 1, repos: 1 }), 'Comparing 1 repository from 1 search');
  assert.equal(stepLabel({ stage: 'read', repos: 16 }), 'Reading the 16 best matches');
  assert.equal(stepLabel({ stage: 'something new' }), FIRST_STEP.label);
  assert.equal(pendingAfter(FIRST_STEP, { type: 'unknown' }), FIRST_STEP);
});

test('a checked repository shows its facts, its reason and what to look at first', () => {
  const now = Date.parse(contract.now);
  const cards = byId('find-without-model').expect.events.find((e) => e.type === 'repos').repos;
  const rows = Object.fromEntries(repoRows(cards, now).map((r) => [r.fullName, r]));
  assert.deepEqual(rows['photo-app/lumen'].facts, ['TypeScript', 'AGPL-3.0', 'pushed 5 days ago']);
  assert.deepEqual(rows['photo-app/lumen'].warnings, []);
  assert.match(rows['photo-app/lumen'].reason, /^Shows photo/);
  assert.deepEqual(rows['nolicence/picsync'].warnings, ['No recognised licence']);
  assert.deepEqual(rows['small/snapvault'].warnings, ['Last push 3 years ago']);
  // An answer from before Scout has no checks, so it claims none.
  const [old] = repoRows([{ full_name: 'a/b', description: 'web', language: 'Go', stargazers_count: 5 }], now);
  assert.deepEqual([old.why, old.facts, old.reason, old.warnings], ['web', [], '', []]);
  assert.deepEqual([0, 1, 59, 60, 800].map((d) => agoInWords(now - d * 864e5, now)), ['today', 'yesterday', '59 days ago', '2 months ago', '2 years ago']);
  assert.equal(agoInWords('not a date', now), '');
  assert.equal(searchLink('topic:photos sort:stars'), 'https://github.com/search?q=topic%3Aphotos+sort%3Astars&type=repositories');
});

test('the page shows the steps, the searches and the ways to continue', () => {
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
  const messages = read('src/components/chat-page/ChatMessages.jsx');
  assert.match(messages, /<span role="status">\{pending \? `\$\{pending\.label\}…` : "is digging…"\}<\/span>/);
  assert.match(messages, /<FoundBy trail=\{m\.trail\} \/>/);
  assert.match(messages, /onClick=\{\(\) => onNarrow\(text\)\}/);
  assert.match(read('src/components/chat-page/ChatView.jsx'), /pending=\{chat\.pending\}\s*onNarrow=\{chat\.isSending \? undefined : send\}/);
});
