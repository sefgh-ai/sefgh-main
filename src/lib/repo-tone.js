// Keep the search monogram, Home and the opened repository on the same palette.
export const TONES = {
  violet: "#a371f7", blue: "#58a6ff", green: "#3fb950", amber: "#ffa657", rose: "#f778ba",
};
const names = Object.keys(TONES);

export function repoTone(name = "") {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return names[hash % names.length];
}
