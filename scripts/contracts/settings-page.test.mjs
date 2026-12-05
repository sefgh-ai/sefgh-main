// SETTINGS-001: the redesigned Settings (owner picks G1 console, F1 rows and
// a plan row, 2026-12-05), part 1: shell, Account, Notifications, Security,
// Sessions.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
const { SETTINGS_SECTIONS, sectionFromParam } = await import('../../src/lib/settings/sections.js');

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('G1 keeps the old ?tab= ids, so old links open the same section', () => {
  assert.deepEqual(SETTINGS_SECTIONS.map((s) => s.id), ['account', 'notifications', 'security', 'sessions', 'personalize', 'data', 'feedback']);
  assert.equal(sectionFromParam('security'), 'security');
  assert.equal(sectionFromParam('DATA'), 'data');
  assert.equal(sectionFromParam(null), 'account');
  assert.equal(sectionFromParam('billing'), 'account');
});

test('/settings renders the console in the Home shell with the Commit fonts', () => {
  const page = read('src/app/settings/page.js');
  assert.match(page, /<Suspense fallback=\{null\}>\s*<SettingsView fontClassName=\{commitFontClassName\} \/>/);
  assert.doesNotMatch(page, /"use client"/);
  const view = read('src/components/settings-page/SettingsView.jsx');
  assert.match(view, /<HomeShell user=\{user\} showSearch=\{false\} title="Settings">/);
  assert.match(view, /router\.push\(`\/settings\?tab=\$\{id\}`, \{ scroll: false \}\)/);
  assert.match(view, /\$\{home\.root\} \$\{consoleStyles\.bridge\}/);
  assert.match(read('src/components/PageWrapper.jsx'), /pathname === "\/settings" \|\|/);
  assert.match(read('src/components/navigation/DynamicIslandNav.jsx'), /pathname === "\/settings" \|\|/);
});

test('R-244: Security signs out for real, this browser or every session', () => {
  const security = read('src/components/settings/SecurityTab.jsx');
  assert.match(security, /await signOut\(\{ scope \}\);/);
  assert.match(security, /onClick=\{\(\) => end\("local"\)\}/);
  assert.match(security, /onClick=\{\(\) => end\("global"\)\}/);
  assert.doesNotMatch(security, /Logged out successfully|Logged out of all devices/);
});

test('R-007 (owner): two-factor stays a "coming soon" control', () => {
  assert.match(read('src/components/settings/SecurityTab.jsx'), /toast\.info\("Two-factor authentication setup coming soon!"\)/);
});

test('R-241 and R-243: a plan row instead of a dead Upgrade, and no made-up status', () => {
  const account = read('src/components/settings/AccountTab.jsx');
  assert.match(account, /<SettingRow title="Plan" text="Free\. SEFGH Pro is not on sale yet\.">/);
  assert.match(account, /<Link href="\/pricing"/);
  assert.doesNotMatch(account, /Upgrade to SEFGH Pro|>\s*Upgrade\s*</);
  assert.match(account, /const verified = Boolean\(user\?\.email_confirmed_at \|\| user\?\.confirmed_at\);/);
  assert.match(account, /\{verified && \(/);
  assert.doesNotMatch(read('src/components/settings/SecurityTab.jsx'), /Security Status|>\s*Good\s*</);
});

test('R-242 is still open: Notifications keeps its in-page behaviour and drops the false tip', () => {
  const notifications = read('src/components/settings/NotificationsTab.jsx');
  assert.match(notifications, /toast\.success\("Notification preference updated"\)/);
  assert.doesNotMatch(notifications, /Search History|💡/);
});
