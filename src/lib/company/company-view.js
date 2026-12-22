// COMPANY-001: content and helpers for the company pages (C1 company rail).
// Pure, so the contract tests can run them.

/** Every company page, in the order the rail lists them. */
export const COMPANY_PAGES = [
  { href: "/about", label: "About" },
  { href: "/careers", label: "Careers" },
  { href: "/business", label: "For teams" },
  { href: "/pricing", label: "Pricing" },
  { href: "/brand", label: "Brand" },
  { href: "/links", label: "Links" },
  { href: "/download", label: "Download" },
  { href: "/versions", label: "Changelog" },
  // CONTENT-001 (owner's pick K2 Fold in): Blog and Research joined the rail.
  { href: "/blog", label: "Blog" },
  { href: "/research", label: "Research" },
];

/**
 * The changelog, newest first, written from the project's Git history (the
 * merged pull requests and task commits). Owner, 2026-12-08: "Remove what
 * isn't real"; this replaces the invented releases 1.0 to 3.0 (R-273).
 */
export const CHANGELOG = [
  {
    month: "December 2026",
    items: [
      "New design for profiles, chat, the API playground, Starred and History, Settings, Notifications, and Log in and Sign up.",
      "Shared conversations get a reader view: copy the link, share it, or continue the conversation in your own chat.",
      "Inline code in Scout's answers stays inside the sentence instead of breaking into a block.",
      "New design for the legal, support and company pages; the old Terms of Use address now opens the Terms page.",
      "Status shows live checks instead of fixed figures.",
      "The site's fonts are served from SEFGH itself.",
    ],
  },
  {
    month: "November 2026",
    items: [
      "New design for the landing page, Home, Search, repository pages and Trending.",
      "New icon set across the app.",
      "Scout can use any of several AI providers the service is set up with.",
    ],
  },
  {
    month: "October 2026",
    items: [
      "SEFGH's server moved, one part at a time, to a new backend written in Go.",
      "Repository pages, trending topics, comments, votes, ratings, videos, collections and shared conversations moved to the new backend.",
      "Groundwork for personal API keys, switched off until they are ready.",
    ],
  },
  {
    month: "September 2026",
    items: ["A design system with working light and dark modes."],
  },
];

/**
 * How to install SEFGH from the browser, by platform (owner, 2026-12-08:
 * "Say it runs in the browser"). There are no store apps; the site is
 * installable because it has a web app manifest and a service worker.
 */
export const INSTALL_STEPS = [
  { platform: "Chrome or Edge on a computer", steps: "Open SEFGH in the browser, then choose the install icon at the right of the address bar, or the browser menu's Install SEFGH." },
  { platform: "Safari on a Mac", steps: "Open SEFGH in Safari, then choose File › Add to Dock." },
  { platform: "Android", steps: "Open SEFGH in Chrome, then choose the menu › Install app (or Add to Home screen)." },
  { platform: "iPhone and iPad", steps: "Open SEFGH in Safari, then choose Share › Add to Home Screen." },
];

/** SEFGH's own logo files in /public/brand (R-275: no third-party marks). */
export const BRAND_LOGOS = [
  { name: "Glyph", file: "/brand/sefgh-glyph.svg", desc: "The star-nosed mark, for light backgrounds", width: 64, height: 64 },
  { name: "Glyph on dark", file: "/brand/sefgh-glyph-on-dark.svg", desc: "The same mark, brighter, for dark backgrounds", width: 64, height: 64, dark: true },
  { name: "App icon", file: "/brand/sefgh-icon.svg", desc: "Favicon, app icon and avatars", width: 64, height: 64, dark: true },
  { name: "Square icon", file: "/brand/sefgh-icon-square.svg", desc: "For places that round the corners themselves", width: 64, height: 64, dark: true },
  { name: "Scout", file: "/brand/scout.svg", desc: "The mascot, for 32 pixels wide and up", width: 124, height: 58 },
];

/**
 * The matte palette (MATTE-002). Each page token is an alias in
 * src/components/landing/landing.module.css of a value in src/app/globals.css;
 * the contract test follows the alias and checks that the hex stays in step.
 */
export const BRAND_COLORS = [
  { name: "Background", token: "--l-bg", hex: "#080809", use: "Page background, top bar and side rail" },
  { name: "Deepest black", token: "--l-bg-deep", hex: "#030304", use: "Code, table heads, inset areas" },
  { name: "Surface", token: "--l-surface", hex: "#101011", use: "Cards, lists and tables" },
  { name: "Raised surface", token: "--l-raised", hex: "#171719", use: "Menus, tooltips and dialogs" },
  { name: "Line", token: "--l-line", hex: "#292a2c", use: "Dividers and card edges" },
  { name: "Ink", token: "--l-ink", hex: "#f1f1f0", use: "Headings and main text" },
  { name: "Text", token: "--l-muted", hex: "#b4b5b8", use: "Secondary text" },
  { name: "Botanical green", token: "--l-accent", hex: "#3e745a", use: "Primary buttons" },
  { name: "Sage", token: "--l-green", hex: "#82b69a", use: "Current items and success" },
  { name: "Quiet blue", token: "--l-blue", hex: "#a5b7cb", use: "Links" },
  { name: "Lilac", token: "--l-purple", hex: "#cdc7e2", use: "Occasional emphasis" },
];

/** The Commit fonts (src/lib/fonts/commit). */
export const BRAND_FONTS = [
  { name: "Space Mono", use: "headings and the wordmark" },
  { name: "IBM Plex Sans", use: "body text" },
  { name: "IBM Plex Mono", use: "code, labels and figures" },
];

/**
 * SEFGH's accounts elsewhere, as the old Links page listed them. GitHub is
 * the organisation that holds this project; the others are not confirmed
 * (R-276, owner).
 */
export const SOCIAL_LINKS = [
  { name: "GitHub", description: "Check out our open source projects", url: "https://github.com/sefgh-ai" },
  { name: "Twitter / X", description: "Follow us for updates and tips", url: "https://twitter.com/sefgh_ai" },
  { name: "LinkedIn", description: "Connect with us professionally", url: "https://linkedin.com/company/sefgh-ai" },
  { name: "YouTube", description: "Watch tutorials and demos", url: "https://youtube.com/@sefgh-ai" },
  { name: "Discord", description: "Join our community", url: "https://discord.gg/sefgh" },
];

/** Blog RSS: kept as it is, though the feed does not exist yet (R-051, owner deferred 2026-10-28). */
export const RSS_LINK = { name: "Blog RSS", description: "Subscribe to our blog feed", url: "/blog/rss.xml" };
