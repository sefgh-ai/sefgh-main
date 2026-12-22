// Keep the search monogram, Home and the opened repository on the same palette.
// Each family is a near-black tile and the calm monogram on it (8.6:1 or more).
export const TONES = {
  violet: { fill: "#221f2e", ink: "#c3bcdd" },
  blue: { fill: "#1a222c", ink: "#afc0d2" },
  green: { fill: "#192820", ink: "#aecab7" },
  amber: { fill: "#2a231a", ink: "#d6c0a0" },
  rose: { fill: "#2a1e24", ink: "#d8b7c4" },
};
const names = Object.keys(TONES);

export function repoTone(name = "") {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return names[hash % names.length];
}
