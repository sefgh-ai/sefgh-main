"use client";

import { useEffect, useRef, useState } from "react";
import RepoLink from "@/components/RepoLink";
import RepoTile from "@/components/RepoTile";
import FoundBy from "@/components/FoundBy";
import Image from "next/image";
import { ArrowsClockwiseIcon, CopyIcon, PencilSimpleIcon, StarIcon, TrashIcon } from "@phosphor-icons/react";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { Scout } from "@/components/brand/SefghMark";
import { SCOUT_PURPLE } from "@/components/landing/palette";
import { parseRepoSuggestions, removeRepoBlocks } from "@/lib/parse-repos";
import { CHAT_WINDOW, messagesSent } from "@/lib/ai/chat-window";
import { formatCompactNumber, formatNumber } from "@/lib/utils/formatters";
import { repoRows } from "@/lib/chat/chat-view";
import { profileInitials } from "@/lib/profile/profile-view";
import home from "@/components/home/home.module.css";
import styles from "./chat.module.css";

/** R2 (CHAT-001): suggested repositories as a ranked table with Open. */
export function RepoTable({ repos }) {
  const rows = repoRows(repos);
  if (rows.length === 0) return null;
  return (
    <div className={`${home.card} mt-4 overflow-x-auto`}>
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead>
          <tr className={`border-b border-[var(--l-line)] bg-[var(--l-bg-deep)] text-[11px] uppercase tracking-[0.06em] text-[var(--l-quiet)] ${home.mono}`}>
            <th className="w-10 px-3 py-2.5 font-medium">#</th>
            <th className="px-3 py-2.5 font-medium">Repository</th>
            <th className="px-3 py-2.5 font-medium">Why</th>
            <th className="px-3 py-2.5 font-medium">Stars</th>
            <th className="px-3 py-2.5" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.fullName} className={`${home.row} border-t border-[var(--l-line)] first:border-t-0`}>
              <td className={`px-3 py-3 text-[13px] tabular-nums text-[var(--l-quiet)] ${home.mono}`}>{r.rank}</td>
              <td className="px-3 py-3">
                <RepoLink
                  href={`/repo/${r.fullName}`}
                  className={`flex w-fit items-center gap-2.5 rounded-md font-semibold text-[var(--l-ink)] underline-offset-4 hover:underline ${home.mono} ${home.focusRing}`}
                >
                  <RepoTile name={r.fullName} size={28} />
                  {r.fullName}
                </RepoLink>
                {r.facts.length > 0 && <p className="mt-1 pl-[38px] text-xs text-[var(--l-quiet)]">{r.facts.join(" · ")}</p>}
              </td>
              <td className="max-w-[340px] px-3 py-3 text-[var(--l-muted)]">
                <span className="line-clamp-2">{r.why}</span>
                {r.reason && <span className="mt-1 block text-xs leading-relaxed text-[var(--l-quiet)]">{r.reason}</span>}
                {r.warnings.length > 0 && (
                  <span className="mt-1.5 flex flex-wrap gap-1.5">
                    {r.warnings.map((w) => (
                      <span key={w} className="ui-status" data-tone="warn">
                        {w}
                      </span>
                    ))}
                  </span>
                )}
              </td>
              <td className={`whitespace-nowrap px-3 py-3 text-xs tabular-nums text-[var(--l-muted)] ${home.mono}`}>
                {r.stars === null ? (
                  <span title="GitHub could not be asked">—</span>
                ) : (
                  <>
                    <StarIcon className="mr-1 inline h-3 w-3" aria-hidden="true" />
                    {formatCompactNumber(r.stars)}
                  </>
                )}
              </td>
              <td className="px-3 py-3 text-right">
                <RepoLink
                  href={`/repo/${r.fullName}`}
                  aria-label={`Open ${r.fullName} in a new tab`}
                  className="ui-btn ui-btn-secondary ui-btn-sm h-8 border border-[var(--l-line)] px-3 text-xs"
                >
                  Open ↗
                </RepoLink>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// The answer's text and its suggested repositories, parsed once per content.
// Also used read-only by the shared-chat page (SHARED-001).
export function Answer({ content, onOpenInCanvas }) {
  const [parsed, setParsed] = useState(null);
  useEffect(() => {
    let alive = true;
    parseRepoSuggestions(content)
      .then((d) => alive && setParsed({ content, repos: d.repos, text: d.cleanedContent }))
      .catch(() => alive && setParsed({ content, repos: [], text: removeRepoBlocks(content) }));
    return () => {
      alive = false;
    };
  }, [content]);
  // Until GitHub has confirmed them, the listed repositories do not show, not
  // even as the raw block they are written in.
  const current = parsed?.content === content ? parsed : { repos: [], text: removeRepoBlocks(content) };
  return (
    <div className={styles.answer}>
      <MarkdownRenderer content={current.text} onOpenInCanvas={onOpenInCanvas} className="text-[15px] leading-relaxed" />
      <RepoTable repos={current.repos} />
    </div>
  );
}

/** The answer so far. The repositories show before the words about them. */
function PendingAnswer({ pending }) {
  return (
    <div className={styles.answer}>
      {pending.text ? (
        <MarkdownRenderer content={pending.text} className="text-[15px] leading-relaxed" />
      ) : pending.repos.length > 0 ? (
        <div className="space-y-2.5 py-1" aria-hidden="true">
          <div className="ui-skeleton h-4 w-11/12" />
          <div className="ui-skeleton h-4 w-4/5" />
          <div className="ui-skeleton h-4 w-2/3" />
        </div>
      ) : null}
      <RepoTable repos={pending.repos} />
    </div>
  );
}

function Action({ label, onClick, disabled, danger = false, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-8 items-center gap-1.5 rounded-[var(--l-radius-xs)] px-2 text-xs text-[var(--l-quiet)] transition-colors duration-150 disabled:cursor-progress ${danger ? "hover:bg-[var(--matte-danger-tint)] hover:text-[var(--matte-danger)]" : "enabled:hover:bg-[var(--l-hover)] enabled:hover:text-[var(--l-ink)]"} ${home.focusRing}`}
    >
      {children}
      {label}
    </button>
  );
}

/**
 * M2 (CHAT-001): document-style messages with a label per turn. Since
 * MATTE-002 a question sits on a raised surface and an answer is plain text on
 * the column, so the two read apart without a rule between every turn. Each
 * new message fades in; the pending answer shows a blinking caret.
 */
export default function ChatMessages({
  messages,
  isSending,
  busy = false, // a question is being answered or an edit saved, in any chat
  pending = null,
  onNarrow,
  user,
  userProfile,
  editingMessageId,
  editContent,
  setEditContent,
  setEditingMessageId,
  regeneratingMessageId,
  onCopy,
  onEdit,
  onDelete,
  onRegenerate,
  onStartEdit,
  onOpenInCanvas,
}) {
  const end = useRef(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, isSending]);

  const sent = messagesSent(messages);
  const name = userProfile?.full_name || user?.user_metadata?.full_name || "You";
  const avatar = userProfile?.avatar_url || user?.user_metadata?.avatar_url || null;

  return (
    <div className="flex flex-col gap-5 pb-8">
      {sent < messages.length && (
        <p role="note" className={`text-center text-xs leading-relaxed text-[var(--l-quiet)] ${home.mono}`}>
          Scout sees only the latest {sent} of these {messages.length} messages (at most {CHAT_WINDOW.messages} messages and{" "}
          {formatNumber(CHAT_WINDOW.characters)} characters), so it may not remember the start of this conversation.
        </p>
      )}
      {messages.map((m, i) => {
        const mine = m.role === "user";
        return (
          <article key={m.id || i} className={`${styles.rise} group`} aria-label={mine ? "You" : "Scout"}>
            <div className={`mb-2.5 flex items-center gap-2 text-xs text-[var(--l-quiet)] ${home.mono}`}>
              {mine ? (
                avatar ? (
                  <Image src={avatar} alt="" width={22} height={22} className="h-[22px] w-[22px] rounded-full object-cover" />
                ) : (
                  <span className="ui-avatar h-[22px] w-[22px] text-[10px]">
                    {profileInitials(name, user?.email)}
                  </span>
                )
              ) : (
                <Scout width={30} body={SCOUT_PURPLE} title="" />
              )}
              <span className="font-semibold text-[var(--l-muted)]">{mine ? "You" : "Scout"}</span>
              {m.edited && <span>· edited</span>}
              {m.unsaved && <span>· not saved</span>}
            </div>

            {editingMessageId === m.id ? (
              <div>
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  autoFocus
                  aria-label="Edit message"
                  className="ui-field h-auto min-h-[100px] w-full p-3 text-[15px] leading-relaxed"
                />
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => onEdit(m.id)} disabled={busy} className="ui-btn ui-btn-primary ui-btn-sm">
                    Save
                  </button>
                  <button type="button" onClick={() => setEditingMessageId(null)} className="ui-btn ui-btn-secondary ui-btn-sm">
                    Cancel
                  </button>
                </div>
              </div>
            ) : mine ? (
              <p className={`${styles.asked} text-[15px] leading-relaxed`}>{m.content}</p>
            ) : (
              <>
                <Answer content={m.content} onOpenInCanvas={onOpenInCanvas} />
                <FoundBy trail={m.trail} />
                {i === messages.length - 1 && !isSending && onNarrow && Array.isArray(m.narrow) && m.narrow.length > 0 && (
                  <div className="mb-1 mt-4 flex flex-wrap gap-2" role="group" aria-label="Narrow the search">
                    {m.narrow.map((text) => (
                      <button key={text} type="button" onClick={() => onNarrow(text)} className="ui-chip h-8 text-xs">
                        {text}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {editingMessageId !== m.id && (
              <div className="-ml-2 mt-1.5 flex flex-wrap gap-1 opacity-100 transition-opacity md:opacity-0 md:focus-within:opacity-100 md:group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                <Action label="Copy" onClick={() => onCopy(m.content)}>
                  <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </Action>
                {mine ? (
                  <Action label="Edit" onClick={() => onStartEdit(m)}>
                    <PencilSimpleIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  </Action>
                ) : (
                  <Action label="Regenerate" onClick={() => onRegenerate(m.id)} disabled={regeneratingMessageId === m.id}>
                    <ArrowsClockwiseIcon className={`h-3.5 w-3.5 ${regeneratingMessageId === m.id ? "animate-spin" : ""}`} aria-hidden="true" />
                  </Action>
                )}
                <Action label="Delete" onClick={() => onDelete(m.id)} danger>
                  <TrashIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </Action>
              </div>
            )}
          </article>
        );
      })}
      {isSending && (
        <article className={styles.rise} aria-label="Scout is answering" aria-busy="true">
          <div className={`mb-2.5 flex items-center gap-2 text-xs text-[var(--l-quiet)] ${home.mono}`}>
            <Scout width={30} body={SCOUT_PURPLE} title="" />
            <span className="font-semibold text-[var(--l-muted)]">Scout</span>
            <span role="status">{pending ? `${pending.label}…` : "is digging…"}</span>
          </div>
          {pending && <PendingAnswer pending={pending} />}
          <span className={styles.caret} aria-hidden="true" />
        </article>
      )}
      <div ref={end} />
    </div>
  );
}

const STARTERS = [
  "a full-stack Next.js starter with auth",
  "compare two state-management libraries",
  "a local LLM runner with a REST API",
  "explain how a repository is structured",
];

/** W1 (CHAT-001): the new-chat screen. A starter fills the input box. */
export function ChatWelcome({ composer, onStarter }) {
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col items-center px-4 pt-[12vh] text-center">
      <div className={`${home.over} flex flex-col items-center`}>
        <Scout width={84} body={SCOUT_PURPLE} title="" className="text-[var(--l-muted)]" />
        <h1 className={`mt-6 text-3xl font-bold tracking-[-0.035em] sm:text-4xl ${home.display}`}>
          What are you <span className={home.accentText}>building</span>?
        </h1>
        <p className="mt-3 text-[15px] text-[var(--l-muted)]">Describe it in plain words. Scout finds the repositories and explains the trade-offs.</p>
      </div>
      <div className="mt-7 w-full text-left">{composer}</div>
      <div className="mt-4 grid w-full gap-2.5 text-left sm:grid-cols-2">
        {STARTERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onStarter(s)}
            className={`${home.card} ${home.row} px-4 py-3.5 text-left text-sm text-[var(--l-muted)] hover:text-[var(--l-ink)] ${home.focusRing}`}
          >
            <span className="text-[var(--l-quiet)]">❯</span> {s}…
          </button>
        ))}
      </div>
    </div>
  );
}
