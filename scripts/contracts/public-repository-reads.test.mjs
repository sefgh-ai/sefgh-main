import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
const { fetchRepoFromGitHub, fetchRepoForPage } = await import('../../src/lib/repo/repoData.js');
const contract = JSON.parse(await readFile(new URL('../../contracts/public-repository-reads/cases.json', import.meta.url)));

function mockFetch(t, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = fn;
  t.after(() => { globalThis.fetch = original; });
}

test('the read contract is version 3 (BUG-R334)', () => {
  assert.equal(contract.contract_version, 3);
});

// fetchRepoFromGitHub has no caller left in the app (docs/migration-boundaries.md).
// It keeps the rule before version 3, so it stops at every redirect.
for (const c of contract.cases) {
  test(`public repository: ${c.id}`, async (t) => {
    const calls = [];
    t.mock.method(console,'error',()=>{});
    t.mock.method(console,'warn',()=>{});
    t.mock.method(console,'log',()=>{});
    const old = process.env.GITHUB_TOKEN;
    process.env.GITHUB_TOKEN='must-never-be-used';
    t.after(()=>{ if(old === undefined) delete process.env.GITHUB_TOKEN; else process.env.GITHUB_TOKEN=old; });
    mockFetch(t,async(url,init)=>{
      calls.push({url,init});
      if(c.network_error) throw new Error('offline');
      return Response.json(c.body ?? null,{status:c.status ?? 200});
    });
    const actual = await fetchRepoFromGitHub(c.owner,c.repo);
    assert.deepEqual(actual,c.then ? null : c.expect);
    assert.equal(calls.length,Math.min(c.calls,1));
    for(const {url,init} of calls) {
      assert.equal(url,`https://api.github.com/repos/${c.owner}/${c.repo}`);
      assert.equal(new Headers(init.headers).has('authorization'),false);
      assert.equal(init.cache,'no-store');
      assert.equal(init.redirect,'error');
      assert.equal(init.next,undefined);
      assert.ok(init.signal instanceof AbortSignal);
    }
  });
}

// The repository page's mandatory Go read after P7-02
// (REPO-PAGE-001). The stand-in Go answers each case as the Go route does,
// which TestRouteAnswersTheContract in backend/internal/publicrepo checks
// on these same cases: the repository with 200, otherwise 404 null.
const GO = 'https://go.example';
function switchTo(t, url, routes) {
  const old = { url: process.env.SEFGH_GO_API_URL, routes: process.env.SEFGH_GO_ROUTES };
  const put = (name, value) => { if (value === undefined) delete process.env[name]; else process.env[name] = value; };
  put('SEFGH_GO_API_URL', url);
  put('SEFGH_GO_ROUTES', routes);
  t.after(() => { put('SEFGH_GO_API_URL', old.url); put('SEFGH_GO_ROUTES', old.routes); });
}

for (const c of contract.cases) {
  test(`repository page through Go: ${c.id}`, async (t) => {
    switchTo(t, `${GO}/`, '');
    const calls = [];
    // Go answers as c.route says (contract version 2, BUG-075).
    mockFetch(t, async (url, init) => {
      calls.push({ url, init });
      if (c.route.status === 200) return Response.json(c.expect);
      const headers = c.route.retry_after ? { 'retry-after': c.route.retry_after } : {};
      return Response.json(null, { status: c.route.status, headers });
    });
    const want =
      c.page?.moved_to ? { status: 'moved', fullName: c.page.moved_to }
      : c.route.status === 200 ? { status: 'ok', repo: c.expect }
      : c.route.status === 503 ? { status: 'busy', retryAfter: Number(c.route.retry_after) }
      : { status: 'missing' };
    assert.deepEqual(await fetchRepoForPage(c.owner, c.repo), want);
    // GitHub is asked only for a valid name, and so is Go.
    assert.equal(calls.length, Math.min(c.calls, 1));
    for (const { url, init } of calls) {
      assert.equal(url, `${GO}/api/github/public-repo/${c.owner}/${c.repo}`);
      assert.equal(new Headers(init.headers).has('authorization'), false);
      assert.equal(init.cache, 'no-store');
      assert.equal(init.redirect, 'error');
      assert.ok(init.signal instanceof AbortSignal);
    }
  });
}

