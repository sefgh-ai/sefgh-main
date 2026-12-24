// CHAT-001: the redesigned AI Chat page (owner picks C1, W1, M2, R2, I2, S1).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
const { groupConversations, conversationTitle, repoRows } = await import('../../src/lib/chat/chat-view.js');

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('Recents are grouped Pinned, Today, Previous 7 days, Older, and filtered by search', () => {
  const now = new Date('2026-12-04T15:00:00').getTime();
  const at = (d) => new Date(d).toISOString();
  const list = [
    { id: 1, title: 'Rust web frameworks', is_pinned: true, last_message_at: at('2026-10-01') },
    { id: 2, title: 'Local LLM runner', last_message_at: at('2026-12-04T09:00:00') },
    { id: 3, title: 'Axum router', last_message_at: at('2026-12-01T09:00:00') },
    { id: 4, title: 'Vector DBs', last_message_at: at('2026-09-01') },
  ];
  assert.deepEqual(groupConversations(list, '', now).map((g) => [g.label, g.items.map((c) => c.id)]), [
    ['Pinned', [1]],
    ['Today', [2]],
    ['Previous 7 days', [3]],
    ['Older', [4]],
  ]);
  assert.deepEqual(groupConversations(list, 'RUST', now).map((g) => g.label), ['Pinned']);
  assert.deepEqual(groupConversations(null, '', now), []);
});

test('titles and repo rows', () => {
  assert.equal(conversationTitle({ title: 'New Conversation' }), 'New chat');
  assert.equal(conversationTitle({ title: '  Axum  ' }), 'Axum');
  const rows = repoRows([{ full_name: 'tokio-rs/axum', description: 'web', stargazers_count: 21400 }, { name: 'no-full-name' }]);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].rank, rows[0].fullName, rows[0].why, rows[0].stars], [1, 'tokio-rs/axum', 'web', 21400]);
  // Not asked is not zero (SCOUT-002).
  assert.deepEqual(repoRows([{ full_name: 'a/b' }, { full_name: 'a/c', stargazers_count: 0 }]).map((r) => r.stars), [null, 0]);
});

test('R-313: no menu offers models that do not exist', () => {
  for (const file of ['chat-page/ChatComposer.jsx', 'chat-page/ChatView.jsx']) assert.doesNotMatch(read(`src/components/${file}`), /SEFGH V\d|onModel|CHAT_MODELS/);
  for (const file of ['hooks/chat/useChatMessages.js', 'hooks/chat/useChatConversations.js', 'lib/supabase/conversations.js']) assert.doesNotMatch(read(`src/${file}`), /SEFGH V\d|gpt-4o/);
});

test('motion follows the design system and stops with reduced motion', () => {
  const css = read('src/components/chat-page/chat.module.css');
  assert.match(css, /transition: width 240ms cubic-bezier\(0\.2, 0, 0, 1\)/);
  assert.match(css, /\.panelOpen \{[^}]*width 320ms cubic-bezier\(0\.2, 0, 0, 1\)/);
  assert.match(css, /\.panel \{[^}]*width 220ms cubic-bezier\(0\.4, 0, 1, 1\)/);
  assert.match(css, /animation: rise 180ms ease-out/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test('collapsed rail takes labels out of layout so icons stay centred', () => {
  const css = read('src/components/chat-page/chat.module.css');
  // A label hidden only by opacity keeps its width and pushes the icon off
  // the 72px rail's left edge (found in the CHAT-001 browser check).
  assert.match(css, /\.sidebarCollapsed \.label \{[^}]*position: absolute;/);
  assert.match(css, /\.sidebar \{[^}]*overflow-x: hidden;/);
});

test('R-235: the canvas close button has a name; the closed panel shows no border', () => {
  assert.match(read('src/components/Canvas.jsx'), /onClick=\{onClose\}\s*aria-label="Close canvas"/);
  // A border on the 0-width closed panel shows as a 1px line at the right edge.
  assert.match(read('src/components/chat-page/ChatPanel.jsx'), /open \? `\$\{styles\.panelOpen\} border-l/);
});

test('/chat renders the redesign; the sidebar steps aside for the canvas', () => {
  assert.match(read('src/app/chat/page.js'), /<ChatView fontClassName=\{commitFontClassName\} \/>/);
  const view = read('src/components/chat-page/ChatView.jsx');
  assert.match(view, /const sidebarExpanded = storedSidebar !== "closed" && !panelOpen;/);
  // Sending from the new-chat screen creates the conversation first.
  assert.match(view, /if \(!conv\) \{\s*conv = await handleNewChat\(\);/);
  // The canvas remounts only for newly opened code, not on every keystroke.
  assert.match(read('src/components/chat-page/ChatPanel.jsx'), /<Canvas key=\{codeKey\}/);
  assert.match(read('src/components/navigation/DynamicIslandNav.jsx'), /pathname === "\/chat" \|\|/);
});
