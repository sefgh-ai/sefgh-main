// SUPPORT-001: helpers for the support pages (P1 support rail). Pure, so the
// contract tests can run them.

/** Every support page, in the order the rail lists them. */
export const SUPPORT_PAGES = [
  { href: "/help", label: "Help" },
  { href: "/docs", label: "Docs" },
  { href: "/api-reference", label: "API reference" },
  { href: "/faq", label: "FAQ" },
  { href: "/status", label: "Status" },
  { href: "/contact", label: "Contact" },
  { href: "/feedback", label: "Feedback" },
  { href: "/forum", label: "Forum" },
];

/** The legal pages the support rail links to below the support pages. */
export const SUPPORT_LEGAL = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
];

/** The Help hub's tiles: every support page but Help itself. */
export const HELP_TILES = [
  { href: "/docs", title: "Docs", text: "What SEFGH does and how to use search, chat, trending and the playground." },
  { href: "/api-reference", title: "API reference", text: "Personal API keys and the repository search endpoint." },
  { href: "/faq", title: "FAQ", text: "Short answers to common questions." },
  { href: "/status", title: "Status", text: "Live checks of SEFGH and the services it runs on." },
  { href: "/contact", title: "Contact", text: "How to reach the team." },
  { href: "/forum", title: "Forum", text: "Talk with other people who use SEFGH." },
];

/**
 * The FAQ, written from what the app does today (owner, 2026-12-08: "Rewrite
 * from the code"). The API answer follows the same switch as the API
 * reference (NEXT_PUBLIC_SEFGH_KEYS_V1).
 */
export function faqItems({ keysAvailable = false } = {}) {
  return [
    {
      q: "What is SEFGH?",
      a: "SEFGH helps you find open-source code on GitHub. Describe what you need in plain words to search public repositories, see what is trending, and ask Scout, the chat assistant, about what you find.",
    },
    {
      q: "Is SEFGH free?",
      a: "Yes. There is no paid plan and no payment in the app today. To keep the service fair, the AI features, such as chat, limit how many requests each person can make in a short time.",
    },
    {
      q: "Which repositories can I search?",
      a: "Public repositories on GitHub.",
    },
    {
      q: "How do I get API access?",
      a: keysAvailable
        ? "Sign in, open the playground and create a personal key. The API reference explains how to use and protect it."
        : "Personal API keys are not available yet. The API reference will say when they are.",
    },
    {
      q: "Which AI model does Scout use?",
      a: "Scout uses a large language model from the AI provider the service is set up with. The provider and model can change, so SEFGH does not promise a particular one.",
    },
    {
      q: "Can I use code I find through SEFGH?",
      a: "SEFGH links to public GitHub repositories; it does not license their code. Each repository has its own licence. Check it before you reuse the code, including in commercial projects.",
    },
    {
      q: "How do I report a bug or send feedback?",
      a: "Messages cannot be sent from the site yet. The Contact page will say when they can.",
    },
  ];
}

/**
 * The outcome of one live check, from what fetch gave back.
 * @param {{ configured?: boolean, ok?: boolean, error?: unknown }} result
 * @returns {"up" | "down" | "unknown"}
 */
export function checkState({ configured = true, ok = false, error } = {}) {
  if (!configured) return "unknown";
  if (error) return "down";
  return ok ? "up" : "down";
}

export const CHECK_LABELS = { up: "Answering", down: "Not answering", unknown: "Not checked" };

/** "8 Dec 2026, 5:30 pm IST": when the checks ran. */
export function checkedAt(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const text = d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
  return `${text} IST`;
}
