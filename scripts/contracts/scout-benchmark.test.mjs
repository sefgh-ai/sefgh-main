// The queries that measure Scout come from other people's lists by rule. A
// rule that changes silently would change every figure in the report.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildQueries, score } from '../scout-benchmark.mjs';

const entries = (...names) => names.map((n) => `- [${n}](https://github.com/${n}) - text`).join('\n');

test('a section description becomes a need, without its cross-references', () => {
  const [need, ...rest] = buildQueries({ 'awesome-go': `# Awesome\n## HTML\n\n_Libraries for parsing HTML. Also see [XML](#xml)._\n\n${entries('a/one', 'B/Two', 'c/three')}\n- [site](https://example.org) - no repository\n## Empty\n_Libraries for nothing._\n${entries('a/one')}\n` });
  assert.deepEqual(rest, []);
  assert.deepEqual([need.kind, need.query, need.relevant], ['need', 'Go library for parsing HTML', ['a/one', 'b/two', 'c/three']]);
  assert.match(need.id, /^nee-[0-9a-f]{8}$/);
  assert.ok(['tune', 'test'].includes(need.split));
});

test('headings become keywords, and "alternative to" entries are gathered by product', () => {
  assert.deepEqual(buildQueries({ 'awesome-rust': `### Text editors\n${entries('a/x', 'a/y', 'a/z')}\n` }).map((q) => [q.kind, q.query]), [['keywords', 'rust text editors']]);
  const line = (name, products, links) => `- [${name}](https://${name}.example) - Text (alternative to ${products}). ([Source Code](${links})) \`MIT\``;
  const found = buildQueries({ 'awesome-selfhosted': [line('one', 'Slack, Teams', 'https://github.com/o/one'), line('two', 'Slack', 'https://github.com/o/two/'), line('three', 'Teams', 'https://gitlab.com/o/three')].join('\n') });
  assert.deepEqual(found.map((q) => [q.query, q.relevant]), [['open source alternative to Slack', ['o/one', 'o/two']]]);
});

test('the score is binary nDCG over eight results', () => {
  assert.deepEqual(score(['A/x', 'a/y'], ['a/x', 'a/y']), { ndcg: 1, hit5: true });
  assert.deepEqual(score([], ['a/x']), { ndcg: 0, hit5: false });
  const late = score(['n/1', 'n/2', 'n/3', 'n/4', 'n/5', 'a/x'], ['a/x', 'a/y']);
  assert.equal(late.hit5, false);
  assert.ok(late.ndcg > 0.2 && late.ndcg < 0.25);
});
