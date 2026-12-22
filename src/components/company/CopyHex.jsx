"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "@phosphor-icons/react";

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
      className="ui-btn ui-btn-secondary h-7 gap-1.5 rounded-lg px-2.5 text-[12px] font-medium"
    >
      <Icon aria-hidden="true" className={`h-3.5 w-3.5 ${state === "copied" ? "text-[var(--l-green)]" : ""}`} />
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : "Copy"}</span>
    </button>
  );
}
