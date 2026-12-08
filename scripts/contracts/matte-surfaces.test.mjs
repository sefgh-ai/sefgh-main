// MATTE-001 (owner, 2026-11-15): no glassmorphism. Surfaces are matte and
// opaque: no backdrop blur anywhere, and the legacy glass classes are solid.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

function sources(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources(path, out);
    else if (/\.(jsx?|css)$/.test(name)) out.push(path);
  }
  return out;
}

test('no backdrop blur or backdrop-filter in the app', () => {
  const offenders = sources(new URL('src', root).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
    .filter((file) => /backdrop-(blur|saturate|brightness)|backdrop-filter\s*:/.test(readFileSync(file, 'utf8')));
  assert.deepEqual(offenders, []);
});

test('legacy glass classes are solid surfaces', () => {
  const css = read('src/app/globals.css');
  // glass and glass-dark went in OLD-UI-002: nothing used them.
  for (const name of ['glass-premium']) {
    const rule = css.match(new RegExp(`\\.${name} \\{([^}]*)\\}`))?.[1];
    assert.ok(rule, `.${name} exists`);
    assert.doesNotMatch(rule, /backdrop|\/\d+/, `.${name} is opaque and unblurred`);
  }
});

test('rail, top bar and page share one background colour', () => {
  const side = read('src/components/home/home.module.css').match(/\.side \{([^}]*)\}/)[1];
  assert.match(side, /background: var\(--l-bg\);/);
  assert.match(read('src/components/home/HomeShell.jsx'), /<header className="sticky top-0[^"]*bg-\[var\(--l-bg\)\]/);
});

test('the app background is the ASCII gradient', async () => {
  const { asciiCell, ASCII_RAMP } = await import('../../src/lib/ascii-gradient.js');
  const near = asciiCell(0.15, 0.2);
  assert.ok(near && ASCII_RAMP.includes(near.char) && near.char !== ' ');
  assert.match(near.color, /^rgb\(\d+, \d+, \d+\)$/);
  assert.ok(near.alpha > 0 && near.alpha <= 0.7);
  // Denser near a glow than far from one.
  const far = asciiCell(0.5, 0.55);
  assert.ok(!far || ASCII_RAMP.indexOf(far.char) <= ASCII_RAMP.indexOf(near.char));
  const shell = read('src/components/home/HomeShell.jsx');
  assert.match(shell, /<AsciiBackdrop \/>\s*<SideNav/);
  assert.match(shell, /relative z-10 flex min-w-0 flex-1 flex-col/);
});

test('redesigned header, repo toolbar and landing pills are opaque', () => {
  assert.match(read('src/components/home/HomeShell.jsx'), /sticky top-0[^"]*bg-\[var\(--l-bg\)\]/);
  assert.match(read('src/components/repo-page/RepoView.jsx'), /aria-label="Repository actions"[\s\S]{0,400}bg-\[var\(--l-surface\)\]/);
  const pill = read('src/components/landing/landing.module.css').match(/\.pill \{([^}]*)\}/)[1];
  assert.match(pill, /background: var\(--l-surface\);/);
  assert.doesNotMatch(pill, /inset|rgba/);
});
