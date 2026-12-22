// CONTENT-001 (owner, 2026-12-08: "Generate it"): the pages search engines
// should list, which src/app/sitemap.js turns into /sitemap.xml. It replaces
// the hand-written public/sitemap.xml, which listed 14 pages and missed
// Pricing, the legal pages and Status. Relative imports, so the contract
// tests can run it in Node.
import { COMPANY_PAGES } from "../company/company-view.js";
import { LEGAL_PAGES } from "../legal/legal-view.js";
import { SUPPORT_PAGES } from "../support/support-view.js";

// SITE-URL-001 (owner, 2026-12-09: "Use vercel.app for now"): sefgh.org does
// not resolve (R-291). This is the one place the site's address is set;
// app/layout.js uses it for metadataBase, and pages give relative canonicals.
export const SITE_URL = "https://sefgh-main.vercel.app";

// CONTACT-001 (owner, 2026-12-10): the sefgh.org addresses cannot receive
// mail (R-291). One inbox the owner reads takes support, privacy, legal,
// data-protection and accessibility requests; set here only.
export const CONTACT_EMAIL = "mohammad.adeel.syed@gmail.com";

/**
 * Public pages that do not depend on who is signed in. Left out on purpose:
 * Log in and Sign up, the pages behind an account (Home, Chat, History,
 * Starred, Submissions, Settings, Notifications, Profile, Playground;
 * Submissions was listed by mistake until SUBMISSIONS-001, R-285), and pages made per
 * repository or share link.
 */
export const PUBLIC_PAGES = [
  "/",
  "/search",
  "/trending",
  ...SUPPORT_PAGES.map((p) => p.href),
  ...COMPANY_PAGES.map((p) => p.href),
  ...LEGAL_PAGES.map((p) => p.href),
];

/** The sitemap entries, one per page, without duplicates. */
export function sitemapEntries() {
  return [...new Set(PUBLIC_PAGES)].map((path) => ({
    url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
  }));
}
