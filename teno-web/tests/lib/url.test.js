import { describe, it, expect } from 'vitest'
import { isSafeHttpUrl } from '../../src/lib/url'

describe('isSafeHttpUrl', () => {
  it.each(['https://a.com', 'http://a.com/x?y=1'])('accepts %s', (value) => {
    expect(isSafeHttpUrl(value)).toBe(true)
  })

  it.each([
    'javascript:alert(1)',
    'data:text/html,x',
    'vbscript:x',
    '',
    null,
    undefined,
    42,
    '/relative/path',
    'a.com',
  ])('rejects %s', (value) => {
    expect(isSafeHttpUrl(value)).toBe(false)
  })
})
