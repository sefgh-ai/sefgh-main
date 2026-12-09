"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BellIcon,
  BookmarkSimpleIcon,
  CheckCircleIcon,
  CheckIcon,
  InfoIcon,
  MagnifyingGlassIcon,
  TrashIcon,
  WarningCircleIcon,
  WarningIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useAuth } from "@/contexts/AuthContext";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { useNotifications } from "@/hooks/notifications/useNotifications";
import { useNotificationFilters } from "@/hooks/notifications/useNotificationFilters";
import { formatTimestamp } from "@/lib/utils/notifications/notificationHelpers";
import { historyByDay } from "@/lib/library/library-view";
import HomeShell from "@/components/home/HomeShell";
import { MobileBottomNav } from "@/components/search/MobileBottomNav";
import home from "@/components/home/home.module.css";
import styles from "@/components/library-page/library.module.css";

const KINDS = {
  success: { label: "Success", Icon: CheckCircleIcon, bg: "rgba(63,185,80,0.12)", fg: "var(--l-green)" },
  info: { label: "Info", Icon: InfoIcon, bg: "rgba(56,139,253,0.1)", fg: "var(--l-blue)" },
  warning: { label: "Warning", Icon: WarningIcon, bg: "rgba(210,153,34,0.12)", fg: "#d29922" },
  error: { label: "Error", Icon: WarningCircleIcon, bg: "rgba(248,81,73,0.12)", fg: "#f85149" },
};

/**
 * Notifications (/notifications, NOTIFICATIONS-001) on the owner's picks N2
 * and B2: one column like History, with Inbox, Unread, Saved and Done chips,
 * a type select and a filter, grouped by day; no selection, Mark all read in
 * the header and each row's actions always visible and named. The data and
 * actions are the old page's hooks (read and delete on the server; Saved and
 * Done in this browser, as before).
 */
