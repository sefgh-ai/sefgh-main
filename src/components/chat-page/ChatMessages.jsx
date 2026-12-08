"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowsClockwiseIcon, CopyIcon, PencilSimpleIcon, StarIcon, TrashIcon } from "@phosphor-icons/react";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { Scout } from "@/components/brand/SefghMark";
import { SCOUT_PURPLE } from "@/components/landing/palette";
import { parseRepoSuggestions } from "@/lib/parse-repos";
import { CHAT_WINDOW, messagesSent } from "@/lib/ai/chat-window";
import { formatCompactNumber, formatNumber } from "@/lib/utils/formatters";
import { repoRows } from "@/lib/chat/chat-view";
import { profileInitials } from "@/lib/profile/profile-view";
import home from "@/components/home/home.module.css";
import styles from "./chat.module.css";

/** R2 (CHAT-001): suggested repositories as a ranked table with Open. */
export function RepoTable({ repos, onOpen }) {
  const rows = repoRows(repos);
  if (rows.length === 0) return null;
  return (
    <div className={`${home.card} mt-4 overflow-x-auto`}>
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead>
          <tr className={`border-b border-[var(--l-line)] bg-[var(--l-bg-deep)] text-[11px] uppercase tracking-[0.06em] text-[var(--l-muted)] ${home.mono}`}>
            <th className="w-10 px-3 py-2.5 font-medium">#</th>
            <th className="px-3 py-2.5 font-medium">Repository</th>
            <th className="px-3 py-2.5 font-medium">Why</th>
            <th className="px-3 py-2.5 font-medium">Stars</th>
            <th className="px-3 py-2.5" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.fullName} className="border-t border-[var(--l-line)] first:border-t-0">
              <td className={`px-3 py-3 font-bold text-[var(--l-green)] ${home.display}`}>{r.rank}</td>
              <td className="px-3 py-3">
                <Link href={`/repo/${r.fullName}`} className={`font-semibold text-[var(--l-blue)] hover:underline ${home.mono} ${home.focusRing}`}>
                  {r.fullName}
                </Link>
              </td>
              <td className="max-w-[320px] px-3 py-3 text-[var(--l-muted)]">
                <span className="line-clamp-2">{r.why}</span>
              </td>
              <td className={`whitespace-nowrap px-3 py-3 text-xs text-[var(--l-muted)] ${home.mono}`}>
                <StarIcon className="mr-1 inline h-3 w-3" aria-hidden="true" />
                {formatCompactNumber(r.stars)}
              </td>
              <td className="px-3 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onOpen?.(r.repo)}
                  className={`inline-flex h-7 items-center rounded-full border border-[var(--l-line)] px-3 text-xs hover:border-[var(--l-muted)] ${home.mono} ${home.focusRing}`}
                >
                  Open
                </button>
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
export function Answer({ content, onOpenInCanvas, onOpenRepo }) {
  const [parsed, setParsed] = useState({ content, repos: [], text: content, done: false });
  useEffect(() => {
    let alive = true;
    parseRepoSuggestions(content)
      .then((d) => alive && setParsed({ content, repos: d.repos, text: d.cleanedContent, done: true }))
      .catch(() => alive && setParsed({ content, repos: [], text: content, done: true }));
    return () => {
      alive = false;
    };
  }, [content]);
  const current = parsed.content === content ? parsed : { repos: [], text: content };
  return (
    <div className={styles.answer}>
      <MarkdownRenderer content={current.text} onOpenInCanvas={onOpenInCanvas} className="text-[15px] leading-relaxed" />
      <RepoTable repos={current.repos} onOpen={onOpenRepo} />
    </div>
  );
}

function Action({ label, onClick, disabled, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-7 items-center gap-1.5 rounded-md px-1.5 text-xs text-[var(--l-muted)] hover:bg-[var(--l-surface)] hover:text-[var(--l-ink)] disabled:opacity-50 ${home.mono} ${home.focusRing}`}
    >
      {children}
      {label}
    </button>
  );
}

/**
 * M2 (CHAT-001): document-style messages, a label per turn and no bubbles.
 * Each new message fades in; the pending answer shows a blinking caret.
 */
export default function ChatMessages({
  messages,
  isSending,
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
  onOpenRepo,
}) {
  const end = useRef(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, isSending]);

  const sent = messagesSent(messages);
  const name = userProfile?.full_name || user?.user_metadata?.full_name || "You";
  const avatar = userProfile?.avatar_url || user?.user_metadata?.avatar_url || null;

  return (
    <div className="flex flex-col gap-7 pb-6">
      {sent < messages.length && (
        <p role="note" className={`text-center text-xs text-[var(--l-muted)] ${home.mono}`}>
          Scout sees only the latest {sent} of these {messages.length} messages (at most {CHAT_WINDOW.messages} messages and{" "}
          {formatNumber(CHAT_WINDOW.characters)} characters), so it may not remember the start of this conversation.
        </p>
      )}
      {messages.map((m, i) => {
        const mine = m.role === "user";
        return (
          <article key={m.id || i} className={`${styles.rise} group ${mine ? "" : "border-t border-[var(--l-line)] pt-6"}`} aria-label={mine ? "You" : "Scout"}>
            <div className={`mb-2.5 flex items-center gap-2 text-xs text-[var(--l-muted)] ${home.mono}`}>
              {mine ? (
                avatar ? (
                  <Image src={avatar} alt="" width={22} height={22} className="h-[22px] w-[22px] rounded-full object-cover" />
                ) : (
                  <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-gradient-to-br from-[#a371f7] to-[#6e40c9] text-[10px] font-semibold text-[#0d1117]">
                    {profileInitials(name, user?.email)}
                  </span>
                )
              ) : (
                <Scout width={30} body={SCOUT_PURPLE} title="" />
              )}
              <span className="font-semibold">{mine ? "You" : "Scout"}</span>
              {m.edited && <span>· edited</span>}
            </div>

            {editingMessageId === m.id ? (
              <div>
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  autoFocus
                  aria-label="Edit message"
                  className="min-h-[100px] w-full rounded-[var(--l-radius-sm)] border border-[var(--l-blue)] bg-[var(--l-bg-deep)] p-3 text-[15px] outline-none"
                />
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => onEdit(m.id)} className={`h-8 rounded-[var(--l-radius-sm)] bg-[var(--l-accent)] px-3 text-[13px] font-semibold text-white ${home.focusRing}`}>
                    Save
                  </button>
                  <button type="button" onClick={() => setEditingMessageId(null)} className={`h-8 rounded-[var(--l-radius-sm)] border border-[var(--l-line)] px-3 text-[13px] ${home.focusRing}`}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : mine ? (
              <p className="whitespace-pre-wrap text-[17px] font-medium leading-relaxed">{m.content}</p>
            ) : (
              <Answer content={m.content} onOpenInCanvas={onOpenInCanvas} onOpenRepo={onOpenRepo} />
            )}

            {editingMessageId !== m.id && (
              <div className="mt-2 flex flex-wrap gap-1 opacity-100 transition-opacity md:opacity-0 md:focus-within:opacity-100 md:group-hover:opacity-100">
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
                <Action label="Delete" onClick={() => onDelete(m.id)}>
                  <TrashIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </Action>
              </div>
            )}
          </article>
        );
      })}
      {isSending && (
        <article className={`${styles.rise} border-t border-[var(--l-line)] pt-6`} aria-label="Scout is answering" aria-busy="true">
          <div className={`mb-2.5 flex items-center gap-2 text-xs text-[var(--l-muted)] ${home.mono}`}>
            <Scout width={30} body={SCOUT_PURPLE} title="" />
            <span className="font-semibold">Scout</span>
            <span>is digging…</span>
          </div>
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
      <Scout width={84} body={SCOUT_PURPLE} title="" />
      <h1 className={`mt-6 text-3xl font-bold tracking-[-0.035em] sm:text-4xl ${home.display}`}>
        What are you <span className={home.gradientText}>building</span>?
      </h1>
      <p className="mt-3 text-[15px] text-[var(--l-muted)]">Describe it in plain words. Scout finds the repositories and explains the trade-offs.</p>
      <div className="mt-7 w-full text-left">{composer}</div>
      <div className="mt-4 grid w-full gap-2.5 text-left sm:grid-cols-2">
        {STARTERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onStarter(s)}
            className={`${home.card} px-4 py-3.5 text-left text-sm hover:border-[var(--l-muted)] ${home.focusRing}`}
          >
            <span className="text-[var(--l-green)]">❯</span> {s}…
          </button>
        ))}
      </div>
    </div>
  );
}
