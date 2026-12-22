"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Token-based input: a recessed field whose edge holds 3:1, so it can be found
 * without a fill, and whose focus replaces the edge rather than glowing.
 */
const Input = React.forwardRef(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base transition-colors duration-150",
        "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        "placeholder:text-quiet aria-[invalid=true]:border-destructive-text",
        "focus-visible:outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring",
        "disabled:cursor-not-allowed disabled:border-border disabled:text-quiet md:text-sm",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
