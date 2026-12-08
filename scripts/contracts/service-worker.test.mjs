// R-254 (AUTH-002): the service worker must never serve stale development
// chunks, and development registers no worker.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('sw.js: a new cache version, no caching on a local development host', () => {
  const sw = read('public/sw.js');
  assert.match(sw, /const CACHE_VERSION = "sefgh-static-v4";/);
  assert.match(sw, /const IS_LOCAL_DEV = \["localhost", "127\.0\.0\.1", "\[::1\]"\]\.includes\(self\.location\.hostname\);/);
  assert.match(sw, /if \(IS_LOCAL_DEV \|\| !isCacheableAsset\(url\)\) return;/);
  assert.match(sw, /\.filter\(\(n\) => IS_LOCAL_DEV \|\| n !== CACHE_VERSION\)/);
});

test('development registers no worker and removes an old one with its caches', () => {
  const reg = read('src/components/ServiceWorkerRegister.jsx');
  assert.match(reg, /if \(process\.env\.NODE_ENV !== "production"\) \{/);
  assert.match(reg, /registrations\.map\(\(r\) => r\.unregister\(\)\)/);
  assert.match(reg, /n\.startsWith\("sefgh-"\)/);
});
