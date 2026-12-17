import { describe, it, expect } from 'vitest'
import { canShareSection, SHARING_SECTIONS } from '../../src/lib/sharing'

describe('canShareSection', () => {
  it('is true for prompts', () => {
    expect(SHARING_SECTIONS).toContain('prompts')
    expect(canShareSection('prompts')).toBe(true)
  })

  it.each(['links', 'cart', 'reminders'])('is false for %s', (type) => {
    expect(canShareSection(type)).toBe(false)
  })
})
