// PERF-002 (R-294): Home's starred counter asks for the count, which never
// reaches GitHub, not for the full list, which checks every row with GitHub.
// The route itself is pinned by contracts/repo-starred-count (Go tests).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { STARRED_COUNT_PATH, readStarredCount } from '../../src/lib/home/starredCount.js';

const contract = JSON.parse(readFileSync(new URL('../../contracts/repo-starred-count/cases.json', import.meta.url), 'utf8'));

test('starred count fixture integrity', () => {
  assert.equal(contract.contract_version, 1);
  assert.equal(contract.route, `GET ${STARRED_COUNT_PATH}`);
  assert.equal(new Set(contract.cases.map((c) => c.id)).size, contract.cases.length);
  for (const c of contract.cases) {
    assert.ok(['preserve', 'defect'].includes(c.disposition) && c.reason, c.id);
    // The count never asks GitHub.
    assert.deepEqual(c.expect.github, [], c.id);
    if (c.expect.status === 401) assert.deepEqual(c.expect.query, [], c.id);
    // A failure names no database detail and gives no number.
    if (c.expect.status === 500) assert.deepEqual(Object.keys(c.expect.body), ['error'], c.id);
    if (c.expect.query.length) assert.deepEqual(c.expect.query[2], ['eq', 'user_id', c.user.id], c.id);
    if (c.expect.status === 200) assert.equal(c.expect.cache_control, 'private, no-store', c.id);
  }
});

test('Home reads the count, keeping zero apart from unavailable', () => {
  for (const c of contract.cases.filter((c) => c.expect.status === 200)) {
    assert.equal(readStarredCount(c.expect.body), c.expect.body.count, c.id);
  }
  assert.equal(readStarredCount({ count: 0 }), 0);
  for (const body of [null, undefined, {}, { count: null }, { count: '3' }, { count: -1 }, { count: 1.5 }, { count: Number.NaN }, { error: 'Failed to count starred repositories' }, { repos: [1, 2] }]) {
    assert.equal(readStarredCount(body), null, JSON.stringify(body));
  }
});

test('the Home hook asks for the count and not the enriched list', () => {
  const hook = readFileSync(new URL('../../src/hooks/home/useHomeActivity.js', import.meta.url), 'utf8');
  assert.match(hook, /fetchWithSession\(STARRED_COUNT_PATH\)/);
  assert.match(hook, /readStarredCount\(/);
  assert.doesNotMatch(hook, /["'`]\/api\/repo\/starred["'`]/);
});
