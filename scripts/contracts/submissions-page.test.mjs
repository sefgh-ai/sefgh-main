// SUBMISSIONS-001: the Submissions page on the owner's pick U1 (inline form),
// and the bugs it fixes or records (R-282 to R-286).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  LIMITS, deleteOutcome, repoName, savedNotification, submissionError, submissionRows,
} from '../../src/lib/submissions/submissions-view.js';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const shown = (path) => read(path).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const VIEW = 'src/components/submissions-page/SubmissionsView.jsx';
const HOOK = 'src/hooks/submissions/useSubmissions.js';

test('the page is the redesigned shell, not the old one', () => {
  const page = read('src/app/submissions/page.js');
  assert.doesNotMatch(page, /^["']use client["']/m, 'a server page');
  assert.match(page, /SubmissionsView/);
  assert.match(page, /index: false/, 'a signed-in page is not indexed');
  const view = read(VIEW);
  assert.match(view, /HomeShell/);
  assert.doesNotMatch(view, /SearchNavbar|SearchSidebar|components\/Footer|glass-premium/);
  assert.equal(existsSync(new URL('src/components/submissions', root)), false);
  assert.match(read('src/proxy.js'), /"\/submissions"/, 'still needs sign-in');
});

test('R-286: actions are always visible, Delete confirms, and the form opens on the page', () => {
  const view = shown(VIEW);
  assert.doesNotMatch(view, /opacity-0|group-hover/, 'no hover-only actions');
  assert.match(view, /Open on GitHub/);
  assert.match(view, /Delete this submission\?/);
  assert.match(view, /setConfirming\(r\.id\)/, 'the first click only asks');
  assert.doesNotMatch(view, /Dialog/, 'U1: no dialog');
  assert.equal((view.match(/setFormOpen\(true\)/g) || []).length, 2, 'header and empty state open the form');
  assert.doesNotMatch(view, /router\.push\(['"]\/search/);
});

test('the form keeps the old rules', () => {
  assert.deepEqual(LIMITS, { title: [10, 100], description: [10, 300] });
  const ok = { url: 'https://github.com/vercel/next.js', title: 'Next.js framework', description: 'The React framework.' };
  assert.equal(submissionError(ok), null);
  assert.equal(submissionError({ ...ok, url: 'https://github.com/vercel/next.js/' }), null);
  assert.equal(submissionError({ ...ok, url: '' }), 'Please enter a project URL');
  assert.match(submissionError({ ...ok, url: 'https://gitlab.com/a/b' }), /GitHub repository URL/);
  assert.match(submissionError({ ...ok, url: 'https://github.com/vercel' }), /GitHub repository URL/);
  assert.match(submissionError({ ...ok, title: 'short' }), /10-100/);
  assert.match(submissionError({ ...ok, description: 'x'.repeat(301) }), /10-300/);
  assert.equal(repoName('https://github.com/vercel/next.js/'), 'vercel/next.js');
  const [row] = submissionRows([{ id: 1, url: 'https://github.com/a/b', title: null, tags: null, submitted_at: '2026-12-01T00:00:00Z' }]);
  assert.deepEqual(row, { id: 1, title: 'a/b', url: 'https://github.com/a/b', name: 'a/b', description: '', tags: [], submittedAt: '2026-12-01T00:00:00Z' });
});

test('R-282: no review or approval is promised', () => {
  const note = savedNotification('  My project title ');
  assert.equal(note.message, '"My project title" is saved to your submissions.');
  assert.equal(note.link, '/submissions');
  for (const file of [VIEW, HOOK, 'src/lib/submissions/submissions-view.js']) {
    assert.doesNotMatch(shown(file), /under review|approved|approval|homepage/i, file);
  }
});

test('R-283: a delete that removes nothing is a failure, not a success', () => {
  assert.equal(deleteOutcome({ data: [{ id: 1 }], error: null }), 'deleted');
  assert.equal(deleteOutcome({ data: [], error: null }), 'not-deleted');
  assert.equal(deleteOutcome({ data: null, error: null }), 'not-deleted');
  assert.equal(deleteOutcome({ data: null, error: { message: 'x' } }), 'failed');
  const hook = shown(HOOK);
  assert.match(hook, /\.delete\(\)[\s\S]*?\.select\('id'\)/, 'asks for the deleted row back');
  assert.match(hook, /deleteOutcome\(result\)/);
  assert.doesNotMatch(hook, /deleted permanently/);
});
