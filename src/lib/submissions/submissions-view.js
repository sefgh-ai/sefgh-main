// SUBMISSIONS-001: rules and wording for the Submissions page (owner's pick
// U1 inline form). Pure, so the contract tests can run them.

/** The old dialog's limits, unchanged. */
export const LIMITS = { title: [10, 100], description: [10, 300] };

// The same pattern as isValidGitHubUrl in src/lib/github-api.js.
const GITHUB_REPO = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/?$/;

/**
 * The first problem with a submission, or null when it can be sent. Same
 * checks and order as the old dialog.
 */
export function submissionError({ url = "", title = "", description = "" }) {
  const u = url.trim();
  const t = title.trim();
  const d = description.trim();
  if (!u) return "Please enter a project URL";
  if (!GITHUB_REPO.test(u)) return "Enter a GitHub repository URL, like https://github.com/owner/repo";
  if (!t) return "Please enter a project title";
  if (t.length < LIMITS.title[0] || t.length > LIMITS.title[1]) return "Title must be between 10-100 characters";
  if (!d) return "Please enter a project description";
  if (d.length < LIMITS.description[0] || d.length > LIMITS.description[1]) return "Description must be between 10-300 characters";
  return null;
}

/** "https://github.com/owner/repo/" -> "owner/repo". */
export function repoName(url = "") {
  const m = /github\.com\/([^/]+\/[^/?#]+)/.exec(url);
  return m ? m[1].replace(/\.git$/, "") : url;
}

/** A repo_submissions row as the page shows it. */
export function submissionRows(rows = []) {
  return rows.map((r) => ({
    id: r.id,
    title: r.title || repoName(r.url),
    url: r.url,
    name: repoName(r.url),
    description: r.description || "",
    tags: Array.isArray(r.tags) ? r.tags : [],
    submittedAt: r.submitted_at || null,
  }));
}

/**
 * What a delete did. Row-level security turns a delete it does not allow
 * into zero rows and no error, so "no rows came back" is a failure, not a
 * success (R-283).
 */
export function deleteOutcome({ data, error }) {
  if (error) return "failed";
  return Array.isArray(data) && data.length > 0 ? "deleted" : "not-deleted";
}

/**
 * The notification sent after a submission. Owner, 2026-12-08: "Say it's
 * saved"; nothing reviews or approves submissions (R-282).
 */
export function savedNotification(title) {
  return {
    title: "Project submitted",
    message: `"${title.trim()}" is saved to your submissions.`,
    type: "success",
    link: "/submissions",
  };
}
