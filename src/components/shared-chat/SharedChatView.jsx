"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowClockwiseIcon, ChatCircleIcon, LinkSimpleIcon, ShareNetworkIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { fetchWithSession } from "@/lib/supabase/session-fetch";
import { SefghGlyph, Scout } from "@/components/brand/SefghMark";
import { SCOUT_PURPLE } from "@/components/landing/palette";
import { Answer } from "@/components/chat-page/ChatMessages";
import chatStyles from "@/components/chat-page/chat.module.css";
import home from "@/components/home/home.module.css";
import { copyLink, shareDetails, shareLoadState, shareMessages, shareOnward, shareTitle, turnLabel } from "@/lib/shared-chat/shared-chat-view";

const btn = `inline-flex h-9 items-center gap-2 rounded-[var(--l-radius-sm)] border border-[var(--l-line)] px-3 text-[13px] font-semibold hover:border-[var(--l-muted)] ${home.focusRing}`;
const go = `inline-flex h-9 items-center gap-2 rounded-[var(--l-radius-sm)] bg-[var(--l-accent)] px-3.5 text-[13px] font-semibold text-white hover:bg-[var(--l-accent-hover)] disabled:opacity-60 ${home.focusRing}`;

/**
 * The shared-chat page (/s/[token], SHARED-001) on the owner's picks: V1
 * Reader (one column, actions in the header) and S2 (Copy link and one Share
 * button that opens the device's share sheet). Visitors are often signed
 * out, so there is no app rail. The data calls are the old page's:
 * GET /api/share/[token] and POST /api/share/[token]/fork, both in Go.
 */
