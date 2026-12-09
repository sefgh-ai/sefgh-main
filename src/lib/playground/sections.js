// API Playground sections (PLAYGROUND-001, owner pick L1: a console with one
// section at a time). Kept free of React so the contract tests can read it.

/** The live Playground: the five tools of the old tabbed page, in L1 order. */
export const SECTIONS = [
  { id: "keys", label: "API keys", title: "API keys", blurb: "Keys sign your requests to the SEFGH API. Keep them secret; revoke one you no longer use." },
  { id: "test", label: "Test requests", title: "Test requests", blurb: "Send a request with one of your keys and read the response." },
  { id: "usage", label: "Usage", title: "Usage", blurb: "How much your keys are used, how fast the API answers and what it costs." },
  { id: "monitoring", label: "Monitoring", title: "Monitoring", blurb: "Your latest requests as they happen." },
  { id: "limits", label: "Limits", title: "Limits", blurb: "Request limits and security settings for your keys." },
];

/**
 * With NEXT_PUBLIC_SEFGH_KEYS_V1=1 the page shows the V1 keys flow instead
 * (show-once keys and the public search tester), one section.
 */
export const V1_SECTIONS = [
  { id: "keys", label: "API keys", title: "API keys", blurb: "Create a key, copy it once, and try public search with it." },
];

/** The section a URL hash names, or the first one. "#usage" → "usage". */
export function sectionFromHash(hash, sections = SECTIONS) {
  const id = String(hash || "").replace(/^#/, "").trim().toLowerCase();
  return sections.some((s) => s.id === id) ? id : sections[0].id;
}
