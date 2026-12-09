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

test('R-242 and R-251 (owner): Notifications and Personalize are kept on this device and say so', () => {
  const notifications = read('src/components/settings/NotificationsTab.jsx');
  const personalize = read('src/components/settings/PersonalizeTab.jsx');
  assert.match(notifications, /useDevicePrefs\(NOTIFICATIONS_KEY, DEFAULTS\)/);
  assert.match(notifications, /export const NOTIFICATIONS_KEY = "sefgh\.settings\.notifications";/);
  assert.match(notifications, /SEFGH does not send notifications by these yet\./);
  assert.doesNotMatch(notifications, /Notification preference updated|Search History|💡/);
  assert.match(personalize, /useDevicePrefs\(PERSONALIZE_KEY, DEFAULTS\)/);
  assert.match(personalize, /SEFGH does not use these yet\./);
  assert.doesNotMatch(personalize, /Preferences saved successfully|Save Preferences/);
});

test('device preferences: defaults on the server, merged saved values in the browser', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  globalThis.window = { dispatchEvent() {}, addEventListener() {}, removeEventListener() {} };
  globalThis.Event = class { constructor(type) { this.type = type; } };
  try {
    const { readPrefs, writePrefs } = await import('../../src/lib/settings/device-prefs.js');
    const defaults = { a: true, b: 'x' };
    assert.equal(readPrefs('k1', defaults), defaults);
    assert.equal(writePrefs('k1', { a: false }), true);
    assert.deepEqual(readPrefs('k1', defaults), { a: false, b: 'x' });
    assert.equal(readPrefs('k1', defaults), readPrefs('k1', defaults), 'stable snapshot for useSyncExternalStore');
    store.set('k2', '{not json');
    assert.equal(readPrefs('k2', defaults), defaults);
  } finally {
    delete globalThis.localStorage;
    delete globalThis.window;
    delete globalThis.Event;
  }
});

test('R-245, R-249, R-250: Data and privacy clears for real, says what it keeps, and drives the real analytics choice', () => {
  const data = read('src/components/settings/DataControlsTab.jsx');
  assert.match(data, /await clearSearchHistory\(user\.id\)/);
  assert.match(data, /SEFGH saves your searches and AI chats to History/);
  assert.match(data, /saveConsent\(v \? "accepted" : "declined"\)/);
  assert.match(data, /const consent = useConsent\(\);/);
  assert.doesNotMatch(data, /toast\.success\("Search history cleared"\);\s*\n\s*};/, 'no success toast without a clear');
});

test('R-246, R-247, R-248 (owner): delete, export and feedback claim nothing until their backends exist', () => {
  const data = read('src/components/settings/DataControlsTab.jsx');
  const feedback = read('src/components/settings/FeedbackTab.jsx');
  assert.doesNotMatch(data, /Account deletion initiated|Check your email within 24 hours/);
  assert.equal((data.match(/Not available yet<\/span>/g) || []).length, 2);
  assert.doesNotMatch(feedback, /Thank you for your feedback|setTimeout/);
  assert.match(feedback, /Coming soon/);
  assert.match(read('docs/plans/settings-backend-gaps.md'), /## 1\. Delete account \(R-246\)[\s\S]*## 2\. Export your data \(R-247\)[\s\S]*## 3\. Feedback \(R-248\)/);
});
