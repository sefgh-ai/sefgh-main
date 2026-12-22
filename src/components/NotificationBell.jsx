"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  ArrowSquareOutIcon,
  BellIcon,
  CheckCircleIcon,
  CheckIcon,
  InfoIcon,
  TrashIcon,
  WarningCircleIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useNotifications } from "@/contexts/NotificationContext";

// The type of a notification: always an icon, with a quiet tint behind it.
const KINDS = {
  success: { Icon: CheckCircleIcon, tint: "bg-matte-sage-tint text-matte-sage" },
  warning: { Icon: WarningIcon, tint: "bg-matte-warn-tint text-matte-warn" },
  error: { Icon: WarningCircleIcon, tint: "bg-matte-danger-tint text-matte-danger" },
  info: { Icon: InfoIcon, tint: "bg-matte-link-tint text-matte-link" },
};

function KindIcon({ type }) {
  const { Icon, tint } = KINDS[type] || KINDS.info;
  return (
    <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-[var(--matte-r-inner)]", tint)} aria-hidden="true">
      <Icon className="h-4 w-4" />
    </span>
  );
}

export function NotificationBell() {
  const {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  const [isOpen, setIsOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const dropdownRef = useRef(null);
  const bellRef = useRef(null);
  const tooltipTimeout = useRef(null);
  const router = useRouter();

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        bellRef.current &&
        !bellRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Handle hover for tooltip
  const handleMouseEnter = useCallback(() => {
    if (!isOpen) {
      tooltipTimeout.current = setTimeout(() => {
        setShowTooltip(true);
      }, 300);
    }
  }, [isOpen]);

  const handleMouseLeave = useCallback(() => {
    if (tooltipTimeout.current) {
      clearTimeout(tooltipTimeout.current);
    }
    setShowTooltip(false);
  }, []);

  const handleBellClick = useCallback(() => {
    setIsOpen((prev) => !prev);
    setShowTooltip(false);
    if (tooltipTimeout.current) {
      clearTimeout(tooltipTimeout.current);
    }
  }, []);

  const handleMarkAsRead = useCallback(
    async (notificationId) => {
      await markAsRead(notificationId);
    },
    [markAsRead]
  );

  const handleMarkAllAsRead = useCallback(async () => {
    await markAllAsRead();
  }, [markAllAsRead]);

  const handleDeleteNotification = useCallback(
    async (notificationId, event) => {
      event.stopPropagation();
      await deleteNotification(notificationId);
    },
    [deleteNotification]
  );

  const handleNotificationClick = useCallback(
    async (notification) => {
      if (!notification.is_read) {
        await handleMarkAsRead(notification.id);
      }

      if (notification.link) {
        setIsOpen(false);
        router.push(notification.link);
      }
    },
    [handleMarkAsRead, router]
  );

  const formatTime = useCallback((timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
  }, []);

  const formatTimestamp = useCallback((timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleString("en-IN", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, []);

  const latestNotification = useMemo(
    () => notifications.find((n) => !n.is_read) || notifications[0],
    [notifications]
  );

  return (
    <div className="relative">
      <div
        ref={bellRef}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <button
          type="button"
          onClick={handleBellClick}
          data-state={isOpen ? "open" : "closed"}
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
          className="ui-icon-btn relative h-10 w-10"
        >
          <BellIcon className="h-5 w-5" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-matte-sage px-1 text-[11px] font-semibold leading-none text-matte-void">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Hover Tooltip - Latest Notification Preview (hidden on mobile) */}
      {showTooltip && !isOpen && latestNotification && (
        <div className="absolute right-0 z-50 mt-2 hidden w-80 rounded-[var(--matte-r-action)] border border-matte-line bg-matte-raised shadow-float animate-in fade-in duration-150 sm:block">
          <div className="p-4">
            <div className="flex items-start gap-3">
              <KindIcon type={latestNotification.type} />
              <div className="min-w-0 flex-1">
                <h4 className="mb-1 line-clamp-1 text-sm font-semibold text-matte-ink">
                  {latestNotification.title}
                </h4>
                <p className="mb-2 line-clamp-2 text-xs text-matte-text">
                  {latestNotification.message}
                </p>
                <span className="text-xs text-matte-quiet">
                  {formatTimestamp(latestNotification.created_at)}
                </span>
              </div>
            </div>
            <div className="mt-3 border-t border-matte-line pt-3">
              <p className="text-center text-xs text-matte-quiet">
                Click bell to see all notifications
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Full Dropdown - Toggle on Click */}
      {isOpen && (
        <div
          ref={dropdownRef}
          className="absolute right-0 z-50 mt-2 w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] overflow-hidden rounded-[var(--matte-r-card)] border border-matte-line bg-matte-raised shadow-float animate-in fade-in duration-150 sm:w-96"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-matte-line p-3 sm:p-4">
            <div>
              <h3 className="text-base font-semibold text-matte-ink">
                Notifications
              </h3>
              <p className="mt-0.5 text-xs text-matte-quiet">
                {unreadCount > 0 ? `${unreadCount} unread` : "All caught up!"}
              </p>
            </div>
            {unreadCount > 0 && (
              <button type="button" onClick={handleMarkAllAsRead} aria-label="Mark all read" className="ui-btn ui-btn-sm ui-btn-quiet px-2.5 text-xs">
                <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Mark all read</span>
              </button>
            )}
          </div>

          {/* Notifications List */}
          <ScrollArea className="h-[50vh] sm:h-[400px]">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-matte-line border-t-matte-text"></div>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                <BellIcon className="mb-4 h-9 w-9 text-matte-quiet" aria-hidden="true" />
                <p className="font-medium text-matte-ink">
                  No notifications yet
                </p>
                <p className="mt-1 text-xs text-matte-quiet">
                  We&apos;ll notify you when something important happens
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    router.push("/notifications");
                  }}
                  className="ui-btn ui-btn-sm ui-btn-quiet mt-4 text-xs"
                >
                  View notification history →
                </button>
              </div>
            ) : (
              <ul className="p-1.5">
                {notifications.map((notification) => (
                  <li
                    key={notification.id}
                    className="relative flex touch-manipulation items-start gap-3 rounded-[var(--matte-r-control)] p-3 transition-colors duration-150 hover:bg-matte-hover active:bg-matte-selected"
                  >
                    <KindIcon type={notification.type} />

                    <div className="min-w-0 flex-1">
                      {/* The title's button covers the row, so the row works by keyboard too. */}
                      <button
                        type="button"
                        onClick={() => handleNotificationClick(notification)}
                        className={cn(
                          "block w-full text-left text-sm leading-tight after:absolute after:inset-0 after:rounded-[var(--matte-r-control)] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-matte-focus",
                          notification.is_read
                            ? "font-normal text-matte-text"
                            : "font-semibold text-matte-ink"
                        )}
                      >
                        {!notification.is_read && (
                          <span className="mr-2 inline-block h-2 w-2 rounded-full bg-matte-sage align-middle" role="img" aria-label="Unread" />
                        )}
                        {notification.title}
                      </button>
                      <p className="mt-1 line-clamp-2 text-xs text-matte-quiet">
                        {notification.message}
                      </p>
                      <div className="mt-2 flex items-center gap-2 text-xs text-matte-quiet">
                        <span>{formatTime(notification.created_at)}</span>
                        {notification.link && (
                          <ArrowSquareOutIcon className="h-3 w-3" aria-hidden="true" />
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleDeleteNotification(notification.id, e)}
                      aria-label={`Delete “${notification.title}”`}
                      className="ui-icon-btn relative z-10 -mr-1 -mt-1 h-8 w-8 touch-manipulation hover:bg-matte-danger-tint hover:text-matte-danger"
                    >
                      <TrashIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </ScrollArea>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="border-t border-matte-line p-2">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  router.push("/notifications");
                }}
                className="ui-btn ui-btn-sm ui-btn-quiet w-full touch-manipulation text-xs"
              >
                View all notifications →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
