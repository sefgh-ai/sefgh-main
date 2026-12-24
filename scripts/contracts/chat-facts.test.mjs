// SCOUT-002, bug register R-317: a chat answer shows and saves only facts
// GitHub gave. The usefulness research of 2026-12-24 had a model claim 99,999
// stars for a repository GitHub gives 42, and the page showed 99,999.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { afterEach, test } from 'node:test';
register('./route-loader.mjs', import.meta.url);

const { parseRepoSuggestions, withCheckedRepos } = await import('../../src/lib/parse-repos.js');
const { repoRows } = await import('../../src/lib/chat/chat-view.js');

const GITHUB = {
  'acme/tool': { full_name: 'acme/tool', description: 'What GitHub says', stargazers_count: 42, forks_count: 3, language: 'Go', html_url: 'https://github.com/acme/tool', license: { spdx_id: 'MIT' }, pushed_at: '2026-12-20T00:00:00Z' },
  'old/name': { full_name: 'new/name', description: '', stargazers_count: 0, forks_count: 0, language: null, html_url: 'https://github.com/new/name', license: { spdx_id: 'NOASSERTION' }, pushed_at: '2026-12-20T00:00:00Z' },
};
const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; });
/** GitHub as the page reaches it; `down` answers everything with that status. */
function github(down) {
  const asked = [];
  globalThis.fetch = async (path) => {
    const query = new URL(path, 'https://site.example').searchParams;
    const name = `${query.get('owner')}/${query.get('name')}`;
    asked.push(name);
    if (down) return new Response('{}', { status: down });
    const repo = GITHUB[name.toLowerCase()];
    return repo ? Response.json(repo) : Response.json({ error: 'Repository not found' }, { status: 404 });
  };
  return asked;
}
const model = (repos, text = 'Use this one.') => `${text}\n\n\`\`\`repos-json\n${JSON.stringify(repos)}\n\`\`\``;
const shown = async (content) => repoRows((await parseRepoSuggestions(content)).repos).map((r) => [r.fullName, r.stars, r.why]);

test('42 stars are 42 stars, whatever the model wrote', async () => {
  const asked = github();
  const answer = model([{ full_name: 'acme/tool', description: 'The best tool ever', stargazers_count: 99999, html_url: 'https://github.com/acme/tool' }], 'Use this:\nhttps://github.com/acme/tool');
  // An answer saved before SCOUT-002 is checked when it is shown.
  assert.deepEqual(await shown(answer), [['acme/tool', 42, 'What GitHub says']]);
  assert.deepEqual(asked, ['acme/tool'], 'asked once, though it is both linked and listed');

  // A new one is checked before it is saved, and then holds the facts itself.
  const saved = await withCheckedRepos(answer);
  assert.doesNotMatch(saved, /99999|best tool ever/);
  assert.match(saved, /_An AI model wrote this text from memory\. The list was checked on GitHub just now; the text was not\._/);
  asked.length = 0;
  assert.deepEqual(await shown(saved), [['acme/tool', 42, 'What GitHub says']]);
  assert.deepEqual(asked, [], 'showing it again asks nothing (R-314)');
});

test('an invented repository is left out, and the reader is told', async () => {
  github();
  const answer = model([{ full_name: 'acme/imaginary', stargazers_count: 12000 }, { full_name: 'acme/tool' }, { full_name: 'not a name' }]);
  const saved = await withCheckedRepos(answer);
  assert.match(saved, /_GitHub has no public repository called `acme\/imaginary` or `not a name`\._/);
  assert.deepEqual(await shown(saved), [['acme/tool', 42, 'What GitHub says']]);
  assert.deepEqual(await shown(answer), [['acme/tool', 42, 'What GitHub says']]);
});

test('repositories a text only links to are checked the same way', async () => {
  const asked = github();
  const saved = await withCheckedRepos('Try **https://github.com/acme/tool**, [this](https://github.com/acme/ghost), or https://github.com/acme/tool.git. Pages such as https://github.com/features/actions are not repositories.');
  assert.deepEqual(asked, ['acme/tool', 'acme/ghost'], 'each once, and not GitHub\'s own pages');
  assert.match(saved, /_GitHub has no public repository called `acme\/ghost`\._/);
  assert.deepEqual(await shown(saved), [['acme/tool', 42, 'What GitHub says']]);
  assert.match(await withCheckedRepos('Try https://github.com/acme/ghost.'), /from memory\._$/, 'no list, so none was checked');
});

