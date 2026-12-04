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

/** Repositories for R2's ranked table: name, link, why (description), stars. */
export function repoRows(repos) {
  return (repos || [])
    .filter((r) => r && r.full_name)
    .map((r, i) => ({
      rank: i + 1,
      fullName: r.full_name,
      why: r.description || "",
      stars: Number(r.stargazers_count) || 0,
      language: r.language || null,
      repo: r,
    }));
}

/** Models the chat offers; the first is the default. */
export const CHAT_MODELS = ["SEFGH V1", "SEFGH V2", "SEFGH V3"];
