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

test('the legacy glass and glow classes are gone', () => {
  // glass and glass-dark went in OLD-UI-002, the rest in MATTE-002.
  const files = sources(new URL('src', root).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  const offenders = files.filter((file) => /glass-premium|shadow-glow|glow-border|glow-pulse|hover:scale-/.test(readFileSync(file, 'utf8')));
  assert.deepEqual(offenders, []);
});

// ---- MATTE-002: one palette, repeated as HSL channels for shadcn.
const css = read('src/app/globals.css').replace(/\r\n/g, '\n');
const matte = Object.fromEntries([...css.matchAll(/--matte-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]));
const darkBlock = css.match(/\n  \.dark \{([\s\S]*?)\n  \}/)[1];

function channels(hsl) {
  const [h, s, l] = hsl.match(/[\d.]+/g).map(Number);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  return [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  });
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function contrast(a, b) {
  const lum = (hex) => {
    const [r, g, bl] = rgb(hex).map((v) => v / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('the shadcn dark tokens equal the matte palette', () => {
  const pairs = {
    background: 'chrome', foreground: 'ink', card: 'surface', popover: 'raised', primary: 'green',
    'primary-foreground': 'on-green', 'primary-text': 'sage', 'primary-hover': 'green-hover', 'primary-press': 'green-press',
    secondary: 'hover', muted: 'hover', 'muted-foreground': 'text', quiet: 'quiet', accent: 'selected',
    destructive: 'brick', 'destructive-hover': 'brick-hover', 'destructive-text': 'danger', success: 'sage',
    warning: 'warn', info: 'link', link: 'link', border: 'line', input: 'edge', ring: 'focus',
  };
  for (const [token, name] of Object.entries(pairs)) {
    const value = darkBlock.match(new RegExp(`\\n    --${token}: ([^;]+);`))?.[1];
    assert.ok(value && matte[name], `--${token} and --matte-${name} exist`);
    // One decimal of HSL can round a channel by one step.
    channels(value).forEach((v, i) => assert.ok(Math.abs(v - rgb(matte[name])[i]) <= 1, `--${token} is --matte-${name}`));
  }
});

test('the palette keeps WCAG contrast', () => {
  const text = [
    ...['surface', 'raised', 'hover', 'selected', 'chrome', 'void'].flatMap((bg) => [['ink', bg], ['text', bg], ['quiet', bg], ['link', bg], ['sage', bg]]),
    ['on-green', 'green'], ['on-green', 'green-hover'], ['on-green', 'green-press'],
    ['sage', 'sage-tint'], ['link', 'link-tint'], ['warn', 'warn-tint'], ['danger', 'danger-tint'], ['lilac', 'lilac-tint'],
  ];
  for (const [fg, bg] of text) assert.ok(contrast(matte[fg], matte[bg]) >= 4.5, `${fg} on ${bg}: ${contrast(matte[fg], matte[bg]).toFixed(2)}`);
  // What identifies a control: its fill, its edge, its focus ring.
  for (const bg of ['surface', 'raised', 'chrome']) {
    for (const mark of ['green', 'edge', 'focus']) assert.ok(contrast(matte[mark], matte[bg]) >= 3, `${mark} on ${bg}`);
  }
});

test('page tokens are aliases of the palette, never their own colours', () => {
  const rootRule = read('src/components/landing/landing.module.css').match(/\.root \{([^}]*)\}/)[1];
  const tokens = [...rootRule.matchAll(/--l-[\w-]+:\s*([^;]+);/g)].map((m) => m[1]);
  assert.ok(tokens.length > 15);
  for (const value of tokens) assert.match(value, /^var\(--matte-[\w-]+\)$/);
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
  // The mapping is stable, so a repository keeps its tone; the colours are
  // near-black tiles whose monogram stays readable (MATTE-002).
  assert.equal(repoTone('mermaid-js/mermaid'), 'amber');
  assert.equal(repoTone('tone-row/flowchart-fun'), 'rose');
  assert.deepEqual(Object.keys(TONES), ['violet', 'blue', 'green', 'amber', 'rose']);
  for (const { fill, ink } of Object.values(TONES)) assert.ok(contrast(fill, ink) >= 7);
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

// animate-in and animate-out replace the element's own transform while they
// run. A box centred with translate(-50%, -50%) needs the same offset in the
// animation, or it opens half a screen down and right and slides into place.
test('centred boxes stay centred while they fade in and out', () => {
  const need = ['slide-in-from-left-1/2', 'slide-in-from-top-1/2', 'slide-out-to-left-1/2', 'slide-out-to-top-1/2'];
  let centred = 0;
  const wrong = [];
  for (const file of sources(new URL('src', root).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
    const src = readFileSync(file, 'utf8');
    for (const [classes] of src.matchAll(/(["'`])(?:(?!\1)[^\n])*animate-in(?:(?!\1)[^\n])*\1/g)) {
      if (!/(?<![\w-])(?:translate-x-\[-50%\]|-translate-x-1\/2)/.test(classes)) continue;
      centred += 1;
      const missing = need.filter((n) => !classes.includes(n));
      if (missing.length) wrong.push(`${file}: ${missing.join(' ')}`);
    }
  }
  assert.ok(centred >= 2, 'the dialog and the alert dialog are centred boxes');
  assert.deepEqual(wrong, []);
});
