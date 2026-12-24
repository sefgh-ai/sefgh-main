// Pure helpers for the redesigned AI Chat page (CHAT-001).

const DAY = 24 * 60 * 60 * 1000;

/**
 * Conversations for the sidebar's Recents, filtered by a search and grouped:
 * Pinned, Today, Previous 7 days, Older. Empty groups are left out.
 */
export function groupConversations(conversations, query = "", now = Date.now()) {
  const q = String(query).trim().toLowerCase();
  const list = (conversations || []).filter((c) => !q || String(c.title || "").toLowerCase().includes(q));
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const groups = [
    { label: "Pinned", items: [] },
    { label: "Today", items: [] },
    { label: "Previous 7 days", items: [] },
    { label: "Older", items: [] },
  ];
  for (const c of list) {
    if (c.is_pinned) {
      groups[0].items.push(c);
      continue;
    }
    const at = new Date(c.last_message_at || c.created_at || 0).getTime();
    if (at >= startOfToday.getTime()) groups[1].items.push(c);
    else if (at >= startOfToday.getTime() - 7 * DAY) groups[2].items.push(c);
    else groups[3].items.push(c);
  }
  return groups.filter((g) => g.items.length > 0);
}

/** The title shown for a conversation. */
export function conversationTitle(conversation) {
  const title = String(conversation?.title ?? "").trim();
  return title && title !== "New Conversation" ? title : "New chat";
}

/** "5 days ago", in the words Scout's own answers use (scout/check.go). */
export function agoInWords(iso, now = Date.now()) {
  const days = Math.floor((now - new Date(iso).getTime()) / DAY);
  if (!Number.isFinite(days)) return "";
  if (days < 1) return "today";
  if (days === 1) return "yesterday";
  if (days < 60) return `${days} days ago`;
  if (days < 730) return `${Math.floor(days / 30)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}

/**
 * Repositories for R2's ranked table: name, link, why (description), stars.
 *
 * A repository Scout checked (SCOUT-001) carries more: `facts` for the line
 * under its name, `reason` for why it is in the list, and `warnings` for what
 * to look at first. Answers from before that have none of them.
 */
export function repoRows(repos, now = Date.now()) {
  return (repos || [])
    .filter((r) => r && r.full_name)
    .map((r, i) => {
      const checked = Boolean(r.checked_at);
      const pushed = checked ? agoInWords(r.pushed_at, now) : "";
      return {
        rank: i + 1,
        fullName: r.full_name,
        why: r.description || "",
        stars: Number(r.stargazers_count) || 0,
        language: r.language || null,
        facts: checked ? [r.language, r.license, pushed && `pushed ${pushed}`].filter(Boolean) : [],
        reason: (checked && r.why) || "",
        warnings: (checked && Array.isArray(r.checks) ? r.checks : [])
          .filter((c) => c?.verdict === "fail" || (c?.name === "licence" && c.verdict === "unknown"))
          .map((c) => (c.name === "licence" && c.verdict === "unknown" ? "No recognised licence" : sentence(c.detail))),
        repo: r,
      };
    });
}

const sentence = (text) => String(text || "").replace(/^./, (c) => c.toUpperCase());

/** GitHub's own page for a search Scout ran, so that anyone can repeat it. */
export function searchLink(query) {
  return `https://github.com/search?${new URLSearchParams({ q: query, type: "repositories" })}`;
}

/** Models the chat offers; the first is the default. */
export const CHAT_MODELS = ["SEFGH V1", "SEFGH V2", "SEFGH V3"];
