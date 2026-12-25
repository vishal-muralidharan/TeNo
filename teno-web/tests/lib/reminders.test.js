import { describe, it, expect } from 'vitest'
import { inTabOrder, reminderSections } from '../../src/lib/reminders'
import { matchByName } from '../../src/lib/matchByName'

const at = (seconds) => ({ seconds, nanoseconds: 0 })
const REMINDERS = [
  { id: 'loose-new', label: '', createdAt: at(4) },
  { id: 'work-new', label: 'Work ', createdAt: at(5) },
  { id: 'loose-old', createdAt: at(1) },
  { id: 'home', label: 'home', createdAt: at(9) },
  { id: 'work-old', label: 'work', createdAt: at(2) },
]

describe('reminderSections', () => {
  it('sorts sections by label, without a label last, and the oldest first in each', () => {
    expect(reminderSections(REMINDERS).map(({ key, items }) => [key, items.map(({ id }) => id)])).toEqual([
      ['home', ['home']], ['work', ['work-old', 'work-new']], ['ungrouped', ['loose-old', 'loose-new']],
    ])
  })
  it('gives the same order as one list and leaves the input alone', () => {
    const before = [...REMINDERS]
    expect(inTabOrder(REMINDERS).map(({ id }) => id)).toEqual(['home', 'work-old', 'work-new', 'loose-old', 'loose-new'])
    expect(REMINDERS).toEqual(before)
    expect(inTabOrder([])).toEqual([])
  })
})

describe('matchByName', () => {
  const items = ['Docs', 'docs archive', 'Mail', null].map((name) => ({ name }))
  const names = (typed) => matchByName(items, (item) => item.name, typed).map(({ name }) => name)
  it.each([['docs', ['Docs']], [' DOCS ', ['Docs']], ['doc', ['Docs', 'docs archive']], ['m', ['Mail']], ['archive', []], ['', []]])('%j', (typed, expected) => expect(names(typed)).toEqual(expected))
})
