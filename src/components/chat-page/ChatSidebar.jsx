"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  CaretUpDownIcon,
  DotsThreeIcon,
  GearSixIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  PushPinIcon,
  PushPinSlashIcon,
  SidebarSimpleIcon,
  SignOutIcon,
  TrashIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SefghGlyph } from "@/components/brand/SefghMark";
import { NAV } from "@/components/home/HomeShell";
import { conversationTitle, groupConversations } from "@/lib/chat/chat-view";
import { profileInitials } from "@/lib/profile/profile-view";
import home from "@/components/home/home.module.css";
import styles from "./chat.module.css";

const LINKS = NAV.filter((n) => ["/home", "/search", "/trending", "/starred", "/history"].includes(n.href));
// Menus render in a portal outside the page root, where the --l-* tokens are
// not defined, so they take the Commit colours directly.
const menuClass = "dark border-[#30363d] bg-[#151b23] text-[#e6edf3]";

/**
 * C1 (CHAT-001): one collapsible sidebar, as in the desktop app: New chat,
 * Search chats, the app's links, Recents, and the account at the bottom.
 * Collapsed, it is the 72px icon rail. On phones it is a drawer.
 */
export default function ChatSidebar({
  expanded,
  onToggle,
  conversations,
  currentId,
  onNew,
  onOpen,
  onPin,
  onDelete,
  onClearAll,
  user,
  userProfile,
  onSignOut,
  mobile = false,
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const open = mobile || expanded;
  const groups = groupConversations(conversations, query);
  const name = userProfile?.full_name || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "";
  const avatar = userProfile?.avatar_url || user?.user_metadata?.avatar_url || null;

  const row = `${home.navItem} ${home.focusRing} w-full ${open ? "px-2.5" : "justify-center px-0"}`;

  return (
    <aside
      className={`${styles.sidebar} ${open ? "" : styles.sidebarCollapsed} flex h-full shrink-0 flex-col border-r border-[var(--l-line)] bg-[var(--l-bg)] px-2.5 py-3`}
      aria-label="Chats"
    >
      <div className={`mb-2 flex h-10 items-center gap-2 ${open ? "px-1.5" : "justify-center"}`}>
        {open && (
          <Link href="/home" className={`flex items-center gap-2 rounded-md ${home.focusRing}`} aria-label="SEFGH home">
            <SefghGlyph size={22} />
            <span className={`${styles.label} text-lg font-bold tracking-[-0.03em] ${home.display}`}>sefgh</span>
          </Link>
        )}
        {!mobile && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
            aria-expanded={expanded}
            className={`grid h-8 w-8 place-items-center rounded-[var(--l-radius-sm)] text-[var(--l-muted)] hover:bg-[var(--l-surface)] hover:text-[var(--l-ink)] ${open ? "ml-auto" : ""} ${home.focusRing}`}
          >
            <SidebarSimpleIcon className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        )}
      </div>

      <button type="button" onClick={onNew} className={`${row} text-[var(--l-ink)]`} title={open ? undefined : "New chat"}>
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--l-accent)] text-white">
          <PlusIcon className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
        </span>
        <span className={styles.label}>New chat</span>
      </button>

      {open && searching ? (
        <label className="mx-0.5 my-1 flex h-9 items-center gap-2 rounded-[var(--l-radius-sm)] border border-[var(--l-line)] bg-[var(--l-surface)] px-2.5 focus-within:border-[var(--l-blue)]">
          <MagnifyingGlassIcon className="h-4 w-4 shrink-0 text-[var(--l-muted)]" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && (setQuery(""), setSearching(false))}
            onBlur={() => !query && setSearching(false)}
            placeholder="Search chats"
            aria-label="Search chats"
            className={`min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--l-muted)] ${home.mono}`}
          />
        </label>
      ) : (
        <button type="button" onClick={() => (open ? setSearching(true) : onToggle?.())} className={row} title={open ? undefined : "Search chats"}>
          <MagnifyingGlassIcon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          <span className={styles.label}>Search chats</span>
        </button>
      )}

      <nav aria-label="Main" className="mt-1 flex flex-col gap-0.5">
        {LINKS.filter((l) => !l.auth || user).map(({ href, label, Icon }) => (
          <Link key={href} href={href} className={row} title={open ? undefined : label}>
            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className={styles.label}>{label}</span>
          </Link>
        ))}
      </nav>

      <div className={`mt-3 min-h-0 flex-1 overflow-y-auto ${open ? "" : "invisible"}`} aria-hidden={!open}>
        {groups.length === 0 && open && (
          <p className="px-2.5 py-4 text-sm text-[var(--l-muted)]">{query ? "No chats match." : "No chats yet."}</p>
        )}
        {groups.map((g) => (
          <div key={g.label} className="mb-2">
            <p className={`px-2.5 pb-1.5 pt-3 text-[11px] uppercase tracking-[0.06em] text-[var(--l-muted)] ${home.mono}`}>{g.label}</p>
            <ul>
              {g.items.map((c) => {
                const active = c.id === currentId;
                return (
                  <li key={c.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => onOpen(c.id)}
                      aria-current={active ? "page" : undefined}
                      className={`flex h-9 w-full items-center rounded-[var(--l-radius-sm)] pl-2.5 pr-9 text-left text-sm ${active ? "bg-[var(--l-surface)] text-[var(--l-ink)]" : "text-[var(--l-muted)] hover:bg-[var(--l-surface)] hover:text-[var(--l-ink)]"} ${home.focusRing}`}
                    >
                      <span className="truncate">{conversationTitle(c)}</span>
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Options for ${conversationTitle(c)}`}
                          className={`absolute right-1 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-[var(--l-muted)] opacity-0 hover:text-[var(--l-ink)] focus:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100 ${home.focusRing}`}
                        >
                          <DotsThreeIcon className="h-4 w-4" weight="bold" aria-hidden="true" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className={`w-40 ${menuClass}`}>
                        <DropdownMenuItem onClick={() => onPin(c.id, c.is_pinned)}>
                          {c.is_pinned ? <PushPinSlashIcon className="mr-2 h-4 w-4" /> : <PushPinIcon className="mr-2 h-4 w-4" />}
                          {c.is_pinned ? "Unpin" : "Pin"}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onDelete(c.id)} className="text-[#f85149] focus:text-[#f85149]">
                          <TrashIcon className="mr-2 h-4 w-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={`mt-2 flex w-full items-center gap-2.5 border-t border-[var(--l-line)] pt-3 text-left ${open ? "px-1.5" : "justify-center"} ${home.focusRing}`}
            aria-label="Account"
          >
            {avatar ? (
              <Image src={avatar} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#a371f7] to-[#6e40c9] text-xs font-semibold text-[#0d1117]">
                {profileInitials(name, user?.email)}
              </span>
            )}
            {open && (
              <>
                <span className={`${styles.label} min-w-0 flex-1`}>
                  <span className="block truncate text-[13px] font-semibold">{name}</span>
                  <span className={`block truncate text-[11px] text-[var(--l-muted)] ${home.mono}`}>{user?.email}</span>
                </span>
                <CaretUpDownIcon className="h-4 w-4 shrink-0 text-[var(--l-muted)]" aria-hidden="true" />
              </>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className={`w-56 ${menuClass}`}>
          <DropdownMenuItem asChild>
            <Link href="/profile">
              <UserIcon className="mr-2 h-4 w-4" /> Profile
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/settings">
              <GearSixIcon className="mr-2 h-4 w-4" /> Settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onClearAll} className="text-[#f85149] focus:text-[#f85149]">
            <TrashIcon className="mr-2 h-4 w-4" /> Clear all chats
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-[#30363d]" />
          <DropdownMenuItem onClick={onSignOut}>
            <SignOutIcon className="mr-2 h-4 w-4" /> Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </aside>
  );
}
