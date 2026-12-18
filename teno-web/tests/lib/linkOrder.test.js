import { describe, it, expect } from 'vitest'
import { toMs, getSortKey } from '../../src/lib/linkOrder'

describe('toMs', () => {
  it('reads a Firestore Timestamp', () => {
    expect(toMs({ toMillis: () => 5000 })).toBe(5000)
  })

  it('reads a {seconds} object', () => {
    expect(toMs({ seconds: 7, nanoseconds: 0 })).toBe(7000)
  })

  it('reads an ISO string and a number', () => {
    expect(toMs('1970-01-01T00:00:09.000Z')).toBe(9000)
    expect(toMs(1234)).toBe(1234)
  })

  it('returns 0 for empty, null and unparseable values', () => {
    expect(toMs(null)).toBe(0)
    expect(toMs(undefined)).toBe(0)
    expect(toMs('not a date')).toBe(0)
    expect(toMs({})).toBe(0)
  })
})

describe('getSortKey', () => {
  it('prefers a finite numeric sortKey, including 0', () => {
    expect(getSortKey({ sortKey: 42, createdAt: { seconds: 9 } })).toBe(42)
    expect(getSortKey({ sortKey: 0, createdAt: { seconds: 9 } })).toBe(0)
  })

  it('falls back to createdAt as a Timestamp, ISO string or number', () => {
    expect(getSortKey({ createdAt: { toMillis: () => 3000 } })).toBe(3000)
    expect(getSortKey({ createdAt: '1970-01-01T00:00:04.000Z' })).toBe(4000)
    expect(getSortKey({ createdAt: 5000 })).toBe(5000)
  })

  it('ignores a sortKey that is not a finite number', () => {
    expect(getSortKey({ sortKey: 'x', createdAt: 6000 })).toBe(6000)
    expect(getSortKey({ sortKey: NaN, createdAt: 6000 })).toBe(6000)
    expect(getSortKey({ sortKey: Infinity, createdAt: 6000 })).toBe(6000)
  })

  it('returns 0 when there is neither', () => {
    expect(getSortKey({})).toBe(0)
  })
})
