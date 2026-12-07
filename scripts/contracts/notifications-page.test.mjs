// NOTIFICATIONS-001: the redesigned Notifications page (owner picks N2 single
// list and B2 no selection, 2026-12-07).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const view = () => read('src/components/notifications-page/NotificationsView.jsx');

test('/notifications renders the redesign in the Home shell, inside the old ErrorBoundary', () => {
  const page = read('src/app/notifications/page.js');
  assert.match(page, /<ErrorBoundary>\s*<NotificationsView fontClassName=\{commitFontClassName\} \/>\s*<\/ErrorBoundary>/);
  assert.doesNotMatch(page, /"use client"/);
  assert.match(view(), /<HomeShell user=\{user\} showSearch=\{false\} title="Notifications">/);
  assert.match(read('src/components/PageWrapper.jsx'), /pathname === "\/notifications" \|\|/);
  assert.match(read('src/components/navigation/DynamicIslandNav.jsx'), /pathname === "\/notifications" \|\|/);
});

test('the data and actions are the old hooks, unchanged', () => {
  const src = view();
  assert.match(src, /useNotifications\(user, filter, readFilter, searchQuery, typeFilter\)/);
  assert.match(src, /useNotificationFilters\(\)/);
  for (const action of ['markAsRead(n.id)', 'markAllAsRead', 'toggleSaved(n.id)', 'toggleDone(n.id)', 'deleteNotification(n.id)']) {
    assert.ok(src.includes(action), action);
  }
});

test('N2: Inbox, Unread, Saved and Done chips map onto the old filter and read filter', () => {
  const src = view();
  assert.match(src, /const chip = filter === "inbox" \? \(readFilter === "unread" \? "unread" : "inbox"\) : filter;/);
  assert.match(src, /\{ id: "unread", label: "Unread", count: unreadCount, set: \(\) => \(setFilter\("inbox"\), setReadFilter\("unread"\)\) \}/);
  assert.match(src, /historyByDay\(notifications\)/);
});

test('B2: no selection, and every row action is always visible and named', () => {
  const src = view();
  assert.doesNotMatch(src, /selectedIds|handleBulkAction|selectAll|opacity-0|group-hover:opacity/);
  assert.match(src, /aria-label=\{`Delete “\$\{n\.title\}”`\}/);
  assert.match(src, /aria-label=\{saved \? `Unsave “\$\{n\.title\}”` : `Save “\$\{n\.title\}”`\}/);
  assert.match(src, /aria-label=\{done \? `Move “\$\{n\.title\}” back to the inbox` : `Mark “\$\{n\.title\}” done`\}/);
});
