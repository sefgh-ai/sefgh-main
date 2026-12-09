// Settings sections (SETTINGS-001, owner pick G1: a console with one section
// at a time, kept in the URL as ?tab=, as before). Free of React so the
// contract tests can read it. The ids are the old page's, so old links work.

export const SETTINGS_SECTIONS = [
  { id: "account", label: "Account", blurb: "Who you are on SEFGH, and how you sign in." },
  { id: "notifications", label: "Notifications", blurb: "Choose what SEFGH tells you about, and how." },
  { id: "security", label: "Security", blurb: "Protect your account and end sessions you do not recognise." },
  { id: "sessions", label: "Sessions", blurb: "This device, and how your account signs in." },
  { id: "personalize", label: "Personalize", blurb: "Appearance, language and search preferences." },
  { id: "data", label: "Data & privacy", blurb: "What SEFGH keeps about you, and how to export or delete it." },
  { id: "feedback", label: "Feedback", blurb: "Tell us what works, what does not, and what you would like." },
];

/** The section a ?tab= value names, or Account. */
export function sectionFromParam(value) {
  const id = String(value || "").trim().toLowerCase();
  return SETTINGS_SECTIONS.some((s) => s.id === id) ? id : SETTINGS_SECTIONS[0].id;
}
