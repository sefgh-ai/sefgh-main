// A CSS module never complains about a class it does not have: `styles.chip`
// is just undefined, lint and the build pass, and the element loses its style.
// MATTE-002 hit this when Settings used a class the Playground had dropped.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (file) => readFileSync(file, 'utf8');

function classesIn(file) {
  const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, '');
  return new Set([...css.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]));
}

test('every CSS-module class a component names exists in that module', () => {
  const missing = [];
  let checked = 0;
  for (const name of globSync('src/**/*.{js,jsx}', { cwd: root })) {
    const file = join(root, name);
    const src = read(file);
    for (const [, local, from] of src.matchAll(/import\s+(\w+)\s+from\s+["']([^"']+\.module\.css)["']/g)) {
      const css = from.startsWith('@/') ? join(root, 'src', from.slice(2)) : join(dirname(file), from);
      const known = classesIn(css);
      const code = src.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$|^import .*$/gm, '');
      for (const [, used] of code.matchAll(new RegExp(`(?<![\\w.])${local}\\.([A-Za-z_]\\w*)`, 'g'))) {
        checked += 1;
        if (!known.has(used)) missing.push(`${relative(root, file)}: ${local}.${used} (${from})`);
      }
    }
  }
  assert.ok(checked > 200, `only ${checked} references found; the pattern no longer matches the source`);
  assert.deepEqual([...new Set(missing)], []);
});
