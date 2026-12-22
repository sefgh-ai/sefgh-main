// COMPANY-001: the company pages (About, Careers, For teams, Pricing, Brand,
// Links, Download, Changelog) on the owner's pick C1 Company rail, and the
// bugs it fixes or records (R-217, R-271 to R-277).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  BRAND_COLORS, BRAND_FONTS, BRAND_LOGOS, CHANGELOG, COMPANY_PAGES, INSTALL_STEPS, SOCIAL_LINKS,
} from '../../src/lib/company/company-view.js';
import { faqs as pricingFaqs } from '../../src/lib/company/pricing-faqs.js';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const SLUGS = ['about', 'careers', 'business', 'pricing', 'brand', 'links', 'download', 'versions', 'blog', 'research'];
// What a visitor can see: the page without its comments, which quote the
// old text they replace.
const shown = (path) => read(path).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const page = (slug) => shown(`src/app/${slug}/page.js`);

test('every company page uses the C1 shell and is in the rail', () => {
  assert.deepEqual(COMPANY_PAGES.map((p) => p.href), SLUGS.map((s) => `/${s}`));
  for (const slug of SLUGS) {
    const src = read(`src/app/${slug}/page.js`);
    assert.match(src, /import CompanyPage from "@\/components\/site-page\/CompanyPage"/, slug);
    assert.match(src, /export const metadata/, `${slug} keeps server metadata`);
    assert.doesNotMatch(src, /^["']use client["']/m, `${slug} is a server page`);
    assert.doesNotMatch(src, /AppFooter|SEFGH<span/, `${slug} draws no old header or second footer`);
  }
  const wrapper = read('src/components/PageWrapper.jsx');
  const island = read('src/components/navigation/DynamicIslandNav.jsx');
  for (const slug of SLUGS) {
    assert.match(wrapper, new RegExp(`pathname === "/${slug}"`), `PageWrapper ${slug}`);
    assert.match(island, new RegExp(`pathname === "/${slug}"`), `island ${slug}`);
  }
});

test('R-217, R-271, R-272: no invented figures, roles or offers', () => {
  const about = page('about');
  for (const made of ['50K+', '10M+', '100K+', '99.9%', '10K Users', 'thousands of developers', 'semantic']) {
    assert.ok(!about.includes(made), `about: ${made}`);
  }
  const careers = page('careers');
  assert.match(careers, /no open roles right now/);
  assert.doesNotMatch(careers, /\$\d|salary|Health Insurance|sefgh\.org(?!\/)/i);
  const business = page('business');
  assert.doesNotMatch(business, /SOC 2|70%|account manager|globally distributed|Enterprise plan[^s]|Talk to Sales/i);
  assert.match(business, /no enterprise plans yet/);
});

test('R-273: the changelog comes from the project history', () => {
  const versions = page('versions');
  assert.doesNotMatch(versions, /Genesis|Nova|GPT-4|Q[1-4] 2026|your@email/);
  assert.equal(CHANGELOG[CHANGELOG.length - 1].month, 'September 2026', 'starts with the repository');
  const order = CHANGELOG.map((c) => Date.parse(`1 ${c.month}`));
  assert.deepEqual([...order].sort((a, b) => b - a), order, 'newest first');
  for (const { month, items } of CHANGELOG) {
    assert.match(month, /^(January|February|March|April|May|June|July|August|September|October|November|December) 20\d\d$/);
    assert.ok(items.length > 0, month);
  }
  assert.doesNotMatch(read('src/app/links/page.js'), /versions#/, 'no link to a removed anchor');
});

test('R-274: Pricing keeps the owner\'s plans word for word', () => {
  const plans = read('src/components/company/PricingPlans.jsx');
  for (const words of ['"Perfect for trying out SEFGH-AI"', 'monthly: 19, annual: 15', 'monthly: 49, annual: 39', '"API access (10K requests/mo)"', '"Start Free Trial"']) {
    assert.ok(plans.includes(words), words);
  }
  assert.equal(pricingFaqs.length, 5);
  assert.equal(pricingFaqs[1].a, 'Yes, Pro and Team plans include a 14-day free trial. No credit card required to start.');
  const pricing = page('pricing');
  assert.match(pricing, /30-Day Money-Back Guarantee/);
  assert.match(pricing, /Simple, Transparent Pricing/);
});

test('R-275: Brand shows SEFGH\'s own logos and the matte colours', () => {
  for (const logo of BRAND_LOGOS) {
    assert.ok(existsSync(new URL(`public${logo.file}`, root)), logo.file);
    assert.match(logo.file, /^\/brand\//, 'no third-party marks');
  }
  // MATTE-002: a page token is an alias (--l-bg: var(--matte-chrome)), and
  // globals.css holds the hex. Follow the alias to the published value.
  const tokens = read('src/components/landing/landing.module.css');
  const palette = read('src/app/globals.css');
  for (const c of BRAND_COLORS) {
    const alias = tokens.match(new RegExp(`${c.token}:\\s*var\\((--matte-[\\w-]+)\\);`))?.[1];
    assert.ok(alias, `${c.token} is an alias of the matte palette`);
    assert.match(palette, new RegExp(`${alias}:\\s*${c.hex};`, 'i'), `${c.name} matches ${c.token} (${alias})`);
  }
  const fonts = read('src/lib/fonts/commit.js');
  for (const f of BRAND_FONTS) assert.ok(fonts.includes(f.name), f.name);
  assert.doesNotMatch(page('brand'), /sefgh\.com|Inter|github-mark|hf-logo/);
});

test('R-276: Links points only at real pages', () => {
  const links = page('links');
  assert.doesNotMatch(links, /Terms of Use/);
  assert.match(links, /RSS_LINK/, 'Blog RSS stays (R-051, owner deferred)');
  for (const href of links.matchAll(/\["(\/[^"]*)"/g)) {
    const path = href[1].slice(1);
    assert.ok(existsSync(new URL(`src/app/${path}/page.js`, root)), href[1]);
  }
  assert.deepEqual(SOCIAL_LINKS.map((l) => new URL(l.url).protocol), SOCIAL_LINKS.map(() => 'https:'));
});

test('R-277: Download offers nothing to download, and the site can be installed', () => {
  const download = page('download');
  assert.match(download, /nothing to download/);
  assert.doesNotMatch(download, /href="#"|App Store|Play Store|\.dmg|\.exe/);
  assert.equal(existsSync(new URL('src/components/downloads', root)), false);
  assert.ok(INSTALL_STEPS.length >= 3);
  const manifest = JSON.parse(read('public/manifest.json'));
  assert.equal(manifest.display, 'standalone', 'the install steps rely on the manifest');
  assert.match(read('src/components/ServiceWorkerRegister.jsx'), /register\("\/sw\.js"\)/);
});
