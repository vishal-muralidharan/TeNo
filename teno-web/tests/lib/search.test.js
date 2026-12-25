import { describe, it, expect } from 'vitest'
import { matchesLink, matchesReminder, statusAfter } from '../../src/lib/search'

const link = { nickname: 'Invoices', url: 'https://billing.example.com', label: 'work', description: 'Monthly Total' }

describe('matchesLink', () => {
  it.each(['invo', 'BILLING', 'Work', 'monthly', 'work invoices', '  invoices  '])('finds %j', (query) => {
    expect(matchesLink(query, link)).toBe(true)
  })
  it.each(['holiday', 'work holiday', 'undefined', '.*'])('does not find %j', (query) => {
    expect(matchesLink(query, link)).toBe(false)
  })
  it('works on a link with only the required fields', () => {
    expect(matchesLink('a', { nickname: 'A', url: 'https://x.y' })).toBe(true)
  })
})

it('matchesReminder looks at text and label', () => {
  const reminder = { text: 'Call the Bank', label: 'money' }
  expect(matchesReminder('bank', reminder)).toBe(true)
  expect(matchesReminder('MONEY', reminder)).toBe(true)
  expect(matchesReminder('garden', reminder)).toBe(false)
})

describe('statusAfter', () => {
  const snapshot = (size, fromCache) => ({ docs: Array(size).fill({}), metadata: { fromCache } })
  it('is ready after an answer from the server, also when it is empty', () => {
    expect(statusAfter(snapshot(0, false), 'loading')).toBe('ready')
  })
  it('is an error when the first answer is empty and comes from the cache (offline)', () => {
    expect(statusAfter(snapshot(0, true), 'loading')).toBe('error')
  })
  it('stays ready when the last item is removed offline', () => {
    expect(statusAfter(snapshot(0, true), 'ready')).toBe('ready')
  })
})
