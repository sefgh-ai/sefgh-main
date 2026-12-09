// AUTH-001: the redesigned Login and Signup (the owner's direction of
// 2026-12-07): one seamless page with an animated ASCII field on the left,
// the owner's quote bottom left, and GitHub, then Google, then email.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const page = () => read('src/components/ui/auth-page.jsx');

test('the form keeps the names and callbacks the login and signup pages read', () => {
  const src = page();
  for (const name of ['name="name"', 'name="email"', 'name="password"', 'name="confirmPassword"']) assert.ok(src.includes(name), name);
  assert.match(src, /onClick=\{onGithubAuth\}/);
  assert.match(src, /onClick=\{onGoogleAuth\}/);
  assert.match(src, /formRef\.current\?\.elements\?\.email\?\.value\?\.trim\(\)/);
  assert.match(read('src/app/login/page.js'), /<AuthPage\s+mode="signin"/);
  assert.match(read('src/app/signup/page.js'), /<AuthPage\s+mode="signup"/);
});

test('GitHub comes first, then Google, then email', () => {
  const src = page();
  const gh = src.indexOf('Continue with GitHub');
  const google = src.indexOf('Continue with Google');
  const email = src.indexOf('or with email');
  assert.ok(gh > 0 && gh < google && google < email, `${gh} < ${google} < ${email}`);
});

test('seamless: one surface, the ASCII field masked out before the form, no border between halves', () => {
  const css = read('src/components/auth-page/auth.module.css');
  assert.match(css, /\.backdrop \{[^}]*mask-image: linear-gradient\(90deg/);
  const src = page();
  assert.match(src, /<AsciiField \/>/);
  assert.doesNotMatch(src, /border-r|bg-muted|CommitGraph/);
  // AUTH-002: the owner's pick; it pauses when hidden and holds still with reduced motion.
  const field = read('src/components/auth-page/AsciiField.jsx');
  assert.match(field, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/);
  assert.match(field, /if \(document\.hidden \|\| ms - last < 1000 \/ FPS\) return;/);
  assert.doesNotMatch(field, /Math\.random/);
});

test("R-252: the owner's quote, never the invented one", () => {
  const src = page();
  assert.doesNotMatch(src, /Ali Hassan|This Platform has helped me/);
  assert.match(src, /Finding the right repository used to take hours\. Now it takes one search\./);
  assert.match(src, /author: "Adeel, Developer"/);
  // Both pages pass the same quote, the one the owner gave.
  for (const file of ['src/app/login/page.js', 'src/app/signup/page.js']) {
    assert.match(read(file), /text: "Finding the right repository used to take hours\. Now it takes one search\.",/, file);
  }
});

test('R-253: labels belong to their inputs and the reveal buttons have names', () => {
  const src = page();
  for (const id of ['auth-name', 'auth-email', 'auth-password', 'auth-confirm']) {
    // Once on the <Field> (which renders <label htmlFor={id}>), once on the input.
    assert.equal(src.split(`id="${id}"`).length - 1, 2, id);
  }
  assert.match(src, /<label htmlFor=\{id\}/);
  assert.match(src, /aria-label=\{shown \? `Hide \$\{what\}` : `Show \$\{what\}`\}/);
});

test('no island nav or global footer on the auth pages', () => {
  for (const file of ['src/components/PageWrapper.jsx', 'src/components/navigation/DynamicIslandNav.jsx']) {
    const src = read(file);
    assert.match(src, /pathname === "\/login" \|\|/, file);
    assert.match(src, /pathname === "\/signup" \|\|/, file);
  }
});
