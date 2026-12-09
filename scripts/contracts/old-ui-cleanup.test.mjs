// OLD-UI-001: the redesign's clean-up removed the old UI that no page used.
// These checks keep it that way: every component is reached from a page,
// a route or the proxy, and the few unreached modules outside components
// are the ones recorded for the owner (R-287).
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const src = join(root, 'src');
const rel = (f) => relative(root, f).split(sep).join('/');
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const EXT = ['', '.js', '.jsx', '.mjs', '.ts', '.tsx', '/index.js', '/index.jsx', '/index.ts'];
const IMPORT = /(?:import|export)\s[^'"]*?from\s*["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|^\s*import\s+["']([^"']+)["']|require\(\s*["']([^"']+)["']\s*\)/gm;

function target(from, spec) {
  let base;
  if (spec.startsWith('@/')) base = join(src, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  for (const e of EXT) if (existsSync(base + e) && statSync(base + e).isFile()) return base + e;
  return null;
}

/** Source files under src/ that no page, route handler or the proxy imports, directly or not. */
function unreached() {
  const all = walk(src).filter((f) => /\.(js|jsx|mjs|ts|tsx|css)$/.test(f));
  const entry = (f) => rel(f).startsWith('src/app/') || /^src\/(proxy|middleware|instrumentation[^/]*)\.(js|mjs|ts)$/.test(rel(f));
  const seen = new Set();
  const stack = all.filter(entry);
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    const re = f.endsWith('.css') ? /@import\s+["']([^"']+)["']/g : IMPORT;
    for (const m of readFileSync(f, 'utf8').matchAll(re)) {
      const t = target(f, m[1] || m[2] || m[3] || m[4]);
      if (t) stack.push(t);
    }
  }
  return all.filter((f) => !seen.has(f)).map(rel).sort();
}

test('every component is used by a page (no old UI left behind)', () => {
  const left = unreached().filter((f) => f.startsWith('src/components/'));
  assert.deepEqual(left, [], 'remove a component nothing uses, or use it');
});

test('the only unreached modules are the ones recorded for the owner (R-287)', () => {
  assert.deepEqual(unreached(), [
    'src/lib/notifications.js',
    'src/lib/supabase/mcp.js',
    'src/lib/trending.js',
    'src/lib/utils/index.js',
  ]);
});

test('the old shells and their pieces are gone', () => {
  for (const path of [
    'src/components/AnimatedNavbar.jsx',
    'src/components/Header.jsx',
    'src/components/SubmitProjectDialog.jsx',
    'src/components/search/SearchNavbar.jsx',
    'src/components/search/SearchSidebar.jsx',
    'src/components/ui/app-footer.jsx',
    'src/components/ui/sidebar.jsx',
    'src/components/3d',
    'src/components/usage-contributions/UsageContributionsCard.jsx',
  ]) {
    assert.equal(existsSync(join(root, path)), false, path);
  }
});

// OLD-UI-002: the packages and global CSS the old UI needed went too.
const SKIP = new Set(['node_modules', 'docs', 'backend', 'contracts', 'public', 'supabase']);
const appFiles = (d = root) => readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  if (e.isDirectory()) return e.name.startsWith('.') || (d === root && SKIP.has(e.name)) ? [] : appFiles(join(d, e.name));
  return /\.(js|jsx|mjs|cjs|ts|tsx|css)$/.test(e.name) ? [join(d, e.name)] : [];
});
const TRACKED = () => appFiles();

test('every npm package is used by the app, its config or its scripts', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  // Loaded by tools, never imported by name (autoprefixer is a key in postcss.config.mjs).
  const TOOLING = new Set(['babel-plugin-react-compiler', 'baseline-browser-mapping', 'postcss', 'eslint', 'autoprefixer']);
  const text = TRACKED().map((f) => readFileSync(f, 'utf8')).join('\n');
  const unused = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)]
    .filter((name) => !TOOLING.has(name))
    .filter((name) => !new RegExp(`["'\`]${name.replace(/[/.]/g, '\\$&')}(/[^"'\`]*)?["'\`]`).test(text));
  assert.deepEqual(unused, [], 'remove a package nothing uses');
});

test('every class globals.css defines is used somewhere in src', () => {
  const css = readFileSync(join(src, 'app/globals.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const classes = [...new Set([...css.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map((m) => m[1]))];
  const used = walk(src).filter((f) => !f.endsWith('globals.css') && /\.(js|jsx|mjs|css)$/.test(f))
    .map((f) => readFileSync(f, 'utf8')).join('\n');
  const unused = classes.filter((c) => !new RegExp(`(^|[^\\w-])${c}(?![\\w-])`).test(used));
  assert.deepEqual(unused, [], 'remove a global class nothing uses');
});

test('R-060, R-222: the redesigned Trending links repositories and developers to real pages', () => {
  // The old TrendingRepositoryCard (Star button, R-060) and
  // TrendingDeveloperCard (/user/ links, R-222) went in OLD-UI-001.
  const view = readFileSync(join(src, 'components/trending-page/TrendingView.jsx'), 'utf8');
  assert.doesNotMatch(view, /["'`]\/user\//, 'no /user/ route exists');
  assert.match(view, /href=\{`\/repo\/\$\{r\.author\}\/\$\{r\.name\}`\}/, 'repositories open their SEFGH page, where they can be starred');
  assert.match(view, /const repoPath = popularRepositoryPath\(d\);/, 'a placeholder repository gets no link');
  assert.match(view, /const profile = d\.username \? `https:\/\/github\.com\/\$\{d\.username\}` : null;/);
});
