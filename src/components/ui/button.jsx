"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Every variant is expressed in theme tokens.
 *
 * Fills are flat and change by one tonal step on hover and press, so a button
 * never moves, grows or glows. One filled `default` per area; the rest are
 * `secondary`, `outline` or `ghost` (MATTE-002).
 */
const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg",
    "text-sm font-medium transition-colors duration-150",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    // Disabled is a flat neutral with readable text, not a faded colour.
    "disabled:pointer-events-none disabled:text-quiet",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-press disabled:bg-secondary",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive-hover disabled:bg-secondary",
        outline:
          "border border-border bg-card text-foreground hover:bg-secondary active:bg-accent",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-accent",
        ghost: "text-foreground hover:bg-secondary active:bg-accent",
        link: "text-link underline-offset-4 hover:text-foreground hover:underline",
        success: "bg-success text-success-foreground hover:bg-success/90 disabled:bg-secondary",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-[14px] px-6",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

const Button = React.forwardRef(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
