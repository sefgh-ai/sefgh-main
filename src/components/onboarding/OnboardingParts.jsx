"use client";

import { CaretLeftIcon, CheckIcon, RobotIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// What the five steps share, so a choice looks and behaves the same in each.

/** The assistant's line at the top of a step, with an optional quieter note. */
export function StepMessage({ children, note }) {
  return (
    <div className="flex gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-matte-lilac-tint text-matte-lilac" aria-hidden="true">
        <RobotIcon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 rounded-[var(--matte-r-control)] bg-matte-surface p-3 sm:p-4">
        <p className="text-sm text-matte-ink">{children}</p>
        {note && <p className="mt-1 text-xs text-matte-text sm:text-[13px]">{note}</p>}
      </div>
    </div>
  );
}

/**
 * One option as a card. Selected is a lighter fill, a clear edge and a sage
 * check, never the check's colour alone. The check keeps its place while
 * hidden, so selecting never moves the text.
 */
export function ChoiceCard({ selected, onSelect, icon: Icon, label, description, compact = false, className }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "relative w-full rounded-[var(--matte-r-control)] border p-3 text-left transition-colors duration-150",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matte-focus",
        selected
          ? "border-matte-edge bg-matte-selected"
          : "border-matte-line bg-matte-surface hover:bg-matte-hover active:bg-matte-selected",
        className
      )}
    >
      <span className={cn("flex min-w-0 gap-3 pr-5", description && !compact ? "items-start" : "items-center")}>
        {Icon && <Icon className={cn("h-[18px] w-[18px] shrink-0", selected ? "text-matte-ink" : "text-matte-quiet")} aria-hidden="true" />}
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-medium leading-snug text-matte-ink sm:text-sm">{label}</span>
          {description && <span className="mt-0.5 block text-xs leading-snug text-matte-text">{description}</span>}
        </span>
      </span>
      <CheckIcon
        className={cn("absolute right-3 top-3.5 h-3.5 w-3.5 text-matte-sage", !selected && "invisible")}
        weight="bold"
        aria-hidden="true"
      />
    </button>
  );
}

/** One option as a chip, for long lists. */
export function ChoiceChip({ selected, onSelect, children }) {
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} className={cn("ui-chip h-8 px-2.5 text-xs", selected && "ui-chip-on")}>
      {selected && <CheckIcon className="h-3 w-3 text-matte-sage" weight="bold" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function StepLabel({ children, htmlFor }) {
  const Tag = htmlFor ? "label" : "p";
  return (
    <Tag htmlFor={htmlFor} className="block text-sm font-medium text-matte-ink">
      {children}
    </Tag>
  );
}

/** How many are picked, once any are. */
export function StepCount({ children }) {
  return <p className="text-xs text-matte-quiet">{children}</p>;
}

/**
 * Back on the left when there is a step before, the step's own action on the
 * right. It stays in view while a long step scrolls behind it.
 */
export function StepNav({ onBack, children }) {
  return (
    <div className={cn(
        "sticky -bottom-4 -mx-4 -mb-4 flex min-h-[60px] items-center border-t border-matte-line bg-matte-raised px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6",
        onBack ? "justify-between" : "justify-end"
      )}>
      {onBack && (
        <Button onClick={onBack} variant="ghost" className="-ml-2 text-matte-text">
          <CaretLeftIcon aria-hidden="true" />
          Back
        </Button>
      )}
      {children}
    </div>
  );
}
