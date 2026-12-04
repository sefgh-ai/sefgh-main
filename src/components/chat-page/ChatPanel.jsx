"use client";

import { Canvas } from "@/components/Canvas";
import { CodeExplorer } from "@/components/CodeExplorer";
import home from "@/components/home/home.module.css";
import styles from "./chat.module.css";

/**
 * S1 (CHAT-001): the canvas beside the chat. It grows from the right while
 * the chat column narrows (320 ms open, 220 ms close; see chat.module.css),
 * and holds the code Canvas and the opened repository as tabs. Its content
 * stays mounted while it closes, so the slide-out shows what was there.
 * On phones it covers the screen.
 */
export default function ChatPanel({ open, tab, onTab, code, codeKey, language, onCodeChange, repo, onClose, onCloseRepo }) {
  const hasCode = code !== null;
  const hasRepo = Boolean(repo);
  const show = tab === "repo" && hasRepo ? "repo" : hasCode ? "code" : hasRepo ? "repo" : null;

  return (
    <aside className={`${styles.panel} ${open ? `${styles.panelOpen} border-l border-[var(--l-line)]` : ""} bg-[var(--l-surface)]`} aria-label="Canvas" aria-hidden={!open} inert={!open}>
      <div className={`${styles.panelInner} flex flex-col`}>
        {hasCode && hasRepo && (
          <div className="flex items-center gap-2 border-b border-[var(--l-line)] px-3 py-2">
            <div className={home.tabs} role="tablist" aria-label="Canvas content">
              {[
                ["code", "Code"],
                ["repo", "Repository"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={show === value}
                  onClick={() => onTab(value)}
                  className={`${home.tab} ${show === value ? home.tabOn : ""} ${home.focusRing}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="min-h-0 flex-1">
          {show === "code" && <Canvas key={codeKey}content={code} onChange={onCodeChange} onClose={onClose} initialLanguage={language} />}
          {show === "repo" && <CodeExplorer repository={repo} onClose={hasCode ? onCloseRepo : onClose} />}
        </div>
      </div>
    </aside>
  );
}