export default function NotificationsView({ fontClassName = "" }) {
  const router = useRouter();
  const { user } = useAuth();
  const { isAuthenticated, isLoading } = useAuthGuard();
  const { filter, setFilter, readFilter, setReadFilter, searchQuery, setSearchQuery, typeFilter, setTypeFilter } = useNotificationFilters();
  const {
    notifications,
    loadingNotifications,
    savedIds,
    doneIds,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    toggleSaved,
    toggleDone,
    unreadCount,
    inboxCount,
  } = useNotifications(user, filter, readFilter, searchQuery, typeFilter);

  // The chips are the old page's filter and read filter, combined.
  const chip = filter === "inbox" ? (readFilter === "unread" ? "unread" : "inbox") : filter;
  const CHIPS = [
    { id: "inbox", label: "Inbox", count: inboxCount, set: () => (setFilter("inbox"), setReadFilter("all")) },
    { id: "unread", label: "Unread", count: unreadCount, set: () => (setFilter("inbox"), setReadFilter("unread")) },
    { id: "saved", label: "Saved", count: savedIds.length, set: () => (setFilter("saved"), setReadFilter("all")) },
    { id: "done", label: "Done", count: doneIds.length, set: () => (setFilter("done"), setReadFilter("all")) },
  ];

  const groups = useMemo(() => historyByDay(notifications), [notifications]);
  const visibleUnread = notifications.some((n) => !n.is_read);

  const open = (n) => {
    if (!n.is_read) markAsRead(n.id);
    if (n.link) router.push(n.link);
  };

  // As before, a signed-out visitor is sent to sign in by the auth guard.
  if (!isLoading && !isAuthenticated) return null;

  return (
    <div className={`dark min-h-screen shrink-0 ${home.root} ${fontClassName}`}>
      <HomeShell user={user} showSearch={false} title="Notifications">
        <main className="mx-auto w-full max-w-[1120px] px-4 pb-28 pt-6 sm:px-8 md:pb-12 lg:px-10 lg:pt-8">
          <header className="flex flex-wrap items-end gap-4">
            <div>
              <h1 className={`text-[28px] font-bold leading-tight tracking-[-0.035em] ${home.display}`}>Notifications</h1>
              <p className="mt-2 text-sm text-[var(--l-muted)]">What happened with your searches, stars and keys.</p>
            </div>
            {visibleUnread && (
              <button type="button" onClick={markAllAsRead} className={`${styles.action} ml-auto ${home.focusRing}`}>
                <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </button>
            )}
          </header>

          <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Show">
              {CHIPS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={c.set}
                  aria-pressed={chip === c.id}
                  className={`${styles.chip} ${chip === c.id ? styles.chipOn : ""} ${home.focusRing}`}
                >
                  {c.label}
                  <span className={`${styles.count} ${home.mono}`}>{c.count}</span>
                </button>
              ))}
            </div>
            <div className="flex gap-2 lg:ml-auto">
              <label className={`${styles.field} w-[150px]`}>
                <span className="sr-only">Type</span>
                <select value={typeFilter || ""} onChange={(e) => setTypeFilter(e.target.value || null)} className={home.mono}>
                  <option value="">All types</option>
                  {Object.entries(KINDS).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </label>
              <label className={`${styles.field} min-w-0 flex-1 sm:w-[260px] sm:flex-none`}>
                <MagnifyingGlassIcon className="h-4 w-4 shrink-0 text-[var(--l-muted)]" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter notifications"
                  aria-label="Filter notifications"
                  className={home.mono}
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery("")} aria-label="Clear filter" className={`text-[var(--l-muted)] hover:text-[var(--l-ink)] ${home.focusRing}`}>
                    <XIcon className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </label>
            </div>
          </div>

          {isLoading || loadingNotifications ? (
            <div className={`${styles.list} mt-6`} aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className={styles.row}>
                  <div className="h-10 w-full animate-pulse rounded-md bg-[var(--l-bg)]" />
                </div>
              ))}
            </div>
          ) : groups.length === 0 ? (
            <div className={`${home.card} mt-6 px-6 py-14 text-center`}>
              <BellIcon className="mx-auto h-10 w-10 text-[var(--l-muted)]" aria-hidden="true" />
              <h2 className="mt-4 text-lg font-semibold">
                {searchQuery || typeFilter ? "Nothing matches" : chip === "saved" ? "Nothing saved" : chip === "done" ? "Nothing done yet" : chip === "unread" ? "You're all caught up" : "No notifications yet"}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[var(--l-muted)]">
                {searchQuery || typeFilter ? "Try another filter or clear the text." : "Updates about your starred repositories, searches and API keys show up here."}
              </p>
              {!searchQuery && !typeFilter && chip === "inbox" && (
                <Link href="/search" className={`${styles.action} mt-6 ${home.focusRing}`}>
                  Explore repositories
                </Link>
              )}
            </div>
          ) : (
            groups.map((g) => (
              <section key={g.label} aria-label={g.label}>
                <h2 className={`${styles.day} ${home.mono}`}>{g.label}</h2>
                <ul className={styles.list}>
                  {g.items.map((n) => {
                    const kind = KINDS[n.type] || { label: "Notification", Icon: BellIcon, bg: "rgba(145,152,161,0.12)", fg: "var(--l-muted)" };
                    const saved = savedIds.includes(n.id);
                    const done = doneIds.includes(n.id);
                    return (
                      <li key={n.id} className={`${styles.row} sm:items-center ${n.is_read ? "" : "bg-[rgba(56,139,253,0.05)]"}`}>
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${n.is_read ? "bg-transparent" : "bg-[var(--l-blue)]"}`}
                            aria-label={n.is_read ? undefined : "Unread"}
                            role={n.is_read ? undefined : "img"}
                          />
                          <span className={styles.source} style={{ background: kind.bg, color: kind.fg }} aria-hidden="true">
                            <kind.Icon className="h-4 w-4" />
                          </span>
                          <button type="button" onClick={() => open(n)} className={`min-w-0 text-left ${home.focusRing}`}>
                            <span className={`block truncate text-[15px] ${n.is_read ? "font-medium text-[var(--l-ink)]/80" : "font-semibold"}`}>{n.title}</span>
                            {n.message && <span className="mt-1 block text-[13px] text-[var(--l-muted)]">{n.message}</span>}
                          </button>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className={`text-xs text-[var(--l-muted)] ${home.mono}`}>{formatTimestamp(n.created_at)}</span>
                          {!n.is_read && (
                            <button type="button" onClick={() => markAsRead(n.id)} className={`${styles.action} ${home.focusRing}`}>
                              Mark read
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleSaved(n.id)}
                            aria-pressed={saved}
                            aria-label={saved ? `Unsave “${n.title}”` : `Save “${n.title}”`}
                            className={`${styles.action} ${styles.iconOnly} ${saved ? "text-[var(--l-green)]" : ""} ${home.focusRing}`}
                          >
                            <BookmarkSimpleIcon className="h-3.5 w-3.5" weight={saved ? "fill" : "regular"} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleDone(n.id)}
                            aria-pressed={done}
                            aria-label={done ? `Move “${n.title}” back to the inbox` : `Mark “${n.title}” done`}
                            className={`${styles.action} ${styles.iconOnly} ${done ? "text-[var(--l-green)]" : ""} ${home.focusRing}`}
                          >
                            <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteNotification(n.id)}
                            aria-label={`Delete “${n.title}”`}
                            className={`${styles.action} ${styles.danger} ${styles.iconOnly} ${home.focusRing}`}
                          >
                            <TrashIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </main>
      </HomeShell>
      <MobileBottomNav user={user} />
    </div>
  );
}
