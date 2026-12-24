/**
 * The repositories of a chat answer. An answer holds them in a block,
 * ```repos-json\n[{...}]\n```, and may link to others in its text.
 *
 * Scout's block was written by the server from what GitHub said, and each
 * entry carries `checked_at`. Plain chat's block was written by a model from
 * memory: only its names are used, and GitHub is asked for everything else
 * (SCOUT-002; bug register R-317). A model's star count is never shown.
 */

const BLOCK = /```repos-json\s*\n([\s\S]*?)\n```/g
const NAME = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/
// GitHub is asked about at most this many repositories for one answer.
const MOST_LOOKUPS = 10

/** The entries of an answer's blocks, as they were written. */
export function extractReposFromJSON(content) {
  const repos = []
  for (const [, json] of content.matchAll(BLOCK)) {
    try {
      const jsonData = JSON.parse(json)
      if (Array.isArray(jsonData)) repos.push(...jsonData)
    } catch (error) {
      console.error('Failed to parse repos JSON:', error)
    }
  }
  return repos
}

/**
 * Extract GitHub repository URLs from content
 * Format: https://github.com/owner/repo
 */
export function extractGithubUrls(content) {
  const githubUrlRegex = /https?:\/\/github\.com\/([^\/\s]+)\/([^\/\s]+)/g
  const urls = []
  let match

  while ((match = githubUrlRegex.exec(content)) !== null) {
    const owner = match[1]
    const repo = match[2].replace(/[.,;!?)]*$/, '') // Remove trailing punctuation
    
    // Skip URLs that are likely not repos (like github.com/settings, etc.)
    if (!['settings', 'explore', 'topics', 'collections', 'trending'].includes(owner)) {
      urls.push({ owner, repo, url: match[0] })
    }
  }

  return urls
}

/** The answer's text without its blocks. */
export function removeRepoBlocks(content) {
  return content.replace(BLOCK, '').trim()
}

/**
 * What GitHub says about a repository now: a card with its facts, null when
 * GitHub has no such repository, or a card with the name alone when GitHub
 * could not be asked.
 */
async function lookUp(fullName) {
  const [owner, name] = fullName.split('/')
  const nameOnly = { full_name: fullName, html_url: `https://github.com/${fullName}` }
  try {
    const response = await fetch(`/api/github/repo?${new URLSearchParams({ owner, name })}`)
    if (response.status === 404) return null
    if (!response.ok) return nameOnly
    const repo = await response.json()
    const license = repo.license?.spdx_id
    return {
      full_name: repo.full_name,
      description: repo.description || '',
      stargazers_count: repo.stargazers_count,
      forks_count: repo.forks_count,
      language: repo.language || undefined,
      html_url: repo.html_url,
      license: license && license !== 'NOASSERTION' ? license : undefined,
      pushed_at: repo.pushed_at,
      checked_at: new Date().toISOString(),
    }
  } catch (error) {
    console.error(`Failed to fetch repo ${fullName}:`, error)
    return nameOnly
  }
}

/** Looks each name up once, in order. Answers a map from the name in lower case to lookUp's answer. */
async function lookUpAll(names) {
  const wanted = [...new Map(names.filter((n) => NAME.test(n)).map((n) => [n.toLowerCase(), n]))]
  const found = await Promise.all(wanted.map(([, name], i) => (i < MOST_LOOKUPS ? lookUp(name) : { full_name: name, html_url: `https://github.com/${name}` })))
  return new Map(wanted.map(([key], i) => [key, found[i]]))
}

const keyOf = (repo) => String(repo?.full_name).toLowerCase()

/**
 * The repositories of an answer and its text, for the page. Entries nobody
 * checked, which older answers still hold, are looked up first; so are
 * repositories the text links to.
 */
export async function parseRepoSuggestions(content) {
  const written = extractReposFromJSON(content)
  const text = removeRepoBlocks(content)
  const listed = new Set(written.map(keyOf))
  const linked = extractGithubUrls(text)
    .map(({ owner, repo }) => `${owner}/${repo}`)
    .filter((name) => !listed.has(name.toLowerCase()))

  // The block holds each checked repository's facts; asking for them again
  // cost GitHub a request for each, every time an answer was shown (R-314).
  const unchecked = written.filter((r) => !r?.checked_at).map((r) => r?.full_name)
  const facts = await lookUpAll([...unchecked, ...linked])

  const repos = [
    ...written.map((r) => (r?.checked_at ? r : facts.get(keyOf(r)))),
    // A link is worth a row only when GitHub confirmed it.
    ...[...new Set(linked.map((name) => name.toLowerCase()))].map((key) => facts.get(key)).filter((r) => r?.checked_at),
  ].filter(Boolean)
  return { repos, cleanedContent: text, hasRepos: repos.length > 0 }
}

const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`)

/**
 * A plain chat answer as it may be shown and saved: the model's list with
 * GitHub's facts, without the repositories GitHub does not have, and a line
 * that says what was checked and what was not. Whatever else the model wrote
 * into its list, a `checked_at` included, is dropped.
 */
export async function withCheckedRepos(content) {
  const names = extractReposFromJSON(content).map((r) => String(r?.full_name))
  if (names.length === 0) return content

  const facts = await lookUpAll(names)
  const cards = [...facts.values()].filter(Boolean)
  const missing = [...new Set(names.filter((name) => !facts.get(name.toLowerCase())))]
  const unasked = cards.some((card) => !card.checked_at)
  const notes = [
    missing.length > 0 && `GitHub has no public repository called ${list(missing)}, so it is left out of the list.`,
    unasked
      ? 'An AI model wrote this text from memory, and GitHub could not be asked about all of it. Check a repository before you use it.'
      : 'An AI model wrote this text from memory. The list was checked on GitHub just now; the text was not.',
  ].filter(Boolean)
  return [
    removeRepoBlocks(content),
    ...notes.map((note) => `_${note}_`),
    cards.length > 0 && `\`\`\`repos-json\n${JSON.stringify(cards)}\n\`\`\``,
  ].filter(Boolean).join('\n\n')
}
