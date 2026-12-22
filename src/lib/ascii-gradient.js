// ASCII gradient (MATTE-001, owner 2026-11-15): the app background is the
// Commit mesh drawn in characters instead of a blurred glow. Each cell's
// character gets denser and its colour stronger where the mesh is brighter.

// Lightest to densest. A space leaves the cell as plain background.
export const ASCII_RAMP = " .·:-=+*#";

// Dusk blue top-left, violet top-right, botanical green along the bottom: the
// Commit mesh in the matte palette's softer hues (MATTE-002).
// x and y are 0..1 across the area; strength is the glow at the centre.
const GLOWS = [
  { x: 0.15, y: 0.2, rx: 0.7, ry: 0.75, rgb: [124, 143, 178], strength: 1 },
  { x: 0.9, y: 0.35, rx: 0.6, ry: 0.7, rgb: [146, 134, 196], strength: 0.95 },
  { x: 0.5, y: 1.0, rx: 0.7, ry: 0.55, rgb: [106, 154, 129], strength: 0.75 },
];

/**
 * The character and colour for one cell, or null for an empty cell.
 * `u` and `v` are the cell's position, 0..1 across and down. `gain` makes
 * a small area (the Profile cover band) denser than the page background.
 */
export function asciiCell(u, v, gain = 1) {
  let total = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  for (const glow of GLOWS) {
    const dx = (u - glow.x) / glow.rx;
    const dy = (v - glow.y) / glow.ry;
    const w = glow.strength * Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy)) ** 1.6;
    total += w;
    r += glow.rgb[0] * w;
    g += glow.rgb[1] * w;
    b += glow.rgb[2] * w;
  }
  total *= gain;
  r *= gain;
  g *= gain;
  b *= gain;
  if (total <= 0.02) return null;
  const level = Math.min(ASCII_RAMP.length - 1, Math.floor(Math.min(1, total) * ASCII_RAMP.length));
  const char = ASCII_RAMP[level];
  if (char === " ") return null;
  return {
    char,
    color: `rgb(${Math.round(r / total)}, ${Math.round(g / total)}, ${Math.round(b / total)})`,
    // Faint enough that text and cards on top stay the focus.
    alpha: Math.min(0.7, 0.2 + total * 0.5),
  };
}
