// CONTENT-001: the content pages on the owner's pick K2 Fold in. /news opens
// the Changelog, Blog and Research join the Company rail, the sitemap
// preview is gone and /sitemap.xml is generated (R-278 to R-281).
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { COMPANY_PAGES } from '../../src/lib/company/company-view.js';
import { CONTACT_EMAIL, PUBLIC_PAGES, SITE_URL, sitemapEntries } from '../../src/lib/site/public-pages.js';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const exists = (path) => existsSync(new URL(path, root));
const shown = (path) => read(path).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('R-280: /news opens the Changelog, and nothing links to /news', () => {
  assert.equal(exists('src/app/news'), false);
  assert.equal(exists('src/data/releaseNotes.js'), false);
  assert.match(read('next.config.mjs'), /source: '\/news', destination: '\/versions', permanent: true/);
  for (const file of ['src/components/Footer.jsx']) {
    assert.doesNotMatch(read(file), /href="\/news"|Release Notes/, file);
  }
});

test('R-278, R-279: Blog and Research are honest and in the Company rail', () => {
  const rail = COMPANY_PAGES.map((p) => p.href);
  assert.ok(rail.includes('/blog') && rail.includes('/research'));
  const blog = shown('src/app/blog/page.js');
  assert.match(blog, /No posts yet/);
  assert.doesNotMatch(blog, /Read more|CMS|2026/);
  const research = shown('src/app/research/page.js');
  assert.match(research, /no research to publish yet/);
  assert.doesNotMatch(research, /openai\.com|OpenAI/);
  assert.equal(exists('src/data/researchHighlights.js'), false);
});

test('R-281: /sitemap.xml is generated from pages that exist', () => {
  assert.equal(exists('public/sitemap.xml'), false, 'no hand-written sitemap beside the generated one');
  assert.equal(exists('src/app/sitemap-preview'), false);
  assert.doesNotMatch(read('src/components/Footer.jsx'), /sitemap-preview/);
  assert.match(read('src/app/sitemap.js'), /sitemapEntries/);
  for (const path of PUBLIC_PAGES) {
    const page = path === '/' ? 'src/app/page.js' : `src/app${path}/page.js`;
    assert.ok(exists(page), `${path} has a page`);
  }
  for (const must of ['/', '/pricing', '/privacy', '/terms', '/status', '/versions', '/blog']) {
    assert.ok(PUBLIC_PAGES.includes(must), must);
  }
  for (const never of ['/login', '/signup', '/submissions', '/settings', '/history', '/playground', '/news', '/sitemap-preview']) {
    assert.ok(!PUBLIC_PAGES.includes(never), never);
  }
  const urls = sitemapEntries().map((e) => e.url);
  assert.equal(new Set(urls).size, urls.length, 'no duplicates');
  assert.equal(urls[0], SITE_URL);
  assert.ok(urls.every((u) => u.startsWith(`${SITE_URL}`) && !u.endsWith('/')));
  assert.ok(read('public/robots.txt').includes(`Sitemap: ${SITE_URL}/sitemap.xml`), 'robots.txt names the sitemap at SITE_URL');
});

// SITE-URL-001 / R-291: the site's address is set once, in SITE_URL (used by
// app/layout.js for metadataBase). sefgh.org does not resolve, so no page,
// static file or structured-data block may name it as a web address, and
// page canonicals stay relative so they follow metadataBase.
test('R-291: the site address comes only from SITE_URL', () => {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(new URL(dir, root))) {
      const path = `${dir}/${name}`;
      if (statSync(new URL(path, root)).isDirectory()) walk(path);
      else if (/\.(m?jsx?|txt|xml|json)$/.test(name)) files.push(path);
    }
  };
  walk('src'); walk('public');
  const offenders = files.filter((path) => /https?:\/\/(www\.)?sefgh\.org/.test(shown(path)));
  assert.deepEqual(offenders, [], 'no hard-coded https://sefgh.org');
  const absolute = files.filter((path) => path.startsWith('src/app/') && /canonical:\s*["'`]https?:/.test(read(path)));
  assert.deepEqual(absolute, [], 'canonicals are relative to metadataBase');
  assert.match(read('src/app/layout.js'), /metadataBase: new URL\(SITE_URL\)/);
  assert.ok(read('public/llms.txt').includes(SITE_URL));
});

// CONTACT-001 / R-291: sefgh.org cannot receive mail. Every contact address
// on the site comes from CONTACT_EMAIL, and no page names sefgh.org at all.
test('R-291: contact addresses come only from CONTACT_EMAIL', () => {
  assert.match(CONTACT_EMAIL, /^[^@\s]+@[^@\s]+\.[a-z]+$/);
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(new URL(dir, root))) {
      const path = `${dir}/${name}`;
      if (statSync(new URL(path, root)).isDirectory()) walk(path);
      else if (/\.(m?jsx?|txt|xml|json)$/.test(name)) files.push(path);
    }
  };
  walk('src'); walk('public');
  assert.deepEqual(files.filter((path) => /sefgh\.org/.test(shown(path))), [], 'no page names sefgh.org');
  for (const slug of ['privacy', 'terms', 'cookie-policy', 'accessibility', 'code-of-conduct']) {
    const src = read(`src/app/${slug}/page.js`);
    assert.match(src, /import \{ CONTACT_EMAIL \} from "@\/lib\/site\/public-pages"/, slug);
    assert.match(src, /href=\{`mailto:\$\{CONTACT_EMAIL\}`\}/, slug);
  }
});
