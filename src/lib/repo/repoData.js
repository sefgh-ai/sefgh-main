import { isValidOwner, isValidRepoName } from '@/lib/github/repo-identifiers';
import { publicGitHubFetch } from '@/lib/github/public-token';

// The repository, only when the reply says, with an explicit false, that it
// is not private.
async function publicOnly(response) {
  if (!response.ok) return null;
  const data = await response.json();
  return data?.private === false ? data : null;
}

/**
 * Public metadata only. The page and collection UI do not yet carry verified
 * per-user GitHub credentials. Never borrow the server token's permissions.
 * Recheck visibility on each read; do not serve old private-capable cache data.
 * The app no longer calls this (docs/migration-boundaries.md): it still stops at
 * every redirect, where Go follows one on GitHub's API (contract version 3).
 */
export async function fetchRepoFromGitHub(owner, repo) {
  if (!isValidOwner(owner) || !isValidRepoName(repo)) return null;
  try {
    const response = await publicGitHubFetch(
      `https://api.github.com/repos/${owner}/${repo}`,
      {
        headers: {
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'SEFGH-App',
        },
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      }
    );
    return await publicOnly(response);
  } catch {
    // A private, unavailable or renamed repository is not public enrichment.
    // Do not log upstream payloads or retry using a more privileged credential.
    return null;
  }
}

// Seconds to wait before a retry: Go's Retry-After when usable, else 60.
function retryAfterSeconds(response) {
  const seconds = Number(response?.headers?.get?.('retry-after'));
  return Number.isInteger(seconds) && seconds >= 1 && seconds <= 3600 ? seconds : 60;
}

// The current name of a repository that was asked for under an old one, or
// null. Other capitals are not another name here (R-335), and only a valid name
// may become an address.
function movedTo(repo, owner, name) {
  const parts = typeof repo.full_name === 'string' ? repo.full_name.split('/') : [];
  if (parts.length !== 2 || !isValidOwner(parts[0]) || !isValidRepoName(parts[1])) return null;
  return repo.full_name.toLowerCase() === `${owner}/${name}`.toLowerCase() ? null : repo.full_name;
}

/**
 * P7-02: the repository page always reads through Go. Contract version 2
 * (BUG-075, R-229) tells a missing repository from GitHub being unavailable:
 * - `{ status: 'ok', repo }`: Go returned a public repository.
 * - `{ status: 'moved', fullName }`: the repository was renamed or moved on
 *   GitHub, and this is its name now (contract version 3, R-334).
 * - `{ status: 'missing' }`: Go said 404, the reply is not a public
 *   repository, the name is invalid, or there is no Go origin.
 * - `{ status: 'busy', retryAfter }`: Go said 503 or another 5xx, or could
 *   not be reached; the page offers a retry instead of a not-found page.
 */
export async function fetchRepoForPage(owner, repo) {
  const origin = (process.env.SEFGH_GO_API_URL || '').replace(/\/+$/, '');
  if (!origin) return { status: 'missing' };
  if (!isValidOwner(owner) || !isValidRepoName(repo)) return { status: 'missing' };
  let response;
  try {
    response = await fetch(`${origin}/api/github/public-repo/${owner}/${repo}`, {
      cache: 'no-store',
      redirect: 'error',
      // Go bounds its own GitHub read to 10 seconds.
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    return { status: 'busy', retryAfter: 60 };
  }
  if (response.status >= 500) return { status: 'busy', retryAfter: retryAfterSeconds(response) };
  try {
    const data = await publicOnly(response);
    if (!data) return { status: 'missing' };
    const fullName = movedTo(data, owner, repo);
    return fullName ? { status: 'moved', fullName } : { status: 'ok', repo: data };
  } catch {
    // A 200 that is not JSON is Go misbehaving, not a missing repository.
    return { status: 'busy', retryAfter: 60 };
  }
}
