"use client";

import { useEffect, useRef } from "react";
import { asciiCell } from "@/lib/ascii-gradient";
import styles from "./home.module.css";

const CELL_W = 9;
const CELL_H = 15;

/** Draws the ASCII gradient onto `canvas` at `width` x `height` CSS pixels. */
export function drawAscii(canvas, width, height, gain = 1) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const fontFamily = getComputedStyle(canvas).fontFamily || "monospace";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.font = `12px ${fontFamily}`;
  ctx.textBaseline = "top";
  const cols = Math.ceil(width / CELL_W);
  const rows = Math.ceil(height / CELL_H);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = asciiCell(x / cols, y / rows, gain);
      if (!cell) continue;
      ctx.globalAlpha = cell.alpha;
      ctx.fillStyle = cell.color;
      ctx.fillText(cell.char, x * CELL_W, y * CELL_H);
    }
  }
  ctx.globalAlpha = 1;
}

// Redraws on resize and once the mono font has loaded, at most once a frame.
function useAsciiCanvas(ref, measure, gain) {
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    let frame = 0;
    const draw = () => {
      const { width, height } = measure(canvas);
      if (width > 0 && height > 0) drawAscii(canvas, width, height, gain);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    draw();
    document.fonts?.ready.then(schedule).catch(() => {});
    window.addEventListener("resize", schedule);
    const observer = typeof ResizeObserver === "function" && canvas.parentElement ? new ResizeObserver(schedule) : null;
    observer?.observe(canvas.parentElement);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
    };
  }, [ref, measure, gain]);
}

const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });
const parentBox = (canvas) => {
  const box = canvas.parentElement?.getBoundingClientRect();
  return { width: box?.width ?? 0, height: box?.height ?? 0 };
};

/**
 * The app's ASCII gradient background (MATTE-001). A fixed canvas behind the
 * page, drawn once and again only when the window is resized, so it costs
 * nothing while scrolling. The rail and top bar sit above it on the same
 * solid ground, and cards stay opaque.
 */
export default function AsciiBackdrop() {
  const ref = useRef(null);
  useAsciiCanvas(ref, viewport, 1);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none fixed inset-0 z-0 h-screen w-screen ${styles.mono}`} />;
}

/**
 * The same gradient filling its positioned parent, for a band such as the
 * Profile cover (PROFILE-001). `gain` makes it denser than the page.
 */
export function AsciiPanel({ gain = 1.25, className = "" }) {
  const ref = useRef(null);
  useAsciiCanvas(ref, parentBox, gain);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${styles.mono} ${className}`} />;
}
