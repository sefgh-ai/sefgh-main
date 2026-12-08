import localFont from "next/font/local";

// The "Commit" direction's type (SEFGH design system): Space Mono for
// headlines, IBM Plex Sans for text, IBM Plex Mono for queries and code.
// Shared by the redesigned pages through the CSS variables below.
//
// FONTS-001 (R-255): the fonts are self-hosted from src/fonts/commit
// (latin subset, SIL Open Font License 1.1; see the README there) instead of
// next/font/google. Google Fonts began answering some build machines with
// "/l/font?kit=…&skey=…" links that Next 16.1.1's Turbopack cannot resolve,
// which failed every uncached Vercel build. Local files keep the build off
// the network and give the same output on every machine.
const commitDisplay = localFont({
  src: [
    { path: "../../fonts/commit/space-mono-latin-400.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/commit/space-mono-latin-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-landing-display",
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
  adjustFontFallback: false,
});
const commitBody = localFont({
  // One variable file covers every weight the pages use (400, 500, 600).
  src: [{ path: "../../fonts/commit/ibm-plex-sans-latin-variable.woff2", weight: "100 700", style: "normal" }],
  variable: "--font-landing-body",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});
const commitMono = localFont({
  src: [
    { path: "../../fonts/commit/ibm-plex-mono-latin-400.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/commit/ibm-plex-mono-latin-500.woff2", weight: "500", style: "normal" },
    { path: "../../fonts/commit/ibm-plex-mono-latin-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-landing-mono",
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
  adjustFontFallback: false,
});

export const commitFontClassName = `${commitDisplay.variable} ${commitBody.variable} ${commitMono.variable}`;
