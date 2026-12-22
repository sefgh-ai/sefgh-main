"use client";

import { Canvas } from "@/components/Canvas";
import styles from "./chat.module.css";

/**
 * S1 (CHAT-001): the canvas beside the chat. It grows from the right while
 * the chat column narrows (320 ms open, 220 ms close; see chat.module.css),
 * and is reserved for explicitly opened code. Its content
 * stays mounted while it closes, so the slide-out shows what was there.
 * On phones it covers the screen.
 */
export default function ChatPanel({ open, code, codeKey, language, onCodeChange, onClose }) {
  return (
    <aside className={`${styles.panel} ${open ? `${styles.panelOpen} border-l border-[var(--l-line)]` : ""} bg-[var(--l-surface)]`} aria-label="Canvas" aria-hidden={!open} inert={!open}>
      <div className={`${styles.panelInner} flex flex-col`}>
        <div className="min-h-0 flex-1">
          {code !== null && <Canvas key={codeKey} content={code} onChange={onCodeChange} onClose={onClose} initialLanguage={language} />}
        </div>
      </div>
    </aside>
  );
}
