// SHARED-001: the redesigned shared-chat page (/s/[token]) on the owner's
// picks V1 Reader and S2 one Share button, and the bugs it fixes
// (R-257 to R-261, docs/bug-register.md).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  copyLink, shareDetails, shareLoadState, shareMessages, shareOnward, shareTitle, turnLabel,
} from '../../src/lib/shared-chat/shared-chat-view.js';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const view = () => read('src/components/shared-chat/SharedChatView.jsx');

test('R-258: each answer of GET /api/share/[token] has its own state', () => {
  assert.equal(shareLoadState(200), 'ready');
  assert.equal(shareLoadState(404), 'missing');
  assert.equal(shareLoadState(403), 'private');
  for (const status of [503, 500, 0]) assert.equal(shareLoadState(status), 'error', String(status));
  const src = view();
  assert.doesNotMatch(src, /router\.replace\(['"]\/['"]\)/, 'no redirect home on failure');
  assert.match(src, /onClick=\{load\}/, 'Retry loads again');
});

test("R-259: the turns are Question and Scout, never You or AI", () => {
  assert.equal(turnLabel('user'), 'Question');
  assert.equal(turnLabel('assistant'), 'Scout');
  assert.doesNotMatch(view(), /'You'|"You"|'AI'|"AI"/);
});

test('the snapshot, title and details', () => {
  const share = {
    title: '  ',
    shared_at: '2026-12-07T09:30:00Z',
    snapshot: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a' }, { role: 'system', content: 'x' }, null, { role: 'user' }],
  };
  assert.equal(shareMessages(share).length, 2);
  assert.equal(shareMessages({ snapshot: {} }).length, 0);
  assert.equal(shareTitle(share), 'Shared conversation');
  assert.equal(shareTitle({ title: 'Go queues' }), 'Go queues');
  assert.equal(shareDetails(share), '2 messages · 7 Dec 2026');
  assert.equal(shareDetails({ snapshot: [{ role: 'user', content: 'q' }], shared_at: 'not a date' }), '1 message');
});

test('S2 and R-260: Share uses the share sheet, else copies; failures are reported', async () => {
  const shared = [];
  assert.equal(await shareOnward({ url: 'u', title: 't' }, { share: async (d) => shared.push(d) }), 'shared');
  assert.equal(shared[0].url, 'u');
  const abort = Object.assign(new Error('closed'), { name: 'AbortError' });
  assert.equal(await shareOnward({ url: 'u', title: 't' }, { share: async () => { throw abort; } }), 'cancelled');
  const copied = [];
  assert.equal(await shareOnward({ url: 'u', title: 't' }, { clipboard: { writeText: async (v) => copied.push(v) } }), 'copied');
  assert.deepEqual(copied, ['u']);
  const refused = { clipboard: { writeText: async () => { throw new Error('denied'); } } };
  assert.equal(await shareOnward({ url: 'u', title: 't' }, refused), 'failed');
  assert.equal(await copyLink('u', refused), false);
  assert.equal(await copyLink('u', {}), false);
  // S2: no per-network buttons.
  assert.doesNotMatch(view(), /twitter\.com|linkedin\.com|facebook\.com/);
});

test('R-257: Continue opens the copy in Chat, and Chat opens ?c=', () => {
  assert.match(view(), /\/chat\?c=\$\{encodeURIComponent\(json\.conversationId\)\}/);
  const chat = read('src/components/chat-page/ChatView.jsx');
  assert.match(chat, /new URLSearchParams\(window\.location\.search\)\.get\("c"\)/);
  assert.match(chat, /loadConversation\(id\)/);
});

test('R-261: no garbled sharing note or impossible Private badge', () => {
  const src = view();
  assert.doesNotMatch(src, /opens in a new window/);
  assert.doesNotMatch(src, /is_public \?/);
});

test('no island nav or global footer on shared chats', () => {
  assert.match(read('src/components/PageWrapper.jsx'), /pathname\?\.startsWith\("\/s\/"\)/);
  assert.match(read('src/components/navigation/DynamicIslandNav.jsx'), /pathname\.startsWith\("\/s\/"\)/);
});