test('the repository page is busy, not missing, when Go fails (R-229)', async (t) => {
  switchTo(t, GO, 'github-public-repo');
  let answer;
  mockFetch(t, async () => answer());
  const busy = [
    [() => { throw new Error('offline'); }, 60],
    [() => new Response('not json'), 60],
    [() => Response.json({ private: false }, { status: 500 }), 60],
    [() => Response.json(null, { status: 503, headers: { 'retry-after': '30' } }), 30],
    [() => Response.json(null, { status: 503, headers: { 'retry-after': 'soon' } }), 60],
  ];
  for (const [reply, retryAfter] of busy) {
    answer = reply;
    assert.deepEqual(await fetchRepoForPage('octo', 'demo'), { status: 'busy', retryAfter });
  }
  for (answer of [() => Response.json({ private: true }), () => Response.json(null, { status: 404 })]) {
    assert.deepEqual(await fetchRepoForPage('octo', 'demo'), { status: 'missing' });
  }
});

test('only another valid name counts as a move (R-334)', async (t) => {
  switchTo(t, GO, '');
  let repo;
  mockFetch(t, async () => Response.json(repo));
  // The same name, with other capitals too (R-335), or no name to go to: the
  // page shows the repository where it was asked for.
  for (const full_name of ['octo/demo', 'Octo/DEMO', null, 7, '', 'octo', '/demo', 'a/b/c', '//evil.example', '/\\evil.example', 'octo/..', 'octo/b?x=y', 'octo/b#c', 'a b/c']) {
    repo = { private: false, full_name };
    assert.deepEqual(await fetchRepoForPage('octo', 'demo'), { status: 'ok', repo }, String(full_name));
  }
  repo = { private: false, full_name: 'octo/demo.js' };
  assert.deepEqual(await fetchRepoForPage('octo', 'demo'), { status: 'moved', fullName: 'octo/demo.js' });
  // Never for a repository that is not public.
  repo = { private: true, full_name: 'octo/demo.js' };
  assert.deepEqual(await fetchRepoForPage('octo', 'demo'), { status: 'missing' });
});

test('without a Go origin the repository is missing, and GitHub is not asked', async (t) => {
  switchTo(t, undefined, undefined);
  let calls = 0;
  mockFetch(t, async () => { calls++; return Response.json({}); });
  assert.deepEqual(await fetchRepoForPage('octo', 'demo'), { status: 'missing' });
  assert.equal(calls, 0);
});

test('the page shows the busy state with a retry instead of a 404', async () => {
  const page = await readFile(new URL('../../src/app/repo/[owner]/[repo-name]/page.js', import.meta.url), 'utf8');
  assert.match(page, /if \(read\.status === "busy"\) \{\s*return <RepoBusy /);
  assert.match(page, /if \(read\.status !== "ok"\) \{[\s\S]{0,120}notFound\(\);/);
  const busy = await readFile(new URL('../../src/components/repo-page/RepoBusy.jsx', import.meta.url), 'utf8');
  assert.match(busy, /router\.refresh\(\)/);
});

test('the page sends a moved repository to its current name (R-334)', async () => {
  const page = await readFile(new URL('../../src/app/repo/[owner]/[repo-name]/page.js', import.meta.url), 'utf8');
  assert.match(page, /if \(read\.status === "moved"\) redirect\(`\/repo\/\$\{read\.fullName\}`\);/);
  // GitHub lets a new project take an old name, so no browser may keep this.
  assert.doesNotMatch(page, /permanentRedirect\(/);
  // The tab does not say "Repository Not Found" on the way.
  assert.match(page, /if \(read\.status === "moved"\) \{\s*return \{ title: `\$\{read\.fullName\} - SEFGH` \};/);
});

test('the repository page uses the switched read for the page and its metadata', async () => {
  const page = await readFile(new URL('../../src/app/repo/[owner]/[repo-name]/page.js', import.meta.url), 'utf8');
  assert.equal((page.match(/fetchRepoForPage\(/g) || []).length, 2);
  assert.doesNotMatch(page, /fetchRepoFromGitHub/);
});

// P7-04: the starred handler is retired; Go's starred tests and the
// repo-starred contract cover what its four tests here checked.
