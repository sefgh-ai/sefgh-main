"use client";

import { useLayoutEffect, useRef } from "react";
import {
  ArrowUpIcon,
  BrainIcon,
  CaretDownIcon,
  CheckIcon,
  CircleNotchIcon,
  CodeIcon,
  FlaskIcon,
  GithubLogoIcon,
  GlobeIcon,
  LightningIcon,
  MagicWandIcon,
  MicrophoneIcon,
  MicrophoneSlashIcon,
  PlusIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CHAT_MODELS } from "@/lib/chat/chat-view";
import home from "@/components/home/home.module.css";
import styles from "./chat.module.css";

// Menus render in a portal outside the page root, where the --l-* tokens are
// not defined, so they take the Commit colours directly.
const menuClass = "dark border-[#30363d] bg-[#151b23] text-[#e6edf3]";
const soon = (name) => () => toast.info(name, { description: "Coming soon" });

/**
 * I2 (CHAT-001): the input box. + opens the menu (upward, with the menu
 * motion); the model picker and Send sit on the right. Enter sends,
 * Shift+Enter makes a new line. The menu keeps the old page's actions, and
 * the ones that were "Coming soon" there still say so.
 */
export default function ChatComposer({
  value,
  onChange,
  onSend,
  sending,
  placeholder = "Reply to Scout…",
  model,
  onModel,
  canvasOpen,
  onToggleCanvas,
  onGithubSearch,
  recording,
  onVoice,
  autoFocus = false,
}) {
  const box = useRef(null);
  // Grow with the text, up to about eight lines.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [value]);

  const send = () => {
    if (value.trim() && !sending) onSend();
  };

  const item = "gap-2.5 py-2 text-[14px] focus:bg-[#0d1117] focus:text-[#e6edf3]";

  return (
    <div className="rounded-[14px] border border-[var(--l-line)] bg-[var(--l-surface)] px-3.5 pb-2.5 pt-3 focus-within:border-[var(--l-muted)]">
      <textarea
        ref={box}
        rows={1}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
        placeholder={placeholder}
        aria-label="Message Scout"
        disabled={sending}
        className="block max-h-[220px] w-full resize-none bg-transparent px-0.5 text-[15px] leading-relaxed text-[var(--l-ink)] outline-none placeholder:text-[var(--l-muted)]"
      />
      <div className="mt-2.5 flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="More actions"
              className={`grid h-8 w-8 place-items-center rounded-[var(--l-radius-sm)] border border-[var(--l-line)] text-[var(--l-ink)] hover:border-[var(--l-muted)] ${home.focusRing}`}
            >
              <PlusIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" sideOffset={10} className={`${styles.menu} w-64 ${menuClass}`}>
            <DropdownMenuItem className={item} onClick={soon("Attach a repository")}>
              <UploadSimpleIcon className="h-4 w-4" /> Attach a repository
            </DropdownMenuItem>
            <DropdownMenuItem className={item} onClick={onGithubSearch}>
              <GithubLogoIcon className="h-4 w-4" /> GitHub search
            </DropdownMenuItem>
            <DropdownMenuItem className={item} onClick={soon("Enhance my prompt")}>
              <MagicWandIcon className="h-4 w-4" /> Enhance my prompt
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-[#30363d]" />
            <DropdownMenuItem className={item} onClick={soon("Quick answer")}>
              <LightningIcon className="h-4 w-4" /> Quick answer
            </DropdownMenuItem>
            <DropdownMenuItem className={item} onClick={soon("Think longer")}>
              <BrainIcon className="h-4 w-4" /> Think longer
            </DropdownMenuItem>
            <DropdownMenuItem className={item} onClick={soon("Deep research")}>
              <FlaskIcon className="h-4 w-4" /> Deep research
            </DropdownMenuItem>
            <DropdownMenuItem className={item} onClick={soon("Web search")}>
              <GlobeIcon className="h-4 w-4" /> Web search
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-[#30363d]" />
            <DropdownMenuItem className={item} onClick={onToggleCanvas}>
              {canvasOpen ? <XIcon className="h-4 w-4" /> : <CodeIcon className="h-4 w-4" />}
              {canvasOpen ? "Close canvas" : "Open canvas"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          onClick={onVoice}
          disabled={sending}
          aria-label={recording ? "Stop voice input" : "Voice input"}
          aria-pressed={recording}
          className={`grid h-8 w-8 place-items-center rounded-[var(--l-radius-sm)] ${recording ? "text-[#f85149]" : "text-[var(--l-muted)] hover:text-[var(--l-ink)]"} ${home.focusRing}`}
        >
          {recording ? <MicrophoneSlashIcon className="h-4 w-4" aria-hidden="true" /> : <MicrophoneIcon className="h-4 w-4" aria-hidden="true" />}
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Model: ${model}`}
              className={`ml-auto inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--l-line)] bg-[var(--l-bg-deep)] px-3 text-xs text-[var(--l-muted)] hover:text-[var(--l-ink)] ${home.mono} ${home.focusRing}`}
            >
              {model}
              <CaretDownIcon className="h-3 w-3" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end" className={`${styles.menu} w-48 ${menuClass}`}>
            <DropdownMenuLabel className={`text-[11px] uppercase tracking-[0.06em] text-[#9198a1] ${home.mono}`}>Model</DropdownMenuLabel>
            {CHAT_MODELS.map((m) => (
              <DropdownMenuItem key={m} className={item} onClick={() => onModel(m)}>
                <span className="flex-1">{m}</span>
                {m === model && <CheckIcon className="h-4 w-4 text-[#3fb950]" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          onClick={send}
          disabled={!value.trim() || sending}
          aria-label="Send"
          className={`grid h-8 w-8 place-items-center rounded-[9px] bg-[var(--l-accent)] text-white hover:bg-[var(--l-accent-hover)] disabled:opacity-40 ${home.focusRing}`}
        >
          {sending ? <CircleNotchIcon className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowUpIcon className="h-4 w-4" weight="bold" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
