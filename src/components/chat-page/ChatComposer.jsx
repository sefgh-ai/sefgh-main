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
// not defined, so they use the matte palette from globals.css.
const menuClass = "dark border-matte-line bg-matte-raised text-matte-ink shadow-float";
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

  const item = "gap-2.5 rounded-lg py-2 text-[14px] text-matte-text focus:bg-matte-hover focus:text-matte-ink";

  return (
    <div className="rounded-[var(--l-radius)] border border-[var(--l-edge)] bg-[var(--l-surface)] px-3 pb-2.5 pt-3.5 transition-colors duration-150 has-[textarea:focus]:border-[var(--l-focus)]">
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
        className="block max-h-[220px] w-full resize-none bg-transparent px-1.5 text-[15px] leading-relaxed text-[var(--l-ink)] outline-none placeholder:text-[var(--l-quiet)] disabled:text-[var(--l-quiet)]"
      />
      <div className="mt-3 flex items-center gap-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="More actions"
              className="ui-icon-btn"
            >
              <PlusIcon className="h-[18px] w-[18px]" aria-hidden="true" />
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
            <DropdownMenuSeparator className="bg-matte-line" />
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
            <DropdownMenuSeparator className="bg-matte-line" />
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
          className={`ui-icon-btn ${recording ? "!bg-matte-danger-tint !text-matte-danger" : ""}`}
        >
          {recording ? <MicrophoneSlashIcon className="h-[18px] w-[18px]" aria-hidden="true" /> : <MicrophoneIcon className="h-[18px] w-[18px]" aria-hidden="true" />}
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Model: ${model}`}
              className={`ui-chip ml-auto h-9 text-xs ${home.mono}`}
            >
              {model}
              <CaretDownIcon className="h-3 w-3" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end" className={`${styles.menu} w-48 ${menuClass}`}>
            <DropdownMenuLabel className={`text-[11px] font-medium uppercase tracking-[0.06em] text-matte-quiet ${home.mono}`}>Model</DropdownMenuLabel>
            {CHAT_MODELS.map((m) => (
              <DropdownMenuItem key={m} className={`${item} ${m === model ? "text-matte-ink" : ""}`} onClick={() => onModel(m)}>
                <span className="flex-1">{m}</span>
                {m === model && <CheckIcon className="h-4 w-4 text-matte-sage" aria-hidden="true" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          onClick={send}
          disabled={!value.trim() || sending}
          aria-label="Send"
          aria-busy={sending}
          className="ui-btn ui-btn-primary h-9 w-9 rounded-[11px] px-0"
        >
          {sending ? <CircleNotchIcon className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowUpIcon className="h-4 w-4" weight="bold" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
