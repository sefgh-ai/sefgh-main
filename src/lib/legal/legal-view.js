// LEGAL-001: helpers for the legal pages (D1 contents rail). Pure, so the
// contract tests can run them.

/** The other policies, in the order the rail lists them. /terms is the one Terms page. */
export const LEGAL_PAGES = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/cookie-policy", label: "Cookie Policy" },
  { href: "/accessibility", label: "Accessibility" },
  { href: "/code-of-conduct", label: "Code of Conduct" },
];

/** A heading's anchor: "Children's Privacy" -> "childrens-privacy". */
export function sectionId(text) {
  const slug = String(text ?? "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "section";
}

/** Unique anchors for a page's headings, in order ("x", "x-2", …). */
export function sectionIds(titles) {
  const seen = new Map();
  return titles.map((title) => {
    const base = sectionId(title);
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  });
}

/** "2026-01-08" -> "8 Jan 2026", in Indian English like the rest of the app. */
export function legalDate(iso) {
  if (!iso) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** The line above the title: "Legal · Effective 8 Jan 2026 · Updated 8 Jan 2026". */
export function legalDetails({ effective, updated } = {}) {
  const parts = ["Legal"];
  const e = legalDate(effective);
  const u = legalDate(updated);
  if (e) parts.push(`Effective ${e}`);
  if (u) parts.push(`Updated ${u}`);
  return parts.join(" · ");
}
