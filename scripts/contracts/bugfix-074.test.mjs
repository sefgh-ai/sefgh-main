// Phase 6 guards (BUG-074): register entries R-224, R-225 and R-226.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
const { findQueryLanguage, queryWords } = await import('../../src/lib/search/query-language.js');

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const LANGS = ['javascript', 'go', 'java', 'c++', 'c#', 'r', 'react', 'next.js', 'rust'];

test('R-224: a language is found only as a whole word', () => {
  assert.equal(findQueryLanguage('react', LANGS), 'react');
  assert.equal(findQueryLanguage('react hooks library', LANGS), 'react');
  assert.equal(findQueryLanguage('google maps clone', LANGS), null);
  assert.equal(findQueryLanguage('an algorithm visualizer', LANGS), null);
  assert.equal(findQueryLanguage('a 3D engine in Rust.', LANGS), 'rust');
  assert.equal(findQueryLanguage('c++ game engine', LANGS), 'c++');
  assert.equal(findQueryLanguage('next.js auth starter', LANGS), 'next.js');
  assert.equal(findQueryLanguage('data viz in R', LANGS), 'r');
  assert.equal(findQueryLanguage('', LANGS), null);
  assert.ok(queryWords('C# tools, c++!').has('c#'));
  const panel = read('src/components/search/QueryUnderstandingPanel.jsx');
  assert.match(panel, /findQueryLanguage\(lowerQuery, LANGUAGES\)/);
  assert.doesNotMatch(panel, /lowerQuery\.includes\(lang/);
});

test('R-225: Starred passes the stored date and the card never shows NaN', () => {
  // STARRED-HISTORY-001 moved Starred to its own rows: the stored date stays
  // null when missing, and "Updated …" shows only for a real date.
  assert.match(read('src/lib/library/library-view.js'), /updatedAt: d\.updated_at \|\| null,/);
  const starred = read('src/components/library-page/StarredView.jsx');
  assert.match(starred, /return Number\.isFinite\(t\) \? formatDistanceToNow\(t, \{ addSuffix: true \}\) : null;/);
  assert.match(starred, /\{updated && <span>Updated \{updated\}<\/span>\}/);
  // The shared card keeps its own guard for the pages that still use it.
  const card = read('src/components/RepositoryCard.jsx');
  assert.match(card, /if \(Number\.isNaN\(date\.getTime\(\)\)\) return null;/);
  assert.match(card, /\{formatDate\(repo\.updated_at\) && \(/);
});

test('R-233: a failed README read offers a retry instead of "No README found"', () => {
  const view = read('src/components/repo-page/RepoView.jsx');
  assert.match(view, /if \(!r\.ok\) throw new Error/);
  assert.match(view, /setState\(\{ loading: false, readme: null, failed: true \}\)/);
  assert.match(view, /\) : readmeFailed \? \(/);
  assert.match(view, /onClick=\{retryReadme\}/);
});

test('R-226: rating and vote buttons have accessible names', () => {
  const rating = read('src/components/repo-details/RepoRatingSection.jsx');
  assert.match(rating, /aria-label=\{`Rate \$\{star\} \$\{star === 1 \? "star" : "stars"\}`\}/);
  assert.match(rating, /aria-pressed=\{myRating === star\}/);
  const vote = read('src/components/repo-details/RepoVoteSection.jsx');
  assert.match(vote, /aria-label="Upvote"/);
  assert.match(vote, /aria-label="Downvote"/);
});
