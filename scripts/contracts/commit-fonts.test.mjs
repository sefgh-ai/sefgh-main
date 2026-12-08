// FONTS-001 (R-255): the Commit fonts are self-hosted. Google Fonts began
// answering some Vercel build machines with "/l/font?kit=…&skey=…" links that
// Next 16.1.1's Turbopack cannot resolve ("next/font/google queries have
// exactly one entry"), which failed every uncached build. These checks keep
// the build off Google and make sure every file the loader names is a real font.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const loader = join(root, 'src/lib/fonts/commit.js');

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(jsx?|tsx?|mjs)$/.test(name) ? [path] : [];
  });
}

test('no source file loads fonts from Google at build time', () => {
  const offenders = sourceFiles(join(root, 'src')).filter((file) =>
    /from\s+["']next\/font\/google["']/.test(readFileSync(file, 'utf8')),
  );
  assert.deepEqual(offenders, []);
});

test('every font the Commit loader names exists and is WOFF2', () => {
  const src = readFileSync(loader, 'utf8');
  assert.match(src, /from "next\/font\/local"/);
  const paths = [...src.matchAll(/path: "([^"]+\.woff2)"/g)].map((m) => m[1]);
  assert.equal(paths.length, 6, 'Space Mono 400/700, IBM Plex Sans variable, IBM Plex Mono 400/500/600');
  for (const path of paths) {
    const bytes = readFileSync(resolve(dirname(loader), path));
    assert.equal(bytes.subarray(0, 4).toString('latin1'), 'wOF2', path);
  }
  // The CSS variables the redesigned pages read stay the same.
  for (const name of ['--font-landing-display', '--font-landing-body', '--font-landing-mono']) {
    assert.ok(src.includes(`variable: "${name}"`), name);
  }
});
