import { fetchWithSession } from '@/lib/supabase/session-fetch'

// How long to leave a Scout route alone after the site answered that it is
// not there, so that a chat does not start every message with a failed call.
const CLOSED_FOR = 10 * 60 * 1000
const closedUntil = { chat: 0, search: 0 }

/** What Scout says went wrong, in a sentence the page can show. */
export class ScoutError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ScoutError'
  }
}

/**
 * Asks Scout (POST /api/ai/scout, contracts/scout) as the signed-in user.
 * onEvent hears each event as it arrives: steps, repositories, text.
 *
 * Answers { content, model, narrow, trail }, or null where the route is not
 * switched on; plain chat then answers instead. Throws ScoutError with the
 * server's own sentence when Scout was asked and could not answer.
 */
export async function askScout(messages, onEvent = () => {}, now = Date.now) {
  if (now() < closedUntil.chat) return null
  const response = await fetchWithSession('/api/ai/scout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages }),
  })
  if (isAnswer(response)) return readAnswer(response.body, onEvent)

  if ([401, 400, 429].includes(response.status)) {
    const reply = await response.json().catch(() => null)
    throw new ScoutError(reply?.error || 'Scout could not answer')
  }
  // 404: the site does not forward the route. 503: the server has no search.
  if (response.status !== 502 && response.status !== 504) closedUntil.chat = now() + CLOSED_FOR
  return null
}

/**
 * Scout's list for what was typed into the search page's box, with the
 * filters { language, license, stars, pushed } (GET /api/search/scout,
 * contracts/scout).
 * Nobody has to be signed in, and no AI model is asked. onEvent hears the
 * steps and the repositories.
 *
 * Answers { trail }, or null where the route is not switched on or is busy:
 * exact search has its own answer. Throws as askScout does.
 */
export async function searchWithScout(query, filters = {}, onEvent = () => {}, signal = undefined, now = Date.now) {
  if (now() < closedUntil.search) return null
  const params = new URLSearchParams({ q: query })
  for (const name of ['language', 'license', 'stars', 'pushed']) if (filters[name]) params.set(name, filters[name])
  const response = await fetch(`/api/search/scout?${params}`, { signal })
  if (isAnswer(response)) return readAnswer(response.body, onEvent)

  if (response.status === 404 || response.status === 503) closedUntil.search = now() + CLOSED_FOR
  if (response.status === 429) {
    const wait = Number(response.headers.get('retry-after')) * 1000
    closedUntil.search = now() + Math.min(wait || CLOSED_FOR, CLOSED_FOR)
  }
  return null
}

/** For tests: forget that a route was closed. */
export function reopenScout() {
  closedUntil.chat = closedUntil.search = 0
}

const isAnswer = (response) => response.ok && response.body && (response.headers.get('content-type') || '').includes('x-ndjson')

async function readAnswer(body, onEvent) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let waiting = ''
  let answer = null
  const take = (line) => {
    if (!line.trim()) return
    const event = JSON.parse(line)
    if (event.type === 'error') throw new ScoutError(event.error)
    if (event.type === 'done') answer = { content: event.content, model: event.model || null, narrow: event.narrow || [], trail: event.trail || null }
    onEvent(event)
  }
  for (;;) {
    const { value, done } = await reader.read()
    waiting += decoder.decode(value, { stream: !done })
    const lines = waiting.split('\n')
    waiting = lines.pop()
    lines.forEach(take)
    if (done) break
  }
  take(waiting)
  if (!answer) throw new ScoutError('The answer was cut off. Try again.')
  return answer
}
