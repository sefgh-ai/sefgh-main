"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import landing from "@/components/landing/landing.module.css";

/** Copies a colour's hex value and says whether it worked. */
export default function CopyHex({ hex, name }) {
  const [state, setState] = useState("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(hex);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2000);
  };
  const Icon = state === "copied" ? CheckIcon : CopyIcon;
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${name} (${hex})`}
      className={`inline-flex items-center gap-1.5 rounded-[var(--l-radius-sm)] border border-[var(--l-line)] px-2 py-1 text-[12px] text-[var(--l-muted)] hover:text-[var(--l-ink)] ${landing.focusRing}`}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : "Copy"}</span>
    </button>
  );
}
