// SUPPORT-001: the support pages (Help, Docs, API reference, FAQ, Status,
// Contact, Feedback, Forum) on the owner's pick P1 Support rail, and the bugs
// it fixes (R-216, R-248 for these pages, R-266 to R-270).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  CHECK_LABELS, HELP_TILES, SUPPORT_LEGAL, SUPPORT_PAGES, checkState, checkedAt, faqItems,
} from '../../src/lib/support/support-view.js';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const SLUGS = ['help', 'docs', 'api-reference', 'faq', 'status', 'contact', 'feedback', 'forum'];
const page = (slug) => read(`src/app/${slug}/page.js`);
// What a visitor can see: the page without its comments, which may quote the
// old text they replace.
const shown = (slug) => page(slug).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('every support page uses the P1 shell and is in the rail', () => {
  assert.deepEqual(SUPPORT_PAGES.map((p) => p.href), SLUGS.map((s) => `/${s}`));
  assert.deepEqual(SUPPORT_LEGAL.map((p) => p.href), ['/privacy', '/terms']);
  for (const slug of SLUGS) {
    const src = page(slug);
    assert.match(src, /import SupportPage from "@\/components\/site-page\/SupportPage"/, slug);
    assert.match(src, /export const metadata/, `${slug} keeps server metadata`);
    assert.doesNotMatch(src, /^["']use client["']/m, `${slug} stays a server page`);
    assert.doesNotMatch(src, /AppFooter/, `${slug} draws no second footer`);
  }
  // Help is the hub: a tile for every other support page except Feedback,
  // which Contact covers.
  assert.deepEqual(HELP_TILES.map((t) => t.href), ['/docs', '/api-reference', '/faq', '/status', '/contact', '/forum']);
});

test('R-266: the support pages draw only their own nav and footer', () => {
  const wrapper = read('src/components/PageWrapper.jsx');
  const island = read('src/components/navigation/DynamicIslandNav.jsx');
  for (const slug of SLUGS) {
    assert.match(wrapper, new RegExp(`pathname === "/${slug}"`), `PageWrapper ${slug}`);
    assert.match(island, new RegExp(`pathname === "/${slug}"`), `island ${slug}`);
  }
});

test('R-216: /status shows only what it checks', () => {
  const src = shown('status');
  assert.match(src, /export const dynamic = "force-dynamic"/);
  assert.match(src, /\/healthz/);
  assert.match(src, /cache: "no-store"/);
  assert.match(src, /AbortSignal\.timeout\(/);
  for (const made of ['99.', 'Median latency', 'Requests past 24h', 'Vector Indexing', 'Realtime Search API', 'Updated every 5 minutes']) {
    assert.doesNotMatch(src, new RegExp(made.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), made);
  }
  assert.equal(checkState({ configured: false }), 'unknown');
  assert.equal(checkState({ ok: true }), 'up');
  assert.equal(checkState({ ok: false }), 'down');
  assert.equal(checkState({ ok: true, error: new Error('timeout') }), 'down');
  assert.deepEqual(Object.keys(CHECK_LABELS).sort(), ['down', 'unknown', 'up']);
  assert.equal(checkedAt('2026-12-08T12:00:00Z'), '8 Dec 2026, 5:30 pm IST');
  assert.equal(checkedAt('nope'), null);
});

test('R-248 and R-270: Contact and Feedback fake nothing', () => {
  for (const slug of ['contact', 'feedback']) {
    const src = shown(slug);
    assert.doesNotMatch(src, /setTimeout|<form|toast\.success|onSubmit/, `${slug} has no pretend send`);
    assert.match(src, /cannot be sent from the site yet/, `${slug} says so`);
    assert.doesNotMatch(src, /sefgh\.org(?!\/)/, `${slug} shows no address on the discontinued domain`);
  }
  assert.doesNotMatch(shown('contact'), /24-48 hours|9:00 AM|Monday - Friday/);
});

test('R-267: the FAQ says only what the code does', () => {
  const all = (keysAvailable) => faqItems({ keysAvailable }).map((i) => `${i.q} ${i.a}`).join('\n');
  for (const text of [all(false), all(true), shown('faq'), shown('contact')]) {
    assert.doesNotMatch(text, /100 searches|Upgrade to Pro|OpenAI|unlimited searches/i);
  }
  assert.match(all(false), /not available yet/);
  assert.match(all(true), /open the playground and create a personal key/);
  assert.match(page('faq'), /NEXT_PUBLIC_SEFGH_KEYS_V1 === "1"/, 'same switch as the API reference');
  assert.equal(new Set(faqItems().map((i) => i.q)).size, faqItems().length, 'unique questions');
});

test('R-268 and R-269: no builder notes, no links to missing sections', () => {
  for (const slug of SLUGS) {
    assert.doesNotMatch(shown(slug), /Replace (with|or extend|this stub)|Placeholder for embed|link out when live/i, slug);
  }
  const docs = shown('docs');
  assert.doesNotMatch(docs, /#overview|#quickstart|#embeddings|api-reference#|Updated for 2026 release/);
  for (const href of docs.matchAll(/href="([^"]+)"/g)) {
    assert.match(href[1], /^\/(faq|search|chat|trending|starred|history|api-reference|playground)$/, href[1]);
  }
});
