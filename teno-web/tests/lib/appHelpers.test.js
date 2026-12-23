import { describe, it, expect } from 'vitest'
import {
  normalizeText,
  toTimestamp,
  sortLinks,
  sortCartItems,
  sortReminders,
  formatTimerMs,
} from '../../src/lib/appHelpers'

const ids = (items) => items.map((item) => item.id)

describe('appHelpers', () => {
  it('normalizeText trims, lowercases and accepts an empty value', () => {
    expect(normalizeText('  Hello World ')).toBe('hello world')
    expect(normalizeText(undefined)).toBe('')
    expect(normalizeText(null)).toBe('')
  })

  it('toTimestamp handles Timestamp, number, ISO string and null', () => {
    expect(toTimestamp({ toMillis: () => 42 })).toBe(42)
    expect(toTimestamp(1700000000000)).toBe(1700000000000)
    expect(toTimestamp('2026-01-02T03:04:05.000Z')).toBe(Date.UTC(2026, 0, 2, 3, 4, 5))
    expect(toTimestamp('not a date')).toBe(0)
    expect(toTimestamp(null)).toBe(0)
  })

  it('sortLinks puts favorites first then oldest first', () => {
    const items = [
      { id: 'new', createdAt: 30 },
      { id: 'fav-new', isFavorite: true, createdAt: 20 },
      { id: 'old', createdAt: 5 },
      { id: 'fav-old', isFavorite: true, createdAt: 10 },
    ]

    expect(ids(sortLinks(items))).toEqual(['fav-old', 'fav-new', 'old', 'new'])
    expect(ids(items)).toEqual(['new', 'fav-new', 'old', 'fav-old'])
  })

  it('sortCartItems is oldest first and sortReminders is newest first', () => {
    const items = [{ id: 'b', createdAt: 2 }, { id: 'a', createdAt: 1 }, { id: 'c', createdAt: 3 }]

    expect(ids(sortCartItems(items))).toEqual(['a', 'b', 'c'])
    expect(ids(sortReminders(items))).toEqual(['c', 'b', 'a'])
    expect(ids(items)).toEqual(['b', 'a', 'c'])
  })

  it('formatTimerMs formats 3723450 as 01:02:03.45', () => {
    expect(formatTimerMs(3723450)).toBe('01:02:03.45')
    expect(formatTimerMs(-5)).toBe('00:00:00.00')
  })
})