export default function SharedChatView({ token, fontClassName = "" }) {
  const router = useRouter();
  const [state, setState] = useState("loading");
  const [share, setShare] = useState(null);
  const [forking, setForking] = useState(false);

  const load = useCallback(async () => {
    setState("loading");
    let status = 0;
    try {
      // With the bearer, Go still recognises the owner's own private link.
      const res = await fetchWithSession(`/api/share/${encodeURIComponent(token)}`);
      status = res.status;
      if (res.ok) {
        const json = await res.json();
        setShare(json.share);
      }
    } catch {
      status = 0;
    }
    setState(shareLoadState(status));
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const url = () => window.location.href;
  const title = shareTitle(share);

  const onCopy = async () => {
    if (await copyLink(url())) toast.success("Link copied");
    else toast.error("Couldn't copy the link", { description: "Copy it from the address bar instead." });
  };

  const onShare = async () => {
    const result = await shareOnward({ url: url(), title });
    if (result === "copied") toast.success("Link copied");
    if (result === "failed") toast.error("Couldn't share the link", { description: "Copy it from the address bar instead." });
  };

  // R-257: the copy opens in Chat, not an empty new chat.
  const onContinue = async () => {
    setForking(true);
    try {
      const res = await fetchWithSession(`/api/share/${encodeURIComponent(token)}/fork`, { method: "POST" });
      if (res.status === 401) {
        router.push(`/login?returnTo=${encodeURIComponent(`/s/${token}`)}`);
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Couldn't copy this conversation");
      toast.success("Copied into your chats");
      router.push(json.conversationId ? `/chat?c=${encodeURIComponent(json.conversationId)}` : "/chat");
    } catch (error) {
      toast.error(error.message);
      setForking(false);
    }
  };

  const ready = state === "ready";
  const messages = ready ? shareMessages(share) : [];

  return (
    <main className={`dark ${home.root} ${fontClassName} min-h-[100dvh] bg-[var(--l-bg)] text-[var(--l-ink)]`}>
      <header className="sticky top-0 z-20 flex h-[60px] items-center gap-3 border-b border-[var(--l-line)] bg-[var(--l-bg)] px-4 sm:px-8">
        <Link href="/" className={`flex items-center gap-2.5 rounded-md ${home.focusRing}`} aria-label="SEFGH home">
          <SefghGlyph size={24} />
          <span className={`text-lg font-bold tracking-[-0.03em] ${home.display}`}>sefgh</span>
        </Link>
        <span className={`hidden text-[13px] text-[var(--l-muted)] sm:inline ${home.mono}`}>/ shared conversation</span>
        <span className="flex-1" />
        {ready && (
          <>
            <button type="button" onClick={onCopy} className={btn} aria-label="Copy link">
              <LinkSimpleIcon className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Copy link</span>
            </button>
            <button type="button" onClick={onShare} className={btn} aria-label="Share">
              <ShareNetworkIcon className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button type="button" onClick={onContinue} disabled={forking} className={go}>
              <ChatCircleIcon className="h-4 w-4" aria-hidden="true" />
              {forking ? "Copying…" : <><span className="hidden sm:inline">Continue in Scout</span><span className="sm:hidden">Continue</span></>}
            </button>
          </>
        )}
      </header>

      <div className="mx-auto w-full max-w-[760px] px-5 py-10 sm:py-12">
        {state === "loading" && <Skeleton />}

        {state === "missing" && (
          <Problem tone="var(--l-muted)" title="This link doesn't work" text="It may have been revoked by the person who shared it, or the address is wrong.">
            <Link href="/chat" className={go}>Ask Scout yourself</Link>
            <Link href="/" className={btn}>Home</Link>
          </Problem>
        )}
        {state === "private" && (
          <Problem tone="#d29922" title="This link is private" text="You made this share private, so it only opens for you in Chat. Make it public from the conversation's Share menu to let others see it.">
            <Link href="/chat" className={go}>Open Chat</Link>
          </Problem>
        )}
        {state === "error" && (
          <Problem tone="#f85149" title="Couldn't load this conversation" text="Something went wrong on our side. The link itself is fine; try again in a moment.">
            <button type="button" onClick={load} className={go}>
              <ArrowClockwiseIcon className="h-4 w-4" aria-hidden="true" /> Retry
            </button>
            <Link href="/" className={btn}>Home</Link>
          </Problem>
        )}

        {ready && (
          <>
            <p className={`text-[11px] uppercase tracking-[0.06em] text-[var(--l-muted)] ${home.mono}`}>Shared conversation · {shareDetails(share)}</p>
            <h1 className={`mt-3 text-[28px] font-bold leading-tight tracking-[-0.035em] sm:text-[32px] ${home.display}`}>{title}</h1>
            {share?.summary && <p className="mt-3 text-[15px] leading-relaxed text-[var(--l-muted)]">{share.summary}</p>}
            <p className="mt-3 text-sm leading-relaxed text-[var(--l-muted)]">
              A snapshot someone shared from SEFGH. Continue it to get your own copy in Chat; the person who shared it can revoke the link at any time.
            </p>

            <div className="mt-9 flex flex-col gap-7">
              {messages.length === 0 && <p className="text-sm text-[var(--l-muted)]">This snapshot has no messages.</p>}
              {messages.map((m, i) => {
                const asked = m.role === "user";
                return (
                  <article key={m.id || i} className={asked ? "" : "border-t border-[var(--l-line)] pt-6"} aria-label={turnLabel(m.role)}>
                    <div className={`mb-2.5 flex items-center gap-2 text-xs text-[var(--l-muted)] ${home.mono}`}>
                      {asked ? (
                        <span className="grid h-[22px] w-[22px] place-items-center rounded-md bg-[rgba(88,166,255,0.14)] text-[11px] font-bold text-[var(--l-blue)]" aria-hidden="true">?</span>
                      ) : (
                        <Scout width={30} body={SCOUT_PURPLE} title="" />
                      )}
                      <span className="font-semibold">{turnLabel(m.role)}</span>
                    </div>
                    {asked ? (
                      <p className="whitespace-pre-wrap text-[17px] font-medium leading-relaxed">{m.content}</p>
                    ) : (
                      <Answer content={m.content} onOpenRepo={(repo) => repo?.full_name && router.push(`/repo/${repo.full_name}`)} />
                    )}
                  </article>
                );
              })}
            </div>

            <div className={`${home.card} mt-12 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center`}>
              <div className="flex-1">
                <p className={`text-lg font-bold tracking-[-0.03em] ${home.display}`}>Pick up where this left off</p>
                <p className="mt-1 text-sm text-[var(--l-muted)]">Continue makes your own copy in Chat, so you can ask Scout follow-ups.</p>
              </div>
              <button type="button" onClick={onContinue} disabled={forking} className={go}>
                <ChatCircleIcon className="h-4 w-4" aria-hidden="true" />
                {forking ? "Copying…" : "Continue in Scout"}
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function Problem({ tone, title, text, children }) {
  return (
    <section className={`${home.card} ${chatStyles.rise} flex flex-col gap-3 p-7`} role="alert">
      <WarningCircleIcon className="h-8 w-8" style={{ color: tone }} aria-hidden="true" />
      <h1 className={`text-xl font-bold tracking-[-0.03em] ${home.display}`}>{title}</h1>
      <p className="text-sm leading-relaxed text-[var(--l-muted)]">{text}</p>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the shared conversation" className="animate-pulse motion-reduce:animate-none">
      <div className="h-3 w-48 rounded bg-[var(--l-line)]" />
      <div className="mt-4 h-8 w-3/4 rounded-md bg-[var(--l-line)]" />
      <div className="mt-10 h-3 w-full rounded bg-[var(--l-line)] opacity-60" />
      <div className="mt-3 h-3 w-5/6 rounded bg-[var(--l-line)] opacity-60" />
      <div className="mt-3 h-3 w-2/3 rounded bg-[var(--l-line)] opacity-60" />
    </div>
  );
}
