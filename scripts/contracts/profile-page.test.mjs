// PROFILE-001: the redesigned Profile page (owner picks P1, E2, A1, U1, L2).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
const view = await import('../../src/lib/profile/profile-view.js');
const { asciiCell } = await import('../../src/lib/ascii-gradient.js');

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('a profile website links only to http(s)', () => {
  assert.equal(view.websiteHref('samavery.dev'), 'https://samavery.dev/');
  assert.equal(view.websiteHref('https://example.com/a'), 'https://example.com/a');
  assert.equal(view.websiteHref('http://example.com'), 'http://example.com/');
  assert.equal(view.websiteHref('javascript:alert(1)'), null);
  assert.equal(view.websiteHref('data:text/html,hi'), null);
  assert.equal(view.websiteHref('not a site'), null);
  assert.equal(view.websiteHref(''), null);
  assert.equal(view.websiteLabel('https://samavery.dev/'), 'samavery.dev');
});

test('sign-in method, initials and the activity levels', () => {
  assert.equal(view.signInMethod({ app_metadata: { provider: 'github' } }), 'GitHub');
  assert.equal(view.signInMethod({ app_metadata: { provider: 'email' } }), 'Email');
  assert.equal(view.signInMethod({}), null);
  assert.equal(view.profileInitials('Sam Avery', 'x@y.z'), 'SA');
  assert.equal(view.profileInitials('', 'sam.avery@example.com'), 'SA');
  assert.equal(view.activityLevel(0, 10), 0);
  assert.equal(view.activityLevel(2, 10), 1);
  assert.equal(view.activityLevel(10, 10), 4);
  assert.equal(view.activityLevel(3, 0), 0);
});

test('the save bar shows only when an editable field changed', () => {
  const saved = { fullName: 'Sam', bio: 'hi', website: '' };
  assert.equal(view.profileChanged({ ...saved, email: 'a@b.c' }, saved), false);
  assert.equal(view.profileChanged({ ...saved, bio: 'hello' }, saved), true);
  assert.equal(view.profileChanged(saved, null), false);
  const details = read('src/components/profile-page/ProfileDetails.jsx');
  assert.match(details, /\{changed && \(/);
  assert.match(details, /maxLength=\{500\}/);
});

test('the cover band is denser than the page background', () => {
  const page = asciiCell(0.15, 0.2);
  const cover = asciiCell(0.15, 0.2, 1.25);
  assert.ok(page && cover);
  assert.ok(' .·:-=+*#'.indexOf(cover.char) >= ' .·:-=+*#'.indexOf(page.char));
  assert.equal(asciiCell(0.15, 0.2, 1).char, page.char);
});

test('/profile renders the redesign in the app shell, without the old nav', () => {
  const page = read('src/app/profile/page.js');
  assert.match(page, /return <ProfileView fontClassName=\{commitFontClassName\} \/>;/);
  const profileView = read('src/components/profile-page/ProfileView.jsx');
  assert.match(profileView, /<HomeShell user=\{user\} showSearch=\{false\} title="Profile">/);
  assert.match(profileView, /<ProfileCover[\s\S]*<ProfileAccount[\s\S]*<ProfileActivity[\s\S]*<ProfileDetails/);
  assert.match(read('src/components/navigation/DynamicIslandNav.jsx'), /pathname === "\/profile" \|\|/);
  assert.match(read('src/components/PageWrapper.jsx'), /pathname === "\/profile" \|\|/);
  // The cover's website link goes through websiteHref, never the raw value.
  assert.match(read('src/components/profile-page/ProfileCover.jsx'), /const href = websiteHref\(website\);/);
});
