/** True when every word of the query appears in one of the fields. Case is ignored. */
export function matchesSearch(query, fields) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const text = fields.filter(Boolean).join('\n').toLowerCase()
  return words.every((word) => text.includes(word))
}

export const matchesLink = (query, link) => matchesSearch(query, [link.nickname, link.url, link.altUrl, link.label, link.description])
export const matchesReminder = (query, reminder) => matchesSearch(query, [reminder.text, reminder.label])

/**
 * Load status of a list after a snapshot: 'loading', 'ready' or 'error'.
 * Without a connection the first snapshot is empty and comes from the cache. That says nothing about what is saved.
 */
export function statusAfter(snapshot, previous) {
  const unknown = previous !== 'ready' && snapshot.docs.length === 0 && snapshot.metadata?.fromCache === true
  return unknown ? 'error' : 'ready'
}
