// Starred and History (STARRED-HISTORY-001, owner picks S1 Rows and H1
// Timeline). Pure helpers, free of React, so the contract tests can call them.

// GitHub's colours for the common languages, as the other redesigned pages
// keep them; anything else gets the muted ink.
export const LANG_COLORS = {
  JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572a5", Java: "#b07219", Go: "#00add8", Rust: "#dea584",
  Ruby: "#701516", PHP: "#4f5d95", "C++": "#f34b7d", C: "#555555", "C#": "#178600", Swift: "#f05138", Kotlin: "#a97bff",
  Dart: "#00b4ab", Shell: "#89e051", HTML: "#e34c26", CSS: "#563d7c", Vue: "#41b883", Svelte: "#ff3e00", Lua: "#000080",
};

/**
 * One row per saved repository, from /api/repo/starred's `repos`. Missing
 * fields stay null rather than becoming 0 or "now" (R-225 showed what a
 * made-up date looks like: "Updated NaN years ago").
 */
export function starredRows(repos) {
  return (Array.isArray(repos) ? repos : [])
    .filter((r) => typeof r?.repo_full_name === "string" && r.repo_full_name.includes("/"))
    .map((r) => {
      const d = r.repo_data || {};
      const [owner, name] = r.repo_full_name.split("/");
      return {
        id: r.id ?? r.repo_full_name,
        fullName: r.repo_full_name,
        owner,
        name,
        description: typeof d.description === "string" ? d.description : "",
        language: typeof d.language === "string" && d.language ? d.language : null,
        stars: Number.isFinite(d.stargazers_count) ? d.stargazers_count : null,
        forks: Number.isFinite(d.forks_count) ? d.forks_count : null,
        topics: Array.isArray(d.topics) ? d.topics.filter((t) => typeof t === "string") : [],
        updatedAt: d.updated_at || null,
        savedAt: r.created_at || null,
        notes: typeof r.notes === "string" && r.notes.trim() ? r.notes.trim() : null,
      };
    });
}

export const STARRED_SORTS = [
  { value: "saved", label: "Recently saved" },
  { value: "stars", label: "Most stars" },
  { value: "updated", label: "Recently updated" },
];

const time = (v) => {
  const t = v ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : -Infinity;
};

/** Rows that match the filter text (name, description, language, topics, notes), in the chosen order. */
export function visibleStarred(rows, query = "", sort = "saved") {
  const q = query.trim().toLowerCase();
  const matched = q
    ? rows.filter((r) =>
        [r.fullName, r.description, r.language, r.notes, ...r.topics].some((v) => v && v.toLowerCase().includes(q)))
    : rows.slice();
  const by = {
    saved: (a, b) => time(b.savedAt) - time(a.savedAt),
    stars: (a, b) => (b.stars ?? -1) - (a.stars ?? -1),
    updated: (a, b) => time(b.updatedAt) - time(a.updatedAt),
  }[sort] || (() => 0);
  return matched.sort(by);
}

/** History entries of one source ("all", "search", "chat") that contain the filter text. */
export function visibleHistory(items, source = "all", query = "") {
  const q = query.trim().toLowerCase();
  return (Array.isArray(items) ? items : []).filter(
    (i) => (source === "all" || i.source === source) && (!q || String(i.query || "").toLowerCase().includes(q)),
  );
}

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * H1: entries grouped by the local day they happened, newest first, labelled
 * Today, Yesterday, or the date ("Monday 1 December"; with the year when it
 * is not this year).
 */
export function historyByDay(items, now = Date.now()) {
  const today = new Date(now);
  const yesterday = new Date(now);
  yesterday.setDate(today.getDate() - 1);
  const groups = new Map();
  for (const item of [...items].sort((a, b) => time(b.created_at) - time(a.created_at))) {
    const t = time(item.created_at);
    if (t === -Infinity) continue;
    const d = new Date(t);
    const key = dayKey(d);
    if (!groups.has(key)) {
      const label =
        key === dayKey(today) ? "Today"
        : key === dayKey(yesterday) ? "Yesterday"
        : d.toLocaleDateString("en-IN", {
            weekday: "long", day: "numeric", month: "long",
            ...(d.getFullYear() === today.getFullYear() ? {} : { year: "numeric" }),
          }).replace(",", "");
      groups.set(key, { label, items: [] });
    }
    groups.get(key).items.push(item);
  }
  return [...groups.values()];
}
