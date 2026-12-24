/**
 * The repositories of a chat answer. An answer holds them in a block,
 * ```repos-json\n[{...}]\n```, and may link to others in its text.
 *
 * Scout's block was written by the server from what GitHub said, and each
 * entry carries `checked_at`. Plain chat's block was written by a model from
 * memory: only its names are used, and GitHub is asked for everything else
 * (SCOUT-002; bug register R-317). A model's star count is never shown.
 */

// Up to the closing fence, or to the end when the model stopped halfway.
const BLOCK = /```repos-json[^\n]*((?:\n(?!```)[^\n]*)*)(?:\n```|$)/g
const NAME = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/
const LINK = /https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)/g
// First parts of github.com addresses that are GitHub's own pages, not owners.
const NOT_OWNERS = new Set(
  ('about apps collections contact customer-stories enterprise explore features issues login marketplace ' +
    'notifications orgs pricing pulls readme resources search security settings site solutions sponsors ' +
    'stars topics trending user-attachments users').split(' ')
)
// GitHub is asked about at most this many repositories for one answer, and
// waited for this long.
const MOST_LOOKUPS = 10
const PATIENCE_MS = 8000

/** The entries of an answer's blocks, as they were written. */
function listed(content) {
  const repos = []
  for (const [, json] of content.matchAll(BLOCK)) {
    try {
      const list = JSON.parse(json)
      if (Array.isArray(list)) repos.push(...list)
    } catch {
      // Cut short or not quite JSON; the names in it can still be checked.
      for (const [, full_name] of json.matchAll(/"full_name"\s*:\s*"([^"\n]+)"/g)) repos.push({ full_name })
    }
  }
  return repos
}

/** The repositories a text links to. */
function linked(text) {
  return [...text.matchAll(LINK)]
    .map(([, owner, name]) => ({ owner, name: name.replace(/\.+$/, '').replace(/\.git$/, '') }))
    .filter(({ owner, name }) => name && !NOT_OWNERS.has(owner.toLowerCase()))
    .map(({ owner, name }) => ({ full_name: `${owner}/${name}` }))
}

/** "owner/name" of an entry; from its link when a model left the name out. */
const nameOf = (repo) => String(repo?.full_name || linked(String(repo?.html_url))[0]?.full_name || '')
const keyOf = (repo) => nameOf(repo).toLowerCase()

/** The first entry of each repository. A renamed one can be found under both names. */
function once(repos) {
  const seen = new Set()
  return repos.filter((repo) => !seen.has(keyOf(repo)) && seen.add(keyOf(repo)))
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
  try {
    const response = await fetch(`/api/github/repo?${new URLSearchParams({ owner, name })}`, { signal: AbortSignal.timeout(PATIENCE_MS) })
    if (response.status === 404) return null
    if (!response.ok) return nameOnly(fullName)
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
    return nameOnly(fullName)
  }
}
const nameOnly = (fullName) => ({ full_name: fullName, html_url: `https://github.com/${fullName}` })

/**
 * An answer's text and its repositories with facts from GitHub. Entries that
 * carry `checked_at` are used as they are when `trusted`; every other name is
 * looked up once. `missing` are the names GitHub does not have.
 */
async function read(content, trusted) {
  const text = removeRepoBlocks(content)
  const list = listed(content).filter(nameOf)
  const inList = new Set(list.map(keyOf))
  const links = linked(text).filter((repo) => !inList.has(keyOf(repo)))
  const isChecked = (repo) => trusted && Boolean(repo.checked_at)

  // The block holds each checked repository's facts; asking for them again
  // cost GitHub a request for each, every time an answer was shown (R-314).
  const names = once([...list.filter((repo) => !isChecked(repo)), ...links]).map(nameOf)
  const valid = names.filter((name) => NAME.test(name))
  const found = await Promise.all(valid.map((name, i) => (i < MOST_LOOKUPS ? lookUp(name) : nameOnly(name))))
  const facts = new Map(valid.map((name, i) => [name.toLowerCase(), found[i]]))

  const cards = list.map((repo) => (isChecked(repo) ? repo : facts.get(keyOf(repo))))
  // A link is worth a row only when GitHub confirmed it.
  const more = links.map((repo) => facts.get(keyOf(repo))).filter((repo) => repo?.checked_at)
  return {
    text,
    repos: once([...cards, ...more].filter(Boolean)),
    missing: names.filter((name) => !facts.get(name.toLowerCase())),
    unasked: found.some((repo) => repo && !repo.checked_at),
  }
}

/**
 * The repositories of an answer and its text, for the page. Entries nobody
 * checked, which older answers still hold, are looked up first; so are
 * repositories the text links to.
 */
export async function parseRepoSuggestions(content) {
  const { text, repos } = await read(content, true)
  return { repos, cleanedContent: text, hasRepos: repos.length > 0 }
}

const listOf = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`)

/**
 * A plain chat answer as it may be shown and saved: the repositories the
 * model named with GitHub's facts, without the ones GitHub does not have, and
 * a line that says what was checked and what was not. Whatever else the model
 * wrote into its list, a `checked_at` included, is dropped.
 */
export async function withCheckedRepos(content) {
  const { text, repos, missing, unasked } = await read(content, false)
  if (repos.length === 0 && missing.length === 0 && !unasked) return text

  let origin = 'An AI model wrote this text from memory.'
  if (unasked) origin = 'An AI model wrote this text from memory, and GitHub could not be asked about all of it. Check a repository before you use it.'
  else if (repos.length > 0) origin = 'An AI model wrote this text from memory. The list was checked on GitHub just now; the text was not.'
  return [
    text,
    missing.length > 0 && `_GitHub has no public repository called ${listOf(missing.map((name) => `\`${name}\``))}._`,
    `_${origin}_`,
    repos.length > 0 && `\`\`\`repos-json\n${JSON.stringify(repos)}\n\`\`\``,
  ].filter(Boolean).join('\n\n')
}
