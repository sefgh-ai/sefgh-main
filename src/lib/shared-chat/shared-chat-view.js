// SHARED-001: the shared-chat page (/s/[token]) on the owner's picks V1
// (Reader) and S2 (one Share button). Pure helpers, so the contract tests
// can run them without a browser.

/**
 * What the page shows for an answer from GET /api/share/[token]
 * (contracts/share-token): 200 is the conversation; 404 is a revoked or
 * unknown link; 403 is the owner's own private link; anything else (503,
 * 500, a network failure as status 0) could not be loaded and can be retried.
 * R-258: these used to be one toast and a redirect home.
 */
export function shareLoadState(status) {
  if (status === 200) return "ready";
  if (status === 404) return "missing";
  if (status === 403) return "private";
  return "error";
}

/**
 * R-259: the visitor didn't write the questions, so they aren't "You", and
 * the assistant is Scout, not "AI".
 */
export function turnLabel(role) {
  return role === "user" ? "Question" : "Scout";
}

/** The snapshot's messages that can be shown, in order. */
export function shareMessages(share) {
  const snapshot = Array.isArray(share?.snapshot) ? share.snapshot : [];
  return snapshot.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string");
}

/** The line above the title: "4 messages · 7 Dec 2026", in Indian English. */
export function shareDetails(share) {
  const count = shareMessages(share).length;
  const parts = [`${count} ${count === 1 ? "message" : "messages"}`];
  const at = share?.shared_at ? new Date(share.shared_at) : null;
  if (at && !Number.isNaN(at.getTime())) {
    parts.push(at.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }));
  }
  return parts.join(" · ");
}

export function shareTitle(share) {
  return (typeof share?.title === "string" && share.title.trim()) || "Shared conversation";
}

/**
 * S2: one Share button. The device's share sheet where the browser has one;
 * otherwise the link is copied. Returns what happened, for the page's toast.
 * A visitor closing the sheet is not an error.
 */
export async function shareOnward({ url, title }, nav = globalThis.navigator) {
  if (typeof nav?.share === "function") {
    try {
      await nav.share({ title, text: `${title} (a conversation with Scout on SEFGH)`, url });
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelled";
      // Fall through to copying when the sheet itself fails.
    }
  }
  return (await copyLink(url, nav)) ? "copied" : "failed";
}

/** R-260: Copy link reports failure instead of failing silently. */
export async function copyLink(url, nav = globalThis.navigator) {
  try {
    await nav.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}
