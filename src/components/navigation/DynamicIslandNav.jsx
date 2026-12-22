"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  MagnifyingGlassIcon,
  ChatCircleIcon,
  TrendUpIcon,
  CodeIcon,
  PulseIcon,
  DownloadSimpleIcon,
  BookOpenIcon,
  NotePencilIcon,
  BracketsCurlyIcon,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/search", label: "Search", icon: MagnifyingGlassIcon },
  { href: "/chat", label: "Chat", icon: ChatCircleIcon },
  { href: "/playground", label: "Play", icon: CodeIcon },
  { href: "/trending", label: "Trend", icon: TrendUpIcon },
  { href: "/download", label: "Downloads", icon: DownloadSimpleIcon },
  { href: "/docs", label: "Docs", icon: BookOpenIcon },
  { href: "/api-reference", label: "API", icon: BracketsCurlyIcon },
  { href: "/blog", label: "Blog", icon: NotePencilIcon },
  { href: "/status", label: "Status", icon: PulseIcon },
];

export function DynamicIslandNav() {
  const pathname = usePathname();

  // Redesigned pages carry their own navigation, and the floating island
  // covered their headers: the landing page (LANDING-001) and Home's top bar
  // and rail (HOME-001), and Search and repository pages, which share that
  // rail (SEARCH-001, REPO-001), Trending (TRENDING-001), Profile (PROFILE-001), Chat (CHAT-001)
  // the API Playground (PLAYGROUND-001), Starred and History (STARRED-HISTORY-001), Settings (SETTINGS-001), Notifications (NOTIFICATIONS-001), Submissions (MATTE-002), and Login and Signup (AUTH-001).
  if (
    pathname === "/" ||
    pathname === "/home" ||
    pathname === "/search" ||
    pathname === "/trending" ||
    pathname === "/profile" ||
    pathname === "/chat" ||
    pathname === "/playground" ||
    pathname === "/starred" ||
    pathname === "/history" ||
    pathname === "/settings" ||
    pathname === "/submissions" ||
    pathname === "/notifications" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname.startsWith("/s/") ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname === "/cookie-policy" ||
    pathname === "/accessibility" ||
    pathname === "/code-of-conduct" ||
    pathname === "/help" ||
    pathname === "/docs" ||
    pathname === "/api-reference" ||
    pathname === "/faq" ||
    pathname === "/status" ||
    pathname === "/contact" ||
    pathname === "/feedback" ||
    pathname === "/forum" ||
    pathname === "/about" ||
    pathname === "/careers" ||
    pathname === "/business" ||
    pathname === "/pricing" ||
    pathname === "/brand" ||
    pathname === "/links" ||
    pathname === "/download" ||
    pathname === "/versions" ||
    pathname === "/blog" ||
    pathname === "/research" ||
    pathname.startsWith("/repo/")
  )
    return null;

  return (
    <>
      {/* Desktop floating island */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-30 hidden sm:flex">
        <div className="flex items-center gap-1 rounded-2xl border border-border bg-background shadow-float p-1">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "group inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors duration-150",
                  active
                    ? "bg-accent text-foreground [&_svg]:text-primary"
                    : "hover:bg-secondary hover:text-foreground"
                )}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden md:inline-block">{label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Mobile scrollable bar */}
      <div className="sm:hidden sticky top-0 z-30 bg-background border-b border-border px-3 py-2">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm whitespace-nowrap",
                  active
                    ? "bg-accent text-foreground [&_svg]:text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}
