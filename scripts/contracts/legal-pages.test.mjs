// LEGAL-001: the legal pages (Privacy, Terms, Cookie Policy, Accessibility,
// Code of Conduct) on the owner's pick D1 Contents rail, the one Terms page
// (R-263) and the Code of Conduct's single footer (R-265).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { LEGAL_PAGES, legalDate, legalDetails, sectionId, sectionIds } from '../../src/lib/legal/legal-view.js';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const exists = (path) => {
  try {
    statSync(new URL(`../../${path}`, import.meta.url));
    return true;
  } catch {
    return false;
  }
};
const SLUGS = ['privacy', 'terms', 'cookie-policy', 'accessibility', 'code-of-conduct'];

test('section anchors', () => {
  assert.equal(sectionId("Children's Privacy"), 'childrens-privacy');
  assert.equal(sectionId('GDPR Compliance (EU Users)'), 'gdpr-compliance-eu-users');
  assert.equal(sectionId('Terms & Conditions'), 'terms-and-conditions');
  assert.equal(sectionId('1. Agreement to Terms'), '1-agreement-to-terms');
  assert.equal(sectionId('  —  '), 'section');
  assert.deepEqual(sectionIds(['Contact', 'Contact', 'Other', 'Contact']), ['contact', 'contact-2', 'other', 'contact-3']);
});

test('dates in Indian English', () => {
  assert.equal(legalDate('2026-01-08'), '8 Jan 2026');
  assert.equal(legalDate(''), null);
  assert.equal(legalDate('not a date'), null);
  assert.equal(legalDetails({ effective: '2026-01-08', updated: '2026-01-08' }), 'Legal · Effective 8 Jan 2026 · Updated 8 Jan 2026');
  assert.equal(legalDetails({ updated: '2026-01-08' }), 'Legal · Updated 8 Jan 2026');
  assert.equal(legalDetails(), 'Legal');
});

test('every legal page uses the D1 shell and is listed in the rail', () => {
  assert.deepEqual(LEGAL_PAGES.map((p) => p.href), SLUGS.map((s) => `/${s}`));
  for (const slug of SLUGS) {
    const src = read(`src/app/${slug}/page.js`);
    assert.match(src, /import LegalDocument from "@\/components\/legal-page\/LegalDocument"/, slug);
    assert.match(src, /export const metadata/, `${slug} keeps server metadata`);
    assert.doesNotMatch(src, /^"use client"/m, `${slug} stays a server page`);
  }
});

// Only the layout changed: the policy text is pinned. A real policy change
// updates the fingerprint here on purpose, in the same commit. CONTACT-001
// (owner, 2026-12-10): contact addresses come from CONTACT_EMAIL, and the
// Terms name sefgh-main.vercel.app (R-291).
test('the policy text is unchanged', () => {
  const pinned = {
    privacy: '46875d74b5387f69',
    terms: '72143703c32dda96',
    'cookie-policy': '6efede66092d59f1',
    accessibility: '518ab1b9cb345841',
    'code-of-conduct': 'eb7b7ca74bcdcba7',
  };
  for (const slug of SLUGS) {
    const body = read(`src/app/${slug}/page.js`).match(/<LegalDocument[^>]*>([\s\S]*)<\/LegalDocument>/)?.[1] ?? '';
    const hash = createHash('sha256').update(body.replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 16);
    assert.equal(hash, pinned[slug], slug);
  }
});

test('R-263: /terms is the one Terms page', () => {
  assert.equal(exists('src/app/terms-of-use/page.js'), false);
  assert.match(read('next.config.mjs'), /source:\s*'\/terms-of-use',\s*destination:\s*'\/terms',\s*permanent:\s*true/);
  const walk = (dir) =>
    readdirSync(new URL(`../../${dir}`, import.meta.url), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(jsx?|mjs)$/.test(e.name) ? [`${dir}/${e.name}`] : [],
    );
  const offenders = walk('src').filter((f) => read(f).includes('/terms-of-use'));
  assert.deepEqual(offenders, []);
});

test('R-265 and the island nav: the legal pages draw only their own nav and footer', () => {
  const wrapper = read('src/components/PageWrapper.jsx');
  assert.match(wrapper, /pathname === "\/code-of-conduct"/);
  const island = read('src/components/navigation/DynamicIslandNav.jsx');
  for (const slug of SLUGS) assert.match(island, new RegExp(`pathname === "/${slug}"`), slug);
  assert.match(read('src/components/legal-page/LegalDocument.jsx'), /<SitePage /, 'the legal pages use the shared shell (SUPPORT-001)');
  const shell = read('src/components/site-page/SitePage.jsx');
  assert.match(shell, /<LandingNav \/>/);
  assert.match(shell, /<LandingFooter \/>/);
  assert.match(shell, /sections\.length > 1/, 'one-section pages show no contents list');
});
