import { describe, it, expect } from 'vitest'
import { canShareSection, SHARING_SECTIONS } from '../../src/lib/sharing'

describe('canShareSection', () => {
  it.each(['links', 'cart', 'reminders', 'prompts'])('is true for %s', (type) => {
    expect(SHARING_SECTIONS).toContain(type)
    expect(canShareSection(type)).toBe(true)
  })

  it('is false for anything else', () => {
    expect(canShareSection('timer')).toBe(false)
  })
})