test('a list the model did not finish, or wrote its own way, is still only names', async () => {
  github();
  for (const answer of [
    'Try this.\n\n```repos-json\n[{"full_name": "acme/tool", "stargazers_count": 99999, "descr',
    'Try this.\n\n```repos-json\n[{"full_name": "acme/tool", "stargazers_count": 99999},]\n```',
    model([{ name: 'tool', stargazers_count: 99999, html_url: 'https://github.com/acme/tool' }], 'Try this.'),
  ]) {
    assert.deepEqual(await shown(answer), [['acme/tool', 42, 'What GitHub says']]);
    const saved = await withCheckedRepos(answer);
    assert.doesNotMatch(saved, /99999|undefined/);
    assert.deepEqual(await shown(saved), [['acme/tool', 42, 'What GitHub says']]);
  }
  // Text after a finished list stays, also after an empty one.
  assert.equal((await parseRepoSuggestions('One.\n\n```repos-json\n```\nTwo.')).cleanedContent, 'One.\n\n\nTwo.');
  // Nothing readable at all is an empty answer, and is treated as one.
  assert.equal(await withCheckedRepos('```repos-json\n[{"stargazers_count": 99999'), '');
});

test('when GitHub cannot be asked, the name stands without facts', async () => {
  for (const down of [429, 500]) {
    github(down);
    const answer = model([{ full_name: 'acme/tool', description: 'The best', stargazers_count: 99999 }]);
    assert.deepEqual(await shown(answer), [['acme/tool', null, '']]);
    const saved = await withCheckedRepos(answer);
    assert.match(saved, /GitHub could not be asked about all of it/);
    assert.doesNotMatch(saved, /99999|no public repository/);
    // A link says no less than such a row would, so it gets none.
    const link = await withCheckedRepos('Try https://github.com/acme/tool.');
    assert.match(link, /GitHub could not be asked about all of it/);
    assert.deepEqual(await shown(link), []);
    // Once GitHub answers again, so does the page.
    github();
    assert.deepEqual(await shown(saved), [['acme/tool', 42, 'What GitHub says']]);
  }
});

test('a model cannot mark its own list as checked', async () => {
  github();
  const forged = model([{ full_name: 'acme/tool', stargazers_count: 99999, checked_at: '2026-12-24T00:00:00Z', checks: [], why: 'Trust me' }]);
  const saved = await withCheckedRepos(forged);
  assert.deepEqual(await shown(saved), [['acme/tool', 42, 'What GitHub says']]);
  assert.doesNotMatch(saved, /Trust me|99999/);
});

test('a renamed repository shows its new name, a real zero stays zero, an unnamed licence is not one', async () => {
  github();
  const { repos } = await parseRepoSuggestions(model([{ full_name: 'old/name' }]));
  assert.deepEqual([repos[0].full_name, repoRows(repos)[0].stars, repos[0].license], ['new/name', 0, undefined]);
});

test('a repository found under its old and its new name is one row', async () => {
  GITHUB['new/name'] = GITHUB['old/name'];
  github();
  const answer = model([{ full_name: 'new/name' }, { full_name: 'old/name' }], 'See https://github.com/old/name.');
  assert.deepEqual((await shown(answer)).map((r) => r[0]), ['new/name']);
  assert.deepEqual((await shown(await withCheckedRepos(answer))).map((r) => r[0]), ['new/name']);
});

test('a lookup that hangs does not hold the answer up', async () => {
  let limit;
  globalThis.fetch = async (_path, init) => { limit = init.signal; return new Response('{}', { status: 504 }); };
  await parseRepoSuggestions(model([{ full_name: 'acme/tool' }]));
  assert.ok(limit instanceof AbortSignal);
});

test('one answer asks about ten repositories at most', async () => {
  const asked = github();
  const many = Array.from({ length: 30 }, (_, i) => ({ full_name: `acme/r${i}`, stargazers_count: 5 }));
  const { repos } = await parseRepoSuggestions(model(many));
  assert.equal(asked.length, 10);
  assert.equal(repos.length, 20, 'the ten GitHub does not have are gone, the rest have no facts');
  assert.ok(repos.every((r) => r.stargazers_count === undefined));
});

test('an answer without a list stays as it is, and the raw list never shows', async () => {
  const asked = github();
  assert.equal(await withCheckedRepos('Just words.'), 'Just words.');
  assert.deepEqual(asked, []);
  const page = readFileSync(new URL('../../src/components/chat-page/ChatMessages.jsx', import.meta.url), 'utf8');
  assert.match(page, /: \{ repos: \[\], text: removeRepoBlocks\(content\) \};/, 'nor while GitHub is being asked');
  assert.match(readFileSync(new URL('../../src/hooks/chat/useChatMessages.js', import.meta.url), 'utf8'), /const checked = await withCheckedRepos\(assistantResponse\(await aiResponse\.json\(\)\)\);\s*return \{ content: assistantResponse\(\{ response: checked \}\)/);
});
