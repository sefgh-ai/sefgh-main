// PLAYGROUND-001: the redesigned API Playground (owner picks L1 console,
// T1 split request tester, 2026-12-05).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
const { SECTIONS, V1_SECTIONS, sectionFromHash } = await import('../../src/lib/playground/sections.js');

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('L1 lists the five tools in console order; V1 keeps one section', () => {
  assert.deepEqual(SECTIONS.map((s) => s.id), ['keys', 'test', 'usage', 'monitoring', 'limits']);
  assert.deepEqual(V1_SECTIONS.map((s) => s.id), ['keys']);
  for (const s of [...SECTIONS, ...V1_SECTIONS]) assert.ok(s.label && s.title && s.blurb, s.id);
});

test('the URL hash opens a section; anything else opens the first', () => {
  assert.equal(sectionFromHash('#usage'), 'usage');
  assert.equal(sectionFromHash('#MONITORING'), 'monitoring');
  assert.equal(sectionFromHash(''), 'keys');
  assert.equal(sectionFromHash('#nope'), 'keys');
  assert.equal(sectionFromHash('#usage', V1_SECTIONS), 'keys');
});

test('/playground renders the redesign in the Home shell with the Commit fonts', () => {
  const page = read('src/app/playground/page.js');
  assert.match(page, /<PlaygroundView fontClassName=\{commitFontClassName\} \/>/);
  assert.doesNotMatch(page, /"use client"/);
  const view = read('src/components/playground-page/PlaygroundView.jsx');
  assert.match(view, /<HomeShell user=\{user\} showSearch=\{false\} title="Playground">/);
  // The V1 keys flow stays behind the exact build switch the old page read.
  assert.match(view, /process\.env\.NEXT_PUBLIC_SEFGH_KEYS_V1 === "1"/);
  for (const name of ['ApiKeysTab', 'TestingTab', 'UsageTab', 'MonitoringTab', 'LimitsTab', 'V1Playground']) {
    assert.match(view, new RegExp(`import ${name} from "@/components/playground/${name}"`), name);
  }
});

// "H S% L%" to #rrggbb, for comparing shadcn channels with the palette's hex.
function hslToHex(channels) {
  const [h, s, l] = channels.split(/\s+/).map(parseFloat);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const part = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [part(0), part(8), part(4)];
}

test('the Playground\'s shadcn colours equal its page tokens, with no bridge', () => {
  // MATTE-002: .dark in globals.css holds the page palette, so the Playground
  // needs only the `dark` class. Each shadcn colour is within one step of 255
  // of the page token it sits beside.
  const css = read('src/app/globals.css');
  const dark = css.match(/\n {2}\.dark \{([\s\S]*?)\n {2}\}/)[1];
  const page = read('src/components/landing/landing.module.css');
  for (const [shadcn, token] of [['card', 'surface'], ['background', 'bg'], ['primary', 'accent'], ['border', 'line'], ['foreground', 'ink'], ['muted-foreground', 'muted'], ['ring', 'focus']]) {
    const matte = page.match(new RegExp(`--l-${token}: var\\((--matte-[\\w-]+)\\);`))[1];
    const hex = css.match(new RegExp(`${matte}: #([0-9a-f]{6});`, 'i'))[1];
    const want = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const got = hslToHex(dark.match(new RegExp(`--${shadcn}: ([^;]+);`))[1]);
    got.forEach((value, i) => assert.ok(Math.abs(value - want[i]) <= 1, `--${shadcn} ${got} is --l-${token} ${want}`));
  }
  const view = read('src/components/playground-page/PlaygroundView.jsx');
  assert.match(view, /className=\{`dark [^`]*\$\{home\.root\}/);
  assert.doesNotMatch(read('src/components/playground-page/playground.module.css'), /--(?:card|primary|border):/);
});

test('the section components keep their data code and lose stock palette colours', () => {
  const testing = read('src/components/playground/TestingTab.jsx');
  assert.match(testing, /\.from\('api_keys'\)/);
  assert.match(testing, /\.from\('api_logs'\)\.insert\(/);
  for (const file of ['ApiKeysTab', 'LimitsTab', 'MonitoringTab', 'TestingTab', 'UsageTab']) {
    const src = read(`src/components/playground/${file}.jsx`);
    assert.doesNotMatch(src, /\b(?:text|bg|border)-(?:green|red|yellow|blue|purple|gray)-\d{3}\b/, file);
    assert.doesNotMatch(src, /#0088FE|#8884d8|#82ca9d/i, file);
  }
});

test('T1: request line on top, request and response side by side', () => {
  const testing = read('src/components/playground/TestingTab.jsx');
  assert.match(testing, /<div className="grid items-start gap-4 lg:grid-cols-2">/);
  assert.match(testing, /aria-label="Request URL"/);
  assert.match(testing, /Send a request to see the response here\./);
});

test('R-237: invalid headers JSON no longer throws while rendering the JavaScript snippet', () => {
  const testing = read('src/components/playground/TestingTab.jsx');
  const js = testing.slice(testing.indexOf('const generateJavaScriptCode'), testing.indexOf('const generatePythonCode'));
  assert.match(js, /try \{\s*const parsedHeaders = JSON\.parse\(headers\);/);
});

test('R-238: Monitoring shows no made-up uptime before there are requests', () => {
  const src = read('src/components/playground/MonitoringTab.jsx');
  assert.doesNotMatch(src, /uptime: 99\.9/);
  assert.match(src, /healthMetrics\.uptime === null \? "—"/);
});

test('R-239: the top bar bell has an accessible name', () => {
  assert.match(read('src/components/NotificationBell.jsx'), /aria-label=\{unreadCount > 0 \? `Notifications, \$\{unreadCount\} unread` : "Notifications"\}/);
});

test('the island nav stays off the redesigned Playground', () => {
  assert.match(read('src/components/navigation/DynamicIslandNav.jsx'), /pathname === "\/playground" \|\|/);
});
