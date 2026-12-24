// The answer while Scout is still working on it. Every step comes from the
// server's own count, not from a model describing its progress.
import { formatNumber } from '@/lib/utils/formatters'

export const FIRST_STEP = { label: 'Reading your request', repos: [], text: '' }

export const plural = (n, one, many) => `${formatNumber(n)} ${n === 1 ? one : many}`

/** What a step is called on the page. */
export function stepLabel(step) {
  switch (step?.stage) {
    case 'words':
      return 'Checking which words matter on GitHub'
    case 'search':
    case 'learn':
      return `Comparing ${plural(step.repos || 0, 'repository', 'repositories')} from ${plural(step.searches || 0, 'search', 'searches')}`
    case 'read':
      return `Reading the ${plural(step.repos || 0, 'best match', 'best matches')}`
    default:
      return FIRST_STEP.label
  }
}

/** The pending answer after one more event. */
export function pendingAfter(pending, event) {
  switch (event?.type) {
    case 'step':
      return { ...pending, label: stepLabel(event.step) }
    case 'repos':
      return { ...pending, label: 'Writing the answer', repos: event.repos || [] }
    case 'text':
      return { ...pending, label: 'Writing the answer', text: pending.text + (event.text || '') }
    default:
      return pending
  }
}
