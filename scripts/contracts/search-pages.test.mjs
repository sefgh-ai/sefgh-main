// Phase 6 guard (BUG-006): search pages stop where GitHub stops serving
// results, so no page button or "load more" asks for a page GitHub refuses
// (bug register R-018).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
const { lastSearchPage } = await import('../../src/lib/github/search-pages.js');

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('the last page is the last one GitHub serves', () => {
  // Checked against GitHub on 2026-10-14: page 34 of 30 answered, page 35 was refused.
  assert.equal(lastSearchPage(1_234_567, 30), 34);
  assert.equal(lastSearchPage(1000, 30), 34);
  assert.equal(lastSearchPage(990, 30), 33);
  assert.equal(lastSearchPage(31, 30), 2);
  assert.equal(lastSearchPage(1_234_567, 100), 10);
  assert.equal(lastSearchPage(0, 30), 0);
  assert.equal(lastSearchPage(undefined, 30), 0);
});

test('all search views link to the full repo in a new tab without a drawer', () => {
  const results = read('src/components/search-page/SearchResultsViews.jsx');
  assert.doesNotMatch(read('src/components/search-page/SearchView.jsx'), /RepoPreviewDrawer|onOpen=|setSelected\(/);
  assert.equal(results.match(/<ResultLink repo=\{r\}/g)?.length, 3);
  assert.ok(results.includes('href={`/repo/${repo.full_name}`}'));
  const link = read('src/components/RepoLink.jsx');
  assert.match(link, /target="_blank"\s+rel="noopener noreferrer"/);
  assert.match(link, /repoTone\(fullName\)/);
  assert.match(read('src/components/repo-page/RepoView.jsx'), /repository=\{full\}/);
  for (const source of ['home/HomeProjectTable', 'home/HomeWelcome', 'search-page/SearchResultsViews',
    'library-page/StarredView', 'trending-page/TrendingView', 'RepositoryCard']) {
    assert.match(read(`src/components/${source}.jsx`), /RepoLink/);
  }
});

test('Scout suggestions use repository links and keep the canvas for code', () => {
  const messages = read('src/components/chat-page/ChatMessages.jsx');
  assert.equal(messages.match(/<RepoLink\b/g)?.length, 2);
  assert.doesNotMatch(read('src/components/chat-page/ChatView.jsx'), /openRepo|setRepo|panelTab/);
  assert.doesNotMatch(read('src/components/chat-page/ChatPanel.jsx'), /CodeExplorer/);
  assert.doesNotMatch(read('src/components/shared-chat/SharedChatView.jsx'), /onOpenRepo/);
});

test('both the page buttons and "load more" use it', () => {
  // The redesigned results (SEARCH-001); the old SearchResults.jsx went in OLD-UI-001.
  const results = read('src/components/search-page/SearchResultsViews.jsx');
  assert.match(results, /const total = lastSearchPage\(totalCount, PER_PAGE\);/);
  assert.doesNotMatch(results, /Math\.ceil\(totalCount \//);
  assert.match(read('src/hooks/search/useGitHubSearch.js'), /const hasMore = currentPage < lastSearchPage\(totalCount, 30\);/);
});

test('the suggestion panel never covers results and Escape keeps the query (R-303, R-304)', () => {
  const bar = read('src/components/search-page/SearchBar.jsx');
  assert.match(bar, /if \(stage !== "empty"\) \{\s*setOpen\(false\);/);
  assert.match(bar, /if \(panelVisible\) e\.preventDefault\(\);\s*setOpen\(false\);/);
  assert.match(bar, /Boolean\(user\)\)/, 'aria-expanded must be true or false, not a user object');
  assert.match(read('src/components/search-page/SearchView.jsx'), /hasResults=\{showsResults\}/);
});
