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

test('the profile cover retains its local ASCII illustration', async () => {
  const { asciiCell, ASCII_RAMP } = await import('../../src/lib/ascii-gradient.js');
  const near = asciiCell(0.15, 0.2);
  assert.ok(near && ASCII_RAMP.includes(near.char) && near.char !== ' ');
  assert.match(near.color, /^rgb\(\d+, \d+, \d+\)$/);
  assert.ok(near.alpha > 0 && near.alpha <= 0.7);
  // Denser near a glow than far from one.
  const far = asciiCell(0.5, 0.55);
  assert.ok(!far || ASCII_RAMP.indexOf(far.char) <= ASCII_RAMP.indexOf(near.char));
  assert.match(read('src/components/profile-page/ProfileCover.jsx'), /<AsciiPanel/);
});

test('the grain shader follows repository focus and honours reduced motion', async () => {
  const shell = read('src/components/home/HomeShell.jsx');
  const css = read('src/components/home/flow.module.css');
  const { TONES, repoTone } = await import('../../src/lib/repo-tone.js');
  assert.equal(TONES[repoTone('mermaid-js/mermaid')], '#ffa657');
  assert.equal(TONES[repoTone('tone-row/flowchart-fun')], '#f778ba');
  for (const tone of Object.keys(TONES)) {
    assert.ok(css.includes(`[data-tone="${tone}"]`));
    assert.ok(css.includes(`[data-repository-tone="${tone}"]`));
  }
  assert.match(shell, /<FlowFrame/);
  assert.match(read('src/components/chat-page/ChatView.jsx'), /<FlowFrame/);
  assert.match(read('src/components/home/FlowFrame.jsx'), /className=\{flow.backdrop\} aria-hidden="true"/);
  assert.doesNotMatch(shell, /AsciiBackdrop/);
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*transition: none/);
  const shader = read('src/components/home/GrainGlow.jsx');
  assert.match(read('src/components/home/FlowFrame.jsx'), /<GrainGlow \/>/);
  assert.ok(css.includes('var(--dh-accent, #5b54f5)'));
  assert.match(shader, /grain\(\) \* \(0\.1 \+ 0\.22 \* cloud\)/);
  assert.match(shader, /if \(!motion.matches\) frame = requestAnimationFrame/);
  assert.match(shader, /motion.matches \? 8 : elapsed/);
  assert.match(shader, /document.hidden/);
  assert.match(shader, /gl.deleteProgram/);
  assert.match(css, /pointer-events: none/);
  assert.match(shell, /relative z-10 flex min-w-0 flex-1 flex-col/);
});

test('redesigned header, repo toolbar and landing pills are opaque', () => {
  assert.match(read('src/components/home/HomeShell.jsx'), /sticky top-0[^"]*bg-\[var\(--l-bg\)\]/);
  assert.match(read('src/components/repo-page/RepoView.jsx'), /aria-label="Repository actions"[\s\S]{0,400}bg-\[var\(--l-surface\)\]/);
  const pill = read('src/components/landing/landing.module.css').match(/\.pill \{([^}]*)\}/)[1];
  assert.match(pill, /background: var\(--l-surface\);/);
  assert.doesNotMatch(pill, /inset|rgba/);
});
