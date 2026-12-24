// Phase 6 guard (BUG-034): the search sends the filters its page offers (bug
// register R-017), and every value it sends is one the Go search accepts.
// Go's own patterns are read from backend/internal/githubsearch/request.go,
// so the two cannot drift apart. What each menu choice asks of GitHub is in
// search-controls.test.mjs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
const { appendAdvancedFilters, pushedSince } = await import('../../src/lib/search/advanced-filters.js');

const goSource = await readFile(new URL('../../backend/internal/githubsearch/request.go', import.meta.url), 'utf8');
const goPattern = (name) => new RegExp(goSource.match(new RegExp(`${name}\\s*=\\s*regexp\\.MustCompile\\(\`([^\`]*)\`\\)`))[1]);
const accepts = { license: goPattern('licensePattern'), pushed: goPattern('pushedPattern'), topic: goPattern('topicPattern'), forks: goPattern('starsPattern') };
const NOW = new Date('2026-10-28T12:34:56Z');
const sent = (filters) => Object.fromEntries(appendAdvancedFilters(new URLSearchParams(), filters, NOW));

test('the filters that are on are sent, and nothing else', () => {
  assert.deepEqual(sent({ license: 'mit', dateRange: 'week', topics: ['web', 'cli'], forks: '>=10' }), {
    license: 'mit',
    pushed: '>=2026-10-21T12:00:00Z',
    topic: 'web,cli',
    forks: '>=10',
  });
  assert.deepEqual(sent({ license: '', dateRange: '', topics: [], forks: '' }), {});
  assert.deepEqual(sent(), {});
});

test('"Updated" counts back from now on the last push, to the hour (R-318)', () => {
  assert.equal(pushedSince('day', NOW), '>=2026-10-27T12:00:00Z');
  assert.equal(pushedSince('month', NOW), '>=2026-09-28T12:00:00Z');
  assert.equal(pushedSince('year', NOW), '>=2025-10-28T12:00:00Z');
  assert.equal(pushedSince('decade', NOW), '');
  // Just after midnight UTC, "past 24 hours" is not two days.
  assert.equal(pushedSince('day', new Date('2026-10-28T00:10:00Z')), '>=2026-10-27T00:00:00Z');
});

test("every value sent matches the Go search's own pattern", () => {
  for (const dateRange of ['day', 'week', 'month', 'year']) assert.match(sent({ dateRange }).pushed, accepts.pushed, dateRange);
  assert.match(sent({ license: 'bsd-3-clause' }).license, accepts.license);
  for (const topic of sent({ topics: ['web', 'cli'] }).topic.split(',')) assert.match(topic, accepts.topic);
  assert.match(sent({ forks: '>=10' }).forks, accepts.forks);
});
