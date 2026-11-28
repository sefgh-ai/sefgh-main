"use client";

import { useEffect, useRef } from "react";
import { asciiCell } from "@/lib/ascii-gradient";
import styles from "./home.module.css";

const CELL_W = 9;
const CELL_H = 15;

/**
 * The app's ASCII gradient background (MATTE-001). A fixed canvas behind the
 * page, drawn once and again only when the window is resized, so it costs
 * nothing while scrolling. The rail and top bar sit above it on the same
 * solid ground, and cards stay opaque.
 */
export default function AsciiBackdrop() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const fontFamily = getComputedStyle(canvas).fontFamily || "monospace";
    let frame = 0;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.font = `12px ${fontFamily}`;
      ctx.textBaseline = "top";
      const cols = Math.ceil(width / CELL_W);
      const rows = Math.ceil(height / CELL_H);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const cell = asciiCell(x / cols, y / rows);
          if (!cell) continue;
          ctx.globalAlpha = cell.alpha;
          ctx.fillStyle = cell.color;
          ctx.fillText(cell.char, x * CELL_W, y * CELL_H);
        }
      }
      ctx.globalAlpha = 1;
    };

    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    draw();
    // Redraw once the mono font has loaded, so the first frame's fallback
    // glyphs are replaced.
    document.fonts?.ready.then(onResize).catch(() => {});
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none fixed inset-0 z-0 h-screen w-screen ${styles.mono}`} />;
}
