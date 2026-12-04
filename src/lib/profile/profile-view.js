// Pure helpers for the redesigned Profile page (PROFILE-001).

/**
 * A safe link for a profile website: http(s) only. A bare domain gets
 * https://; anything else (javascript:, data:, spaces) gives null.
 */
export function websiteHref(website) {
  const raw = String(website ?? "").trim();
  if (!raw) return null;
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** The website as shown: no scheme, no trailing slash. */
export function websiteLabel(website) {
  const href = websiteHref(website);
  if (!href) return null;
  return href.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

const PROVIDERS = { github: "GitHub", google: "Google", gitlab: "GitLab", email: "Email" };

/** How the user signs in, from Supabase's app_metadata, or null when unknown. */
export function signInMethod(user) {
  const provider = user?.app_metadata?.provider;
  if (!provider) return null;
  return PROVIDERS[provider] ?? provider.charAt(0).toUpperCase() + provider.slice(1);
}

/** Contribution level 0-4 for a day's count, against the busiest day. */
export function activityLevel(count, maxCount) {
  if (!(count > 0) || !(maxCount > 0)) return 0;
  const ratio = count / maxCount;
  if (ratio > 0.75) return 4;
  if (ratio > 0.5) return 3;
  if (ratio > 0.25) return 2;
  return 1;
}

const EDITABLE = ["fullName", "bio", "website"];

/** True when an editable field differs from what is saved. */
export function profileChanged(form, saved) {
  if (!form || !saved) return false;
  return EDITABLE.some((field) => (form[field] ?? "") !== (saved[field] ?? ""));
}

/** Initials for an avatar fallback: up to two letters of the name or email. */
export function profileInitials(name, email) {
  const source = String(name || "").trim() || String(email || "").split("@")[0];
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : source.slice(0, 2);
  return letters.toUpperCase() || "?";
}
