"use client";

import { useEffect, useRef } from "react";
import styles from "./auth.module.css";

// AUTH-002 (the owner's pick, 2026-12-07): the Login and Signup background is
// a moving ASCII field, in the same language as the other redesigned pages'
// ASCII backdrop. A wave of characters, dusk blue to violet to botanical green
// from top to bottom (softened to the matte palette in MATTE-002), drawn on a canvas across the left of the page and faded out by the
// mask in auth.module.css before the form. About 24 frames a second; it
// pauses while the tab is hidden and draws one still frame with reduced
// motion. Nothing renders on the server, so hydration is unaffected.

const CHARS = " .·:-=+*#%@".split("");
const CELL_W = 10;
const CELL_H = 16;
const FPS = 24;
// Only the left of the page is drawn; the mask hides the rest anyway.
const COVER = 0.62;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// A canvas cannot read the CSS variables.
const BLUE = hex("#7c8fb2");
const PURPLE = hex("#9286c4");
const GREEN = hex("#6a9a81");
const mix = (a, b, t) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(",")})`;
const colourAt = (ny) => (ny < 0.5 ? mix(BLUE, PURPLE, ny * 2) : mix(PURPLE, GREEN, (ny - 0.5) * 2));

export default function AsciiField() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (t) => {
      ctx.clearRect(0, 0, width, height);
      ctx.font = `13px ${getComputedStyle(canvas).fontFamily || "monospace"}`;
      ctx.textBaseline = "top";
      const cols = Math.ceil((width * COVER) / CELL_W);
      const rows = Math.ceil(height / CELL_H);
      for (let y = 0; y < rows; y++) {
        const ny = y / rows;
        const colour = colourAt(ny);
        for (let x = 0; x < cols; x++) {
          const nx = x / cols;
          const wave = (Math.sin(nx * 6 + t * 0.6) + Math.sin(ny * 5 - t * 0.45) + Math.sin((nx + ny) * 4 + t * 0.3)) / 3;
          const k = Math.max(0, (wave + 0.55) / 1.4);
          const index = Math.min(CHARS.length - 1, Math.floor(k * CHARS.length));
          if (index === 0) continue;
          ctx.globalAlpha = 0.3 + k * 0.6;
          ctx.fillStyle = colour;
          ctx.fillText(CHARS[index], x * CELL_W, y * CELL_H);
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (ms) => {
      frame = requestAnimationFrame(loop);
      if (document.hidden || ms - last < 1000 / FPS) return;
      last = ms;
      draw(ms / 1000);
    };

    size();
    const onResize = () => {
      size();
      if (reduce) draw(0);
    };
    window.addEventListener("resize", onResize);
    // Draw once the mono font is ready, so the first frame uses it.
    (document.fonts?.ready ?? Promise.resolve()).then(() => {
      draw(0);
      if (!reduce) frame = requestAnimationFrame(loop);
    });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className={styles.backdrop} aria-hidden="true">
      <canvas ref={ref} className={styles.canvas} />
      <div className={styles.shade} />
    </div>
  );
}
